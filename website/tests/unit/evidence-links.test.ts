import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { evidenceLinkErrors } from '../../scripts/evidence';
import { evidenceRelease } from '../../src/content/evidence';
import { REPOSITORY_URL } from '../../src/content/repository.mjs';

/* A test record page links each evidence bundle at evidenceRelease: the release of the provenance entry
   for the bundle's path, else the record's workflow revision. Bundles are committed after their run, so
   a record without that entry links them at a commit that lacks them: until v0.4.1 both evidence links
   on the ALCF Polaris record opened a 404. evidenceLinkErrors fails such a record. The fixture is a
   throwaway repository with three commits: the tested workflow, the bundles, and a later manifest edit. */
const SUCCESS = 'evidence/run-success/manifest.json';
const TIMEOUT = 'evidence/run-timeout/manifest.json';
const RECORDED = { success: '{"run":"success"}\n', timeout: '{"run":"timeout"}\n' };
const sha256 = (text: string) => `sha256:${createHash('sha256').update(text).digest('hex')}`;
let root = '';
let tested = '';
let bundles = '';
let edited = '';

function git(...args: string[]) {
  return execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: root, encoding: 'utf8' }).trim();
}
function commit(files: Record<string, string>, message: string) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  git('add', '-A');
  git('commit', '-q', '-m', message);
  return git('rev-parse', 'HEAD');
}
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'l2c-evidence-links-'));
  git('init', '-q');
  tested = commit({ 'workflows/job.sh': 'echo run\n' }, 'The workflow the runs used');
  bundles = commit({ [SUCCESS]: RECORDED.success, [TIMEOUT]: RECORDED.timeout }, 'The recorded bundles');
  edited = commit({ [SUCCESS]: '{"run":"success","edited":true}\n' }, 'A later edit of one manifest');
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const entry = (path: string, release: string, text: string) => ({
  label: 'Recorded evidence bundle', reference: { repository: REPOSITORY_URL, release, path, integrity: sha256(text) },
});
const record = (bundleEntries: ReturnType<typeof entry>[] = [], workflowRevision = tested) => ({
  id: 'r1',
  workflow_revision: workflowRevision,
  evidence: { id: 'run-success', path: SUCCESS, integrity: sha256(RECORDED.success) },
  related_evidence: [{ id: 'run-timeout', path: TIMEOUT, integrity: sha256(RECORDED.timeout), role: 'negative-test' }],
  provenance: [
    { label: 'Workflow (source)', reference: { repository: REPOSITORY_URL, release: workflowRevision, path: 'workflows/job.sh', integrity: sha256('echo run\n') } },
    ...bundleEntries,
  ],
});
const check = (value: ReturnType<typeof record>, options: { ci?: boolean; warn?: (message: string) => void } = {}) =>
  evidenceLinkErrors(value as never, { root, ci: true, ...options });

describe('evidence links on test record pages', () => {
  it('link a bundle at the provenance entry for its path, else at the workflow revision', () => {
    const value = record([entry(SUCCESS, bundles, RECORDED.success)]);
    expect(evidenceRelease(value, SUCCESS)).toBe(bundles);
    expect(evidenceRelease(value, TIMEOUT)).toBe(tested);
  });

  it('fail when the bundles came after the workflow revision and no provenance entry names their commit', () => {
    const errors = check(record());
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatch(/^r1\.evidence\b/);
    expect(errors[0]).toContain(`${SUCCESS} is not in ${tested}`);
    expect(errors[1]).toMatch(/^r1\.related_evidence\.0\b/);
    expect(errors[1]).toContain(`${TIMEOUT} is not in ${tested}`);
    for (const error of errors) expect(error).toContain('provenance entry');
  });

  it('pass when a provenance entry names the commit that added each bundle', () => {
    expect(check(record([entry(SUCCESS, bundles, RECORDED.success), entry(TIMEOUT, bundles, RECORDED.timeout)]))).toEqual([]);
  });

  it('pass without bundle entries when the workflow revision already holds the bundles', () => {
    expect(check(record([], bundles))).toEqual([]);
  });

  it('fail when the linked commit holds another version of the manifest than the record cites', () => {
    const errors = check(record([entry(SUCCESS, edited, '{"run":"success","edited":true}\n'), entry(TIMEOUT, bundles, RECORDED.timeout)]));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^r1\.evidence\b/);
    expect(errors[0]).toContain(`does not match ${edited}:${SUCCESS}`);
  });

  it('cannot check a commit missing from this checkout: an error under CI, a warning elsewhere', () => {
    const absent = record([], 'f'.repeat(40));
    expect(check(absent)).toHaveLength(2);
    const warnings: string[] = [];
    expect(check(absent, { ci: false, warn: (message) => warnings.push(message) })).toEqual([]);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toMatch(/not available in this checkout/);
  });
});
