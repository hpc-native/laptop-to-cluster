import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { currentRelease } from '../../plugins/release-refs.mjs';
import { REPOSITORY_URL } from './repository.mjs';

export type ImplementationLanguage = 'bash' | 'python' | 'json';

export interface SourceExcerpt {
  id: string;
  title: string;
  sourcePath: string;
  release: string;
  lineStart: number;
  lineEnd: number;
  sourceUrl: string;
  language: ImplementationLanguage;
  code: string;
  annotation: string;
}

export interface ImplementationReference {
  workflowId: string;
  release: string;
  packageUrl: string;
  readmeUrl: string;
  primarySourceUrl: string;
  excerpts: SourceExcerpt[];
}

const WORKFLOW_ID = 'module-2-baseline';
const RELEASE = 'v0.5.0';
const REPOSITORY = REPOSITORY_URL;
const WORKFLOW_ROOT = resolve(process.cwd(), '..', 'workflows/baseline-slurm-apptainer');
/* The package and README links follow the release being published, like the @release links in content. The excerpt links below stay pinned to the tag the line numbers come from. */
const CURRENT_RELEASE = currentRelease();
const PACKAGE_URL = `${REPOSITORY}/tree/${CURRENT_RELEASE}/workflows/baseline-slurm-apptainer`;
const README_URL = `${REPOSITORY}/blob/${CURRENT_RELEASE}/workflows/baseline-slurm-apptainer/README.md`;

/* Each excerpt pairs a code snippet with a link to the release-pinned line
   range it comes from on GitHub. The baseline.sbatch excerpts are the script's
   own lines, in order, from the tagged release: a "# …" line marks lines left
   out, and nothing is rewritten. validateLineRanges() enforces that at build
   time, and a unit test checks the same against the tag. The Python excerpts
   are shortened by hand. Readers who need the exact, executable files follow
   the per-excerpt link or the package link above. */
interface TeachingExcerpt {
  id: string;
  title: string;
  sourcePath: string;
  lineStart: number;
  lineEnd: number;
  language: ImplementationLanguage;
  code: string;
  annotation: string;
}

const excerpts: readonly TeachingExcerpt[] = [
  {
    id: 'sbatch-configuration',
    title: 'Scheduler submission and the resources it claims',
    sourcePath: 'slurm/baseline.sbatch',
    lineStart: 1, lineEnd: 37, language: 'bash',
    annotation: 'One allocation claims one node and a bounded amount of CPU and time. The settings block below the directives holds what you may change: each has a default you can override when you submit, and the workflow folder defaults to the folder you submit from. A “# …” line marks lines left out.',
    code: `#!/usr/bin/env bash
#SBATCH --job-name=l2c-baseline
#SBATCH --nodes=1
#SBATCH --ntasks=1
#SBATCH --cpus-per-task=4
#SBATCH --time=00:10:00
#SBATCH --output=slurm-%j.out
# …
# === Settings you may change (pass them with sbatch --export=ALL,NAME=value) ===
L2C_WORKFLOW_ROOT=\${L2C_WORKFLOW_ROOT:-\${SLURM_SUBMIT_DIR:-}}   # default: the folder you ran sbatch in
L2C_SCRATCH_ROOT=\${L2C_SCRATCH_ROOT:-}                 # required: a private folder that outlives the job
L2C_WORKER_COUNT=\${L2C_WORKER_COUNT:-2}               # 1 to 16 workers
L2C_TASK_COUNT=\${L2C_TASK_COUNT:-4}                   # must equal the number of tasks in L2C_INPUT_PATH
L2C_READINESS_TIMEOUT=\${L2C_READINESS_TIMEOUT:-30}    # 1 to 300 s for each readiness wait and each worker's run
L2C_CLEANUP_TIMEOUT=\${L2C_CLEANUP_TIMEOUT:-5}         # 1 to 60 s; keep it below your cluster's KillWait
L2C_INPUT_PATH=\${L2C_INPUT_PATH:-\${L2C_WORKFLOW_ROOT:+\${L2C_WORKFLOW_ROOT%/}/inputs/tasks.json}}
L2C_INPUT_SHA256_FILE=\${L2C_INPUT_SHA256_FILE:-\${L2C_WORKFLOW_ROOT:+\${L2C_WORKFLOW_ROOT%/}/inputs/tasks.json.sha256}}
L2C_EXPECTED_PATH=\${L2C_EXPECTED_PATH:-\${L2C_WORKFLOW_ROOT:+\${L2C_WORKFLOW_ROOT%/}/expected/results.json}}
L2C_IMAGE_PATH=\${L2C_IMAGE_PATH:-\${L2C_WORKFLOW_ROOT:+\${L2C_WORKFLOW_ROOT%/}/container/baseline.sif}}
L2C_IMAGE_SHA256_FILE=\${L2C_IMAGE_SHA256_FILE:-\${L2C_IMAGE_PATH:+\${L2C_IMAGE_PATH}.sha256}}
L2C_APPTAINER_CMD=\${L2C_APPTAINER_CMD:-apptainer}   # or a wrapper that loads your center's module
L2C_SRUN_CMD=\${L2C_SRUN_CMD:-srun}`,
  },
  {
    id: 'sbatch-readiness-gate',
    title: 'Start the coordinator, then wait until it is ready',
    sourcePath: 'slurm/baseline.sbatch',
    lineStart: 224, lineEnd: 252, language: 'bash',
    annotation: 'The coordinator starts as its own job step, in the background. Nothing else starts until its endpoint file appears within the timeout and the readiness probe confirms it can actually serve, not just that the process exists. The script defines step_exec (run a command as a job step) and CONTAINER_CMD (the container command, with the run folder at /work) earlier.',
    code: `# === Step 2 of 6: start the coordinator as a job step ===
# srun runs programs, not shell functions, so the launch passes the container command itself.
step_exec "\${CONTAINER_CMD[@]}" python3 "$L2C_APP_ROOT/coordinator.py" --input /work/input.json \\
  --results /work/results.json --endpoint-file /work/endpoint.json \\
  > "$RUNTIME_DIR/logs/coordinator.log" 2>&1 &
COORDINATOR_PID=$!
CHILDREN+=("$COORDINATOR_PID")
emit_event "coordinator-start"

# === Step 3 of 6: wait until the coordinator gives the exact answer (the readiness gate) ===
# Started is not ready. Wait for it to publish its address, then for /health to report L2C_TASK_COUNT.
ENDPOINT_DEADLINE=$((SECONDS + L2C_READINESS_TIMEOUT))
while [[ ! -s "$RUNTIME_DIR/endpoint.json" ]]; do
  kill -0 "$COORDINATOR_PID" 2>/dev/null ||
    fail "L2C-COORDINATOR-EXIT" 74 "the coordinator stopped before it published its address (see logs/coordinator.log)"
  (( SECONDS < ENDPOINT_DEADLINE )) ||
    fail "L2C-READY-TIMEOUT" 75 "the coordinator did not publish its address within L2C_READINESS_TIMEOUT"
  sleep 0.05
done
ENDPOINT=$(container_exec python3 -c \\
  'import json; print(json.load(open("/work/endpoint.json", encoding="utf-8"))["endpoint"])') ||
  fail "L2C-COORDINATOR-EXIT" 74 "the coordinator's endpoint.json could not be read"
container_exec python3 "$L2C_APP_ROOT/readiness.py" --endpoint "$ENDPOINT" \\
  --task-count "$L2C_TASK_COUNT" --timeout "$L2C_READINESS_TIMEOUT" \\
  > "$RUNTIME_DIR/logs/readiness.log" 2>&1 ||
  fail "L2C-READY-TIMEOUT" 75 "the coordinator did not give the expected /health answer within L2C_READINESS_TIMEOUT (see logs/readiness.log)"
kill -0 "$COORDINATOR_PID" 2>/dev/null ||
  fail "L2C-COORDINATOR-EXIT" 74 "the coordinator stopped right after it became ready (see logs/coordinator.log)"
emit_event "coordinator-ready"`,
  },
  {
    id: 'sbatch-worker-verification',
    title: 'Run workers, then verify results before claiming success',
    sourcePath: 'slurm/baseline.sbatch',
    lineStart: 254, lineEnd: 280, language: 'bash',
    annotation: 'Each worker is its own job step, started in the background. The script waits for each worker, never for the coordinator, and stops with a named error if one fails. Only after every worker finishes does the verifier check the results: a completed process is not yet a successful result.',
    code: `# === Step 4 of 6: run the workers, one job step each ===
# --max-wait is each worker's deadline for its whole run (claim, work, submit), checked between
# requests; it reuses L2C_READINESS_TIMEOUT.
WORKER_PIDS=()
for ((index=1; index<=L2C_WORKER_COUNT; index++)); do
  printf -v worker_id 'worker-%02d' "$index"
  step_exec "\${CONTAINER_CMD[@]}" python3 "$L2C_APP_ROOT/worker.py" --endpoint "$ENDPOINT" \\
    --worker-id "$worker_id" --max-wait "$L2C_READINESS_TIMEOUT" \\
    > "$RUNTIME_DIR/logs/\${worker_id}.log" 2>&1 &
  worker_pid=$!
  CHILDREN+=("$worker_pid")
  WORKER_PIDS+=("$worker_pid")
  emit_event "worker-start"
done
for worker_pid in "\${WORKER_PIDS[@]}"; do
  wait "$worker_pid" || fail "L2C-WORKER-EXIT" 76 "a worker step failed (see logs/worker-*.log)"
done

# === Step 5 of 6: check the results (the application's own check) ===
kill -0 "$COORDINATOR_PID" 2>/dev/null ||
  fail "L2C-COORDINATOR-EXIT" 74 "the coordinator stopped before the results were checked (see logs/coordinator.log)"
container_exec python3 "$L2C_APP_ROOT/verify.py" --input /work/input.json \\
  --results /work/results.json --expected /work/expected.json --output /work/result.json \\
  > "$RUNTIME_DIR/logs/verification.log" 2>&1 ||
  fail "L2C-VERIFY-RESULT" 77 "the results did not pass verification (see logs/verification.log)"
[[ -s "$RESULT_PATH" ]] || fail "L2C-VERIFY-RESULT" 77 "verify.py finished without writing result.json"
emit_event "verification-success"`,
  },
  {
    id: 'readiness-contract',
    title: 'Readiness is a bounded health contract, not a sleep',
    sourcePath: 'bin/readiness.py',
    lineStart: 17, lineEnd: 38, language: 'python',
    annotation: 'The probe polls the coordinator /health endpoint on loopback with a hard deadline. It passes only when the coordinator reports the expected schema and task count—so workers never start against a half-initialized service.',
    code: `deadline = time.monotonic() + args.timeout
while time.monotonic() < deadline:
    try:
        with urllib.request.urlopen(f"{args.endpoint}/health") as response:
            health = json.load(response)
        if response.status == 200 and health == {
            "status": "ready",
            "schemaVersion": 1,
            "taskCount": args.task_count,
        }:
            raise SystemExit(0)   # ready
    except (OSError, ValueError, urllib.error.URLError):
        pass
    time.sleep(min(args.interval, deadline - time.monotonic()))
raise SystemExit(24)   # timed out`,
  },
  {
    id: 'coordinator-health',
    title: 'What the coordinator reports as “ready”',
    sourcePath: 'bin/coordinator.py',
    lineStart: 24, lineEnd: 37, language: 'python',
    annotation: 'The /health response is the contract the readiness probe checks. Reporting taskCount means the coordinator has parsed its input and has work to hand out before any worker asks.',
    code: `def health(self) -> dict:
    return {
        "status": "ready",
        "schemaVersion": 1,
        "taskCount": len(self.tasks),
    }

def claim(self) -> dict:
    # A worker asks for work; the coordinator hands out one task
    # or reports that all tasks are done (or that more may arrive).
    if self.pending:
        task_id = self.pending.popleft()
        return {"status": "task", "task": self.tasks[task_id]}
    status = "done" if len(self.results) == len(self.tasks) else "wait"
    return {"status": status}`,
  },
  {
    id: 'result-verification',
    title: 'The verifier is the only thing that can write “success”',
    sourcePath: 'bin/verify.py',
    lineStart: 22, lineEnd: 70, language: 'python',
    annotation: 'The verifier checks that every task produced exactly one result, that results are unique, and that they match the expected outputs. Only then does it atomically write the success marker—the single artifact a completed run is judged by.',
    code: `# Load tasks, actual results, and the expected results.
tasks = load_tasks(args.input)
actual = json.load(open(args.results))["results"]
expected = json.load(open(args.expected))["results"]

seen = set()
for result in actual:
    if result["taskId"] in seen:
        raise ValueError("duplicate task id")
    if result["taskId"] not in {e["taskId"] for e in expected}:
        raise ValueError("unexpected task id")
    seen.add(result["taskId"])

# Every task must be covered exactly once.
if seen != {task["id"] for task in tasks}:
    raise ValueError("results do not cover each task exactly once")

# Atomically write the success marker.
success = {
    "schemaVersion": 1,
    "status": "success",
    "taskCount": len(tasks),
    "results": sorted(actual, key=lambda r: r["taskId"]),
}
atomic_json(args.output, success)`,
  },
];

function excerptSourceUrl(path: string, start: number, end: number): string {
  return `${REPOSITORY}/blob/${RELEASE}/workflows/baseline-slurm-apptainer/${path}#L${start}-L${end}`;
}

/* Returns the problems in an excerpt that claims to be the script's own lines:
   every shown line must equal the source line at the same position inside the
   labelled range, in order. A "# …" line (U+2026) is the only permitted gap. */
export const ELISION_LINE = '# …';
export function verbatimExcerptIssues(code: string, sourceLines: readonly string[], lineStart: number, lineEnd: number): string[] {
  const issues: string[] = [];
  let next = lineStart - 1;
  let skipping = false;
  for (const line of code.split('\n')) {
    if (line === ELISION_LINE) { skipping = true; continue; }
    let found = next;
    if (skipping) { while (found < lineEnd && sourceLines[found] !== line) found += 1; }
    if (found >= lineEnd || sourceLines[found] !== line) { issues.push(`not the source line at or after ${next + 1}: ${line}`); break; }
    next = found + 1;
    skipping = false;
  }
  if (!issues.length && !skipping && next !== lineEnd) issues.push(`ends at line ${next}, but its label says ${lineEnd}`);
  return issues;
}

/* Validate that each excerpt's line range points at a real span in the
   pinned source, and that the baseline.sbatch excerpts are verbatim lines. */
function validateLineRanges(): void {
  for (const excerpt of excerpts) {
    const localPath = resolve(WORKFLOW_ROOT, excerpt.sourcePath);
    const source = readFileSync(localPath, 'utf8');
    const lines = source.split(/\r?\n/);
    if (excerpt.lineStart < 1 || excerpt.lineEnd > lines.length || excerpt.lineStart > excerpt.lineEnd) {
      throw new Error(`${excerpt.sourcePath}: teaching-excerpt line range ${excerpt.lineStart}-${excerpt.lineEnd} is out of bounds (file has ${lines.length} lines)`);
    }
    if (excerpt.sourcePath.endsWith('.sbatch')) {
      const issues = verbatimExcerptIssues(excerpt.code, lines, excerpt.lineStart, excerpt.lineEnd);
      if (issues.length) throw new Error(`${excerpt.id}: excerpt is not the script's own lines (${issues.join('; ')})`);
    }
  }
}

validateLineRanges();

export const IMPLEMENTATION_REFERENCE: ImplementationReference = {
  workflowId: WORKFLOW_ID,
  release: RELEASE,
  packageUrl: PACKAGE_URL,
  readmeUrl: README_URL,
  primarySourceUrl: `${REPOSITORY}/blob/${RELEASE}/workflows/baseline-slurm-apptainer/slurm/baseline.sbatch`,
  excerpts: excerpts.map((excerpt) => ({
    id: excerpt.id,
    title: excerpt.title,
    sourcePath: `workflows/baseline-slurm-apptainer/${excerpt.sourcePath}`,
    release: RELEASE,
    lineStart: excerpt.lineStart,
    lineEnd: excerpt.lineEnd,
    sourceUrl: excerptSourceUrl(excerpt.sourcePath, excerpt.lineStart, excerpt.lineEnd),
    language: excerpt.language,
    code: excerpt.code,
    annotation: excerpt.annotation,
  })),
};
