import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/* Module 4 says the two launch templates are the same code apart from the lines that talk to the
   scheduler. Each template is copied on its own, so nothing else keeps the shared parts in step:
   this test does. It compares the sections both files share, cut at their "# ===" banners. */
const root = resolve(import.meta.dirname, '../../../workflows/baseline-slurm-apptainer');
const slurm = readFileSync(resolve(root, 'slurm/baseline.sbatch'), 'utf8');
const pbs = readFileSync(resolve(root, 'pbs/baseline.pbs'), 'utf8');

function section(text: string, start: string, end: string): string {
  const from = text.indexOf(start);
  const to = text.indexOf(end, from + start.length);
  expect(from, start).toBeGreaterThanOrEqual(0);
  expect(to, end).toBeGreaterThan(from);
  return text.slice(from + start.length, to);
}
const code = (text: string) => text.split('\n').filter((line) => line.trim() && !/^\s*#/.test(line)).join('\n');

describe('the Slurm and PBS templates share their code outside the scheduler lines', () => {
  it('has the same helpers, apart from Slurm’s step_exec', () => {
    const slurmHelpers = section(slurm, '# === Helpers (no need to edit) ===', '# === Step 6 of 6')
      .replace(/# Start one job step[\s\S]*?\nstep_exec\(\) \{[\s\S]*?\n\}\n\n/, '');
    const pbsHelpers = section(pbs, '# === Helpers (no need to edit) ===', '# === Step 6 of 6');
    expect(slurmHelpers).toBe(pbsHelpers);
  });

  it('has the same cleanup code, apart from naming steps or processes', () => {
    const norm = (text: string) => code(text).replace(/every (step|process) it started/g, 'every child it started');
    expect(norm(section(slurm, '# === Step 6 of 6', '# === Step 1 of 6'))).toBe(norm(section(pbs, '# === Step 6 of 6', '# === Step 1 of 6')));
  });

  it('has the same readiness gate and the same result check', () => {
    expect(section(slurm, '# === Step 3 of 6', '# === Step 4 of 6')).toBe(section(pbs, '# === Step 3 of 6', '# === Step 4 of 6'));
    const check = (text: string) => section(text, '# === Step 5 of 6', "printf 'Results verified.");
    expect(check(slurm)).toBe(check(pbs));
  });

  it('checks the same settings, files and checksums in step 1', () => {
    const shared = (text: string) => code(section(text, '# The image and the input must be the exact files', '# The run folder goes in'));
    expect(shared(slurm)).toBe(shared(pbs));
    const bounds = (text: string) => code(text).split('\n').filter((line) => line.startsWith('is_uint_range "$')).join('\n');
    expect(bounds(slurm)).toBe(bounds(pbs));
  });
});
