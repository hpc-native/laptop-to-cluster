import { mkdtempSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const runner = join(root, 'tests/fixtures/baseline-fake-runtime/run-scenario.sh');
const mappings: Record<string, string> = {
  'invalid-input': 'BSSW-PREQ-INPUT',
  'early-coordinator-exit': 'BSSW-COORDINATOR-EXIT',
  'worker-failure': 'BSSW-WORKER-EXIT',
  'checksum-mismatch': 'BSSW-INTEGRITY-INPUT',
  'verification-failure': 'BSSW-VERIFY-RESULT',
  'cleanup-failure': 'BSSW-CLEANUP-CHILD',
  'readiness-timeout': 'BSSW-READY-TIMEOUT',
};

function run(scenario: string) {
  const output = mkdtempSync(join(tmpdir(), `bssw-${scenario}-`));
  const process = spawnSync('bash', [runner, scenario, output], { encoding: 'utf8' });
  return {
    ...process,
    combined: `${process.stdout}${process.stderr}`,
    runtime: join(output, 'scratch/bssw-4242'),
    outputDir: output,
  };
}

/* A failure prints one plain line to the job output; once the run folder exists, the same ID is
   also written as JSON to logs/diagnostic.log, which the test-record tools keep. */
function expectDiagnostic(execution: { combined: string; runtime: string }, id: string, inRunFolder: boolean) {
  expect(execution.combined).toContain(`ERROR ${id}: `);
  expect(execution.combined).not.toContain('"diagnosticId"');
  const log = join(execution.runtime, 'logs/diagnostic.log');
  if (inRunFolder) expect(readFileSync(log, 'utf8')).toContain(`"diagnosticId":"${id}"`);
}

describe('single-node baseline deterministic fixtures', () => {
  it('rejects a setting written with a leading zero instead of crashing on it', () => {
    const execution = run('leading-zero-value');
    expect(execution.status).toBe(67);
    expect(execution.combined).toContain('ERROR BSSW-PREQ-VALUE: READINESS_TIMEOUT must be a whole number from 1 to 300');
  });

  it('produces one verified unique result per task after readiness', () => {
    const execution = run('success');
    expect(execution.status, execution.combined).toBe(0);
    const result = JSON.parse(readFileSync(join(execution.runtime, 'result.json'), 'utf8'));
    expect(result).toMatchObject({ schemaVersion: 1, status: 'success', taskCount: 4 });
    /* Success is announced only after cleanup has stopped every service. */
    expect(execution.stdout).toMatch(/Results verified\.\n[\s\S]*Done: result\.json is in the run folder bssw-[^\n]*\.\n(FIXTURE_RUNTIME=[^\n]*\n)?$/);
    expect(new Set(result.results.map((item: { taskId: string }) => item.taskId)).size).toBe(4);
    const events = readFileSync(join(execution.runtime, 'events.jsonl'), 'utf8');
    expect(events.indexOf('coordinator-ready')).toBeLessThan(events.indexOf('worker-start'));
    for (const name of ['coordinator.log', 'readiness.log', 'worker-01.log', 'worker-02.log', 'verification.log']) {
      expect(statSync(join(execution.runtime, 'logs', name)).isFile()).toBe(true);
    }
  });

  for (const [scenario, diagnostic] of Object.entries(mappings)) {
    it(`maps ${scenario} to ${diagnostic} without a success marker`, () => {
      const execution = run(scenario);
      expect(execution.status).not.toBe(0);
      expectDiagnostic(execution, diagnostic, true);
      expect(existsSync(join(execution.runtime, 'result.json'))).toBe(false);
      expect(execution.combined).not.toContain('Done:');
      expect(execution.combined).not.toContain('SECRET_FIXTURE_VALUE');
      if (scenario === 'readiness-timeout' && existsSync(join(execution.runtime, 'events.jsonl'))) {
        expect(readFileSync(join(execution.runtime, 'events.jsonl'), 'utf8')).not.toContain('worker-start');
      }
    });
  }

  /* A scheduler stops whatever a job leaves running when the job ends. The fake runtime must do the
     same, or every test run leaves processes behind on the machine that runs it. */
  it.each(['success', 'worker-failure'])('leaves no process running after the %s job ends', (scenario) => {
    const execution = run(scenario);
    const left = spawnSync('ps', ['-e', '-o', 'command='], { encoding: 'utf8' }).stdout
      .split('\n').filter((line) => line.includes(execution.outputDir));
    expect(left, left.join('\n')).toEqual([]);
  });

  /* The job's own cleanup must stop every step it started. The fake runtime stops what a job leaves
     running, as a scheduler does at job end, and that would hide a cleanup that signals the wrong
     process; so look at what was still running at the moment the job script exited. */
  it.each(['success', 'readiness-timeout', 'worker-failure', 'verification-failure', 'cleanup-failure'])(
    'stops every step it started before the %s job ends',
    (scenario) => {
      const execution = run(scenario);
      const left = readFileSync(join(execution.outputDir, 'left-running.txt'), 'utf8');
      expect(left, left).toBe('');
    },
  );
});
