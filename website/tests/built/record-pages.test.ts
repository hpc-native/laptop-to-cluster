import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { evidenceRelease, revisionHref, revisionLabel } from '../../src/content/evidence';
import { REPOSITORY_URL } from '../../src/content/repository.mjs';
import { pages, text } from './dist';

/* Test record pages: the status strip, the configuration table's rows, the short revision link, the
   evidence table and the provenance filter, each checked against the record's own YAML. The evidence
   links name evidenceRelease's commit, which validate:evidence checks holds each recorded bundle. */
const directory = fileURLToPath(new URL('../../src/content/applicability', import.meta.url));
const records = readdirSync(directory).filter((name) => name.endsWith('.yml')).map((name) => parse(readFileSync(`${directory}/${name}`, 'utf8')));
const page = (id: string) => pages.find(({ path }) => path === `/applicability/${id}/`)?.html ?? '';
const section = (html: string, id: string) => new RegExp(`<h2 id="${id}"[\\s\\S]*?(?=<h2 |$)`).exec(html)?.[0] ?? '';
const labels = (html: string) => [...section(html, 'tested-configuration').matchAll(/<th scope="row">([\s\S]*?)<\/th>/g)].map(([, label]) => text(label));
const date = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { dateStyle: 'long' });

describe('test record pages', () => {
  it('cover every record', () => {
    expect(records.length).toBeGreaterThan(0);
    for (const record of records) expect(page(record.id), record.id).not.toBe('');
  });

  it('open with one status strip built from the record', () => {
    for (const record of records) {
      const html = page(record.id);
      const strips = [...html.matchAll(/<p class="record-strip">([\s\S]*?)<\/p>/g)];
      expect(strips, record.id).toHaveLength(1);
      const parts = [
        ...(record.status === 'validated' ? ['Tested'] : []),
        `${record.result.terminal_state}; exit ${record.result.exit_code}${record.related_evidence?.length ? ', plus a run made to fail' : ''}`,
        text(strips[0][1]).split(' · ').slice(record.status === 'validated' ? 2 : 1, record.status === 'validated' ? 4 : 3).join(' · '),
        date(record.execution_date),
        `review after ${date(record.review_after)}`,
      ];
      expect(text(strips[0][1])).toBe(parts.join(' · '));
      expect(html.indexOf('class="record-strip"')).toBeLessThan(html.indexOf('id="plain-language"'));
    }
  });

  it('drops the role row and shows "Operated by" only for a self-managed system', () => {
    for (const record of records) {
      const rows = labels(page(record.id));
      expect(rows, record.id).not.toContain('Environment role');
      expect(rows.includes('Operated by'), record.id).toBe(record.environment.operator === 'self-managed');
    }
  });

  it('shows one "Run and validated" row when the run and validation dates match', () => {
    for (const record of records) {
      const rows = labels(page(record.id));
      if (record.execution_date === record.validation_date) {
        expect(rows, record.id).toContain('Run and validated');
        expect(rows).not.toContain('Execution date');
        expect(rows).not.toContain('Validation date');
      } else {
        expect(rows, record.id).toEqual(expect.arrayContaining(['Execution date', 'Validation date']));
      }
    }
  });

  it('shows a commit revision as seven characters linking to the commit, and a tag as recorded', () => {
    for (const record of records) {
      const cell = new RegExp('<th scope="row">Workflow revision</th><td>([\\s\\S]*?)</td>').exec(page(record.id))![1];
      expect(text(cell), record.id).toBe(revisionLabel(record.workflow_revision));
      const href = revisionHref(record.workflow_revision);
      if (href) {
        expect(record.workflow_revision).toMatch(/^[0-9a-f]{40}$/);
        expect(text(cell)).toHaveLength(7);
        expect(cell).toContain(`<a href="${href}">`);
      } else expect(cell).not.toContain('<a ');
    }
  });

  it('lists the evidence in one table: the success run, then each related run, with their hashes', () => {
    for (const record of records) {
      const html = page(record.id);
      const block = section(html, 'evidence-and-integrity');
      expect(block, record.id).not.toContain('<h3');
      expect([...block.matchAll(/<th scope="col">([\s\S]*?)<\/th>/g)].map(([, label]) => text(label))).toEqual(['Run', 'Evidence bundle', 'SHA-256']);
      const rows = [...block.matchAll(/<tr>\s*<th scope="row">[\s\S]*?<\/tr>/g)].map(([row]) => row);
      const expected = [record.evidence, ...(record.related_evidence ?? [])];
      expect(rows, record.id).toHaveLength(expected.length);
      expected.forEach((reference, index) => {
        expect(text(rows[index])).toContain(reference.id);
        /* The hash carries <wbr> break points, which are not spaces. */
        expect(text(rows[index].replace(/<wbr\s*\/?>/g, ''))).toContain(reference.integrity);
        const path = reference.path.split('/').map(encodeURIComponent).join('/');
        expect(rows[index]).toContain(`href="${REPOSITORY_URL}/blob/${encodeURIComponent(evidenceRelease(record, reference.path))}/${path}"`);
      });
      if (record.related_evidence?.length) expect(rows[1]).toMatch(/<span id="related-evidence">/);
    }
  });

  it('calls a README cited at the tested revision that revision\'s, and links the current one', () => {
    for (const record of records) {
      const readme = record.provenance.find(({ reference }: { reference: { path: string } }) => /(?:^|\/)README\.md$/.test(reference.path));
      const note = /<p class="provenance-note">([\s\S]*?)<\/p>/.exec(section(page(record.id), 'provenance'))?.[1];
      expect(page(record.id), record.id).not.toContain('predates the test run');
      if (!readme || !note) continue;
      const which = readme.reference.release === record.workflow_revision ? 'of the tested revision' : `at ${revisionLabel(readme.reference.release)}`;
      expect(text(note).replace(/ \.$/, '.'), record.id).toBe(`This is the README ${which}; the current README is in the release.`);
    }
  });

  it('lists in provenance only what the evidence table does not', () => {
    for (const record of records) {
      const block = section(page(record.id), 'provenance');
      const shown = [...block.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, item]) => text(item));
      const evidencePaths = new Set([record.evidence.path, ...(record.related_evidence ?? []).map(({ path }: { path: string }) => path)]);
      const expected = record.provenance.filter(({ reference }: { reference: { path: string } }) => !evidencePaths.has(reference.path));
      expect(shown, record.id).toHaveLength(expected.length);
      expected.forEach(({ reference }: { reference: { path: string; release: string; integrity: string } }, index) => {
        expect(shown[index]).toContain(reference.path);
        expect(shown[index]).toContain(reference.integrity);
        expect(shown[index]).not.toContain('manifest.json');
        if (/^[0-9a-f]{40}$/.test(reference.release)) expect(shown[index]).toContain(`at ${reference.release.slice(0, 7)} `);
      });
    }
  });
});
