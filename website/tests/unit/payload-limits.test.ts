import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const bin = resolve(import.meta.dirname, '../../../workflows/baseline-slurm-apptainer/bin');

function writeInput(dir: string, message: string, repeat: number): string {
  const path = join(dir, 'input.json');
  const document = { schemaVersion: 1, tasks: [{ id: 't1', payload: { message, repeat } }] };
  writeFileSync(path, JSON.stringify(document), 'utf8');
  return path;
}

function validate(input: string) {
  return spawnSync('python3', [join(bin, 'validate_input.py'), '--input', input, '--task-count', '1'], {
    encoding: 'utf8',
  });
}

async function stopCoordinator(child: ChildProcess) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise<void>((done) => child.once('exit', () => done()));
  child.kill('SIGTERM');
  const timer = setTimeout(() => child.kill('SIGKILL'), 3000);
  await exited;
  clearTimeout(timer);
}

describe('payload size limits', () => {
  it('accepts a non-ASCII task whose output fits the JSON bound', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bssw-payload-'));
    const result = validate(writeInput(dir, '😀'.repeat(64), 100));
    expect(result.status).toBe(0);
  });

  it('rejects a task whose output is too large once JSON-encoded', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bssw-payload-'));
    const result = validate(writeInput(dir, '\u0001'.repeat(256), 100));
    expect(result.status).toBe(64);
    expect(result.stderr).toContain('expanded output');
  });

  it('delivers a result near the bound through the coordinator', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bssw-payload-'));
    const message = '😀'.repeat(120);
    const input = writeInput(dir, message, 100);
    const results = join(dir, 'results.json');
    const endpointFile = join(dir, 'endpoint.json');
    const coordinator = spawn(
      'python3',
      [join(bin, 'coordinator.py'), '--input', input, '--results', results, '--endpoint-file', endpointFile],
      { stdio: 'ignore' },
    );
    try {
      const started = Date.now();
      while (!existsSync(endpointFile) && Date.now() - started < 10_000) {
        await new Promise((done) => setTimeout(done, 50));
      }
      expect(existsSync(endpointFile)).toBe(true);
      const endpoint = JSON.parse(readFileSync(endpointFile, 'utf8')).endpoint as string;
      const worker = spawnSync(
        'python3',
        [join(bin, 'worker.py'), '--endpoint', endpoint, '--worker-id', 'worker-01', '--max-wait', '20'],
        { encoding: 'utf8' },
      );
      expect(worker.status).toBe(0);
      const document = JSON.parse(readFileSync(results, 'utf8'));
      expect(document.results).toHaveLength(1);
      expect(document.results[0].output).toBe(message.repeat(100));
    } finally {
      await stopCoordinator(coordinator);
    }
  }, 30_000);
});
