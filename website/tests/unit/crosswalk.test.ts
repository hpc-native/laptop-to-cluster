import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CROSSWALK, CROSSWALK_REVISION } from '../../src/content/crosswalk';

/* The home page crosswalk quotes the workflow's own lines at the revision its panes name: each numbered
   line is that line of the file at CROSSWALK_REVISION, word for word. It is checked against the working
   tree, and against the tag once the tag exists, so a later change to the script cannot make the panes
   quote code the test record did not run. */
const root = fileURLToPath(new URL('../../..', import.meta.url));
const sources = (path: string): string[][] => {
  const working = readFileSync(resolve(root, 'workflows/baseline-slurm-apptainer', path), 'utf8').split('\n');
  try {
    return [working, execFileSync('git', ['show', `${CROSSWALK_REVISION}:workflows/baseline-slurm-apptainer/${path}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n')];
  } catch {
    return [working];
  }
};
const FILES: Record<string, string> = { sbatch: 'slurm/baseline.sbatch', coordinator: 'bin/coordinator.py' };

describe('crosswalk excerpts', () => {
  for (const pane of CROSSWALK.panes.filter(({ id }) => id in FILES)) {
    it(`quote ${FILES[pane.id]} line for line at ${CROSSWALK_REVISION}`, () => {
      for (const lines of sources(FILES[pane.id])) {
        for (const { n, text } of pane.lines) expect(lines[n! - 1], `${pane.file}:${n}`).toBe(text);
      }
    });
  }
  it('number every script line and none of the Compose sketch', () => {
    for (const pane of CROSSWALK.panes) expect(pane.lines.every(({ n }) => (pane.id === 'compose' ? n === undefined : Number.isInteger(n))), pane.id).toBe(true);
  });
});
