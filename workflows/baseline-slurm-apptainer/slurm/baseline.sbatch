#!/usr/bin/env bash
#SBATCH --job-name=bssw-baseline
#SBATCH --nodes=1
#SBATCH --ntasks=1
#SBATCH --cpus-per-task=4
#SBATCH --time=00:10:00
#SBATCH --output=slurm-%j.out

# Baseline workflow, Slurm version. One allocation on one node runs a coordinator and
# WORKER_COUNT workers from one Apptainer image, each as its own job step. No worker starts
# until the coordinator gives the exact answer the job expects (the readiness gate). The job
# then checks the results and stops every step it started.
#
# Submit from the workflow folder; leave out --account and --partition if your center sets them:
#   sbatch --account=<account> --partition=<partition> \
#     --export=ALL,BSSW_SCRATCH_ROOT=<private folder> slurm/baseline.sbatch
#
# Ask for one CPU per service: --cpus-per-task of at least WORKER_COUNT + 1.
# Every setting and every failure ID is described in README.md.

set -Eeuo pipefail   # stop at the first failing command or unset variable
umask 077            # files and folders this job creates are private to you

# === Settings you may change (pass them with sbatch --export=ALL,NAME=value) ===
WORKFLOW_ROOT=${BSSW_WORKFLOW_ROOT:-${SLURM_SUBMIT_DIR:-}}   # default: the folder you ran sbatch in
WORKER_COUNT=${WORKER_COUNT:-2}               # 1 to 16 workers
TASK_COUNT=${TASK_COUNT:-4}                   # must equal the number of tasks in INPUT_PATH
READINESS_TIMEOUT=${READINESS_TIMEOUT:-30}    # 1 to 300 s for each readiness wait and each worker's run
CLEANUP_TIMEOUT=${CLEANUP_TIMEOUT:-5}         # 1 to 60 s; keep it below your cluster's KillWait
INPUT_PATH=${INPUT_PATH:-${WORKFLOW_ROOT:+${WORKFLOW_ROOT%/}/inputs/tasks.json}}
INPUT_SHA256_FILE=${INPUT_SHA256_FILE:-${WORKFLOW_ROOT:+${WORKFLOW_ROOT%/}/inputs/tasks.json.sha256}}
EXPECTED_PATH=${EXPECTED_PATH:-${WORKFLOW_ROOT:+${WORKFLOW_ROOT%/}/expected/results.json}}
IMAGE_PATH=${IMAGE_PATH:-${WORKFLOW_ROOT:+${WORKFLOW_ROOT%/}/container/baseline.sif}}
IMAGE_SHA256_FILE=${IMAGE_SHA256_FILE:-${IMAGE_PATH:+${IMAGE_PATH}.sha256}}
APPTAINER_CMD=${BSSW_APPTAINER_CMD:-apptainer}   # or a wrapper that loads your center's module
SRUN_CMD=${BSSW_SRUN_CMD:-srun}
# Also BSSW_SCRATCH_ROOT, the private folder for the run folder (Step 1 explains the fallback).

# Advanced: where the workflow's programs are inside the image (BSSW_APP_ROOT).
APP_ROOT=${BSSW_APP_ROOT:-/opt/bssw/bin}

# Runtime state, set by the script as it runs.
RUNTIME_DIR="" DIAGNOSTIC_LOG="" EVENT_LOG="" RESULT_PATH=""
CONTAINER_CMD=()                           # the container command, once the run folder exists
CHILDREN=()                                # the job steps that cleanup must stop

# === Helpers (no need to edit) ===
# Keep the job's own error output on descriptor 3, so a failure message reaches it even
# while the output of a step is going to a log.
exec 3>&2

now() { date -u '+%Y-%m-%dT%H:%M:%SZ'; }

# events.jsonl records each milestone of the run; the test-record tools read it.
emit_event() {
  [[ -n "$EVENT_LOG" ]] || return 0
  if [[ -n "${2:-}" ]]; then
    printf '{"event":"%s","at":"%s","diagnosticId":"%s"}\n' "$1" "$(now)" "$2"
  else
    printf '{"event":"%s","at":"%s"}\n' "$1" "$(now)"
  fi >> "$EVENT_LOG" 2>/dev/null || true
}

# A failure prints one plain line to the job output and one JSON line to logs/diagnostic.log.
emit_diagnostic() {
  local id=$1 message=$2
  printf 'ERROR %s: %s\n' "$id" "$message" >&3
  [[ -z "$DIAGNOSTIC_LOG" ]] ||
    printf '{"diagnosticId":"%s","message":"%s","status":"failure"}\n' "$id" "$message" \
      >> "$DIAGNOSTIC_LOG" 2>/dev/null || true
}

# Stop the job with a failure ID and exit code. A failed run never keeps result.json.
fail() {
  local id=$1 code=$2 message=$3
  [[ -z "$RESULT_PATH" ]] || rm -f -- "$RESULT_PATH"
  emit_diagnostic "$id" "$message"
  emit_event "failure" "$id"
  exit "$code"
}

# A whole number from $2 to $3, written without leading zeros (bash would read 08 as octal).
is_uint_range() { [[ "$1" =~ ^[1-9][0-9]{0,3}$ ]] && (( $1 >= $2 && $1 <= $3 )); }

# The SHA-256 recorded in a checksum file: its first field, as sha256sum writes it.
recorded_sha256() {
  local sha=""
  [[ -f "$1" ]] || return 1
  { read -r sha _ || true; } 2>/dev/null < "$1"
  [[ "$sha" =~ ^[0-9a-fA-F]{64}$ ]] || return 1
  printf '%s\n' "$sha" | tr '[:upper:]' '[:lower:]'
}

file_sha256() { local line; line=$(sha256sum -- "$1" 2>/dev/null) || return 1; printf '%s\n' "${line%% *}"; }

# Run one command in the image, with the run folder mounted at /work.
container_exec() {
  "${CONTAINER_CMD[@]}" "$@" 3>&-
}

# Start one job step on one CPU. Call it only with a trailing &: exec makes $! the srun
# process that cleanup stops. Called in the foreground, it would replace this script.
step_exec() {
  exec "$SRUN_CMD" --exclusive --nodes=1 --ntasks=1 --cpus-per-task=1 "$@" 3>&-
}

# === Step 6 of 6, set up first and run last: clean up ===
# On a normal exit or a handled signal (TERM, INT, HUP), ask each step this script started to stop
# (SIGTERM), wait up to CLEANUP_TIMEOUT seconds, then force any that are left (SIGKILL). A SIGKILL to
# the script itself cannot be caught; the scheduler then stops what is left.
cleanup() {
  local rc=$? cleanup_failed=0 deadline pid alive
  set +u
  trap - EXIT TERM INT HUP
  for pid in "${CHILDREN[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill -TERM "$pid" 2>/dev/null || cleanup_failed=1
    fi
  done
  deadline=$((SECONDS + CLEANUP_TIMEOUT))
  while (( SECONDS < deadline )); do
    alive=0
    for pid in "${CHILDREN[@]}"; do
      if kill -0 "$pid" 2>/dev/null; then alive=1; fi
    done
    (( alive == 0 )) && break
    sleep 0.1
  done
  for pid in "${CHILDREN[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill -KILL "$pid" 2>/dev/null || cleanup_failed=1
    fi
    wait "$pid" 2>/dev/null || true
  done
  if (( cleanup_failed != 0 )); then rc=79; fi
  if (( rc != 0 )) && [[ -n "$RESULT_PATH" ]]; then rm -f -- "$RESULT_PATH"; fi
  if (( cleanup_failed != 0 )); then
    emit_diagnostic "BSSW-CLEANUP-CHILD" "cleanup could not stop every step it started"
    emit_event "failure" "BSSW-CLEANUP-CHILD"
  fi
  if (( rc == 0 )) && [[ -s "$RESULT_PATH" ]]; then
    printf 'Done: result.json is in the run folder %s.\n' "${RUNTIME_DIR##*/}"
  fi
  exit "$rc"
}

# scancel, the wall-time limit or Ctrl-C: report it; cleanup then runs as the job exits.
on_signal() { fail "BSSW-CLEANUP-SIGNAL" 78 "the job was told to stop before it finished"; }
trap cleanup EXIT
trap on_signal TERM INT HUP

# === Step 1 of 6: check the allocation and prepare the run folder (no need to edit) ===
[[ -n "${SLURM_JOB_ID:-}" && "$SLURM_JOB_ID" =~ ^[0-9]+([_.][0-9]+)?$ ]] ||
  fail "BSSW-PREQ-SLURM" 64 "no Slurm job ID was found: submit this file with sbatch"
command -v "$SRUN_CMD" >/dev/null 2>&1 ||
  fail "BSSW-PREQ-SLURM" 64 "srun was not found on the compute node (set BSSW_SRUN_CMD)"
[[ -n "$INPUT_PATH" && -n "$EXPECTED_PATH" && -n "$IMAGE_PATH" && -n "$INPUT_SHA256_FILE" ]] ||
  fail "BSSW-PREQ-INPUT" 69 "the workflow folder is unknown: run sbatch from it or set BSSW_WORKFLOW_ROOT"
command -v "$APPTAINER_CMD" >/dev/null 2>&1 && APPTAINER_VERSION=$("$APPTAINER_CMD" --version 2>&1) ||
  fail "BSSW-PREQ-APPTAINER" 65 "Apptainer did not run on the compute node (load its module or set BSSW_APPTAINER_CMD)"
command -v sha256sum >/dev/null 2>&1 ||
  fail "BSSW-PREQ-COMMAND" 66 "sha256sum was not found on the compute node"
is_uint_range "$WORKER_COUNT" 1 16 || fail "BSSW-PREQ-VALUE" 67 "WORKER_COUNT must be a whole number from 1 to 16"
is_uint_range "$TASK_COUNT" 1 256 || fail "BSSW-PREQ-VALUE" 67 "TASK_COUNT must be a whole number from 1 to 256"
is_uint_range "$READINESS_TIMEOUT" 1 300 || fail "BSSW-PREQ-VALUE" 67 "READINESS_TIMEOUT must be a whole number from 1 to 300"
is_uint_range "$CLEANUP_TIMEOUT" 1 60 || fail "BSSW-PREQ-VALUE" 67 "CLEANUP_TIMEOUT must be a whole number from 1 to 60"

# The image and the input must be the exact files their checksum files record.
[[ -f "$IMAGE_PATH" ]] || fail "BSSW-PREQ-IMAGE" 68 "the image file was not found (IMAGE_PATH)"
EXPECTED_IMAGE_SHA=$(recorded_sha256 "$IMAGE_SHA256_FILE") ||
  fail "BSSW-PREQ-IMAGE" 68 "the image checksum file is missing or is not a SHA-256 line (IMAGE_SHA256_FILE)"
IMAGE_SHA=$(file_sha256 "$IMAGE_PATH") && [[ "$IMAGE_SHA" == "$EXPECTED_IMAGE_SHA" ]] ||
  fail "BSSW-INTEGRITY-IMAGE" 71 "the image does not match its recorded SHA-256"
[[ -f "$INPUT_PATH" && -f "$EXPECTED_PATH" ]] ||
  fail "BSSW-PREQ-INPUT" 69 "the input or expected-results file was not found (INPUT_PATH, EXPECTED_PATH)"
EXPECTED_INPUT_SHA=$(recorded_sha256 "$INPUT_SHA256_FILE") ||
  fail "BSSW-PREQ-INPUT" 69 "the input checksum file is missing or is not a SHA-256 line (INPUT_SHA256_FILE)"

# The run folder goes in BSSW_SCRATCH_ROOT. Without it: SLURM_TMPDIR if your center sets one,
# else TMPDIR, else /tmp. Those may be shared with other jobs or deleted when the job ends.
if [[ -n "${BSSW_SCRATCH_ROOT:-}" ]]; then
  SCRATCH_ROOT=$BSSW_SCRATCH_ROOT
elif [[ -n "${SLURM_TMPDIR:-}" ]]; then
  SCRATCH_ROOT=$SLURM_TMPDIR
else
  SCRATCH_ROOT=${TMPDIR:-/tmp}
fi
[[ -d "$SCRATCH_ROOT" && -w "$SCRATCH_ROOT" ]] ||
  fail "BSSW-PREQ-STORAGE" 72 "the scratch folder does not exist or is not writable (BSSW_SCRATCH_ROOT)"
RUNTIME_DIR=${SCRATCH_ROOT%/}/bssw-${SLURM_JOB_ID}
mkdir -m 700 -- "$RUNTIME_DIR" 2>/dev/null && mkdir -m 700 -- "$RUNTIME_DIR/logs" ||
  fail "BSSW-PREQ-STORAGE" 72 "the run folder bssw-${SLURM_JOB_ID} could not be created; it may already exist"
DIAGNOSTIC_LOG=$RUNTIME_DIR/logs/diagnostic.log
EVENT_LOG=$RUNTIME_DIR/events.jsonl
RESULT_PATH=$RUNTIME_DIR/result.json
# Every service and check runs in the image, with the run folder mounted at /work.
CONTAINER_CMD=("$APPTAINER_CMD" exec --cleanenv --bind "${RUNTIME_DIR}:/work" "$IMAGE_PATH")

# The job works on its own copies; the input copy is the one checked against its checksum.
install -m 600 -- "$INPUT_PATH" "$RUNTIME_DIR/input.json" 2>/dev/null &&
  install -m 600 -- "$EXPECTED_PATH" "$RUNTIME_DIR/expected.json" 2>/dev/null ||
  fail "BSSW-PREQ-STORAGE" 72 "the input files could not be copied into the run folder"
INPUT_SHA=$(file_sha256 "$RUNTIME_DIR/input.json") && [[ "$INPUT_SHA" == "$EXPECTED_INPUT_SHA" ]] ||
  fail "BSSW-INTEGRITY-INPUT" 70 "the input does not match its recorded SHA-256"
{
  printf 'job_id=%s\n' "$SLURM_JOB_ID"
  printf 'slurm=%s\n' "$(scontrol --version 2>/dev/null || printf 'unavailable')"
  printf 'apptainer=%s\n' "$APPTAINER_VERSION"
  printf 'image_sha256=%s\ninput_sha256=%s\n' "$IMAGE_SHA" "$INPUT_SHA"
} > "$RUNTIME_DIR/versions.txt"
emit_event "job-start"
printf 'Job %s: %s workers, %s tasks, run folder bssw-%s\n' \
  "$SLURM_JOB_ID" "$WORKER_COUNT" "$TASK_COUNT" "$SLURM_JOB_ID"

container_exec python3 "$APP_ROOT/validate_input.py" \
  --input /work/input.json --task-count "$TASK_COUNT" \
  > "$RUNTIME_DIR/logs/input-validation.log" 2>&1 ||
  fail "BSSW-PREQ-INPUT" 73 "the input file failed validation (see logs/input-validation.log)"

# === Step 2 of 6: start the coordinator as a job step ===
# srun runs programs, not shell functions, so the launch passes the container command itself.
step_exec "${CONTAINER_CMD[@]}" python3 "$APP_ROOT/coordinator.py" --input /work/input.json \
  --results /work/results.json --endpoint-file /work/endpoint.json \
  > "$RUNTIME_DIR/logs/coordinator.log" 2>&1 &
COORDINATOR_PID=$!
CHILDREN+=("$COORDINATOR_PID")
emit_event "coordinator-start"

# === Step 3 of 6: wait until the coordinator gives the exact answer (the readiness gate) ===
# Started is not ready. Wait for it to publish its address, then for /health to report TASK_COUNT.
ENDPOINT_DEADLINE=$((SECONDS + READINESS_TIMEOUT))
while [[ ! -s "$RUNTIME_DIR/endpoint.json" ]]; do
  kill -0 "$COORDINATOR_PID" 2>/dev/null ||
    fail "BSSW-COORDINATOR-EXIT" 74 "the coordinator stopped before it published its address (see logs/coordinator.log)"
  (( SECONDS < ENDPOINT_DEADLINE )) ||
    fail "BSSW-READY-TIMEOUT" 75 "the coordinator did not publish its address within READINESS_TIMEOUT"
  sleep 0.05
done
ENDPOINT=$(container_exec python3 -c \
  'import json; print(json.load(open("/work/endpoint.json", encoding="utf-8"))["endpoint"])') ||
  fail "BSSW-COORDINATOR-EXIT" 74 "the coordinator's endpoint.json could not be read"
container_exec python3 "$APP_ROOT/readiness.py" --endpoint "$ENDPOINT" \
  --task-count "$TASK_COUNT" --timeout "$READINESS_TIMEOUT" \
  > "$RUNTIME_DIR/logs/readiness.log" 2>&1 ||
  fail "BSSW-READY-TIMEOUT" 75 "the coordinator did not give the expected /health answer within READINESS_TIMEOUT (see logs/readiness.log)"
kill -0 "$COORDINATOR_PID" 2>/dev/null ||
  fail "BSSW-COORDINATOR-EXIT" 74 "the coordinator stopped right after it became ready (see logs/coordinator.log)"
emit_event "coordinator-ready"

# === Step 4 of 6: run the workers, one job step each ===
# --max-wait is each worker's deadline for its whole run (claim, work, submit), checked between
# requests; it reuses READINESS_TIMEOUT.
WORKER_PIDS=()
for ((index=1; index<=WORKER_COUNT; index++)); do
  printf -v worker_id 'worker-%02d' "$index"
  step_exec "${CONTAINER_CMD[@]}" python3 "$APP_ROOT/worker.py" --endpoint "$ENDPOINT" \
    --worker-id "$worker_id" --max-wait "$READINESS_TIMEOUT" \
    > "$RUNTIME_DIR/logs/${worker_id}.log" 2>&1 &
  worker_pid=$!
  CHILDREN+=("$worker_pid")
  WORKER_PIDS+=("$worker_pid")
  emit_event "worker-start"
done
for worker_pid in "${WORKER_PIDS[@]}"; do
  wait "$worker_pid" || fail "BSSW-WORKER-EXIT" 76 "a worker step failed (see logs/worker-*.log)"
done

# === Step 5 of 6: check the results (the application's own check) ===
kill -0 "$COORDINATOR_PID" 2>/dev/null ||
  fail "BSSW-COORDINATOR-EXIT" 74 "the coordinator stopped before the results were checked (see logs/coordinator.log)"
container_exec python3 "$APP_ROOT/verify.py" --input /work/input.json \
  --results /work/results.json --expected /work/expected.json --output /work/result.json \
  > "$RUNTIME_DIR/logs/verification.log" 2>&1 ||
  fail "BSSW-VERIFY-RESULT" 77 "the results did not pass verification (see logs/verification.log)"
[[ -s "$RESULT_PATH" ]] || fail "BSSW-VERIFY-RESULT" 77 "verify.py finished without writing result.json"
emit_event "verification-success"
printf 'Results verified.\n'
