#!/usr/bin/env bash
set -uo pipefail
SCENARIO=${1:?scenario is required}
FIXTURE_DIR=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
REPOSITORY_ROOT=$(CDPATH= cd -- "${FIXTURE_DIR}/../../../.." && pwd)
WORKFLOW_ROOT=$REPOSITORY_ROOT/workflows/baseline-slurm-apptainer
OUTPUT_ROOT=${2:-$(mktemp -d "${TMPDIR:-/tmp}/bssw-fixture.XXXXXX")}
mkdir -p "$OUTPUT_ROOT/scratch"
printf 'fixture image: no container execution\n' > "$OUTPUT_ROOT/baseline.sif"
cp "$WORKFLOW_ROOT/inputs/tasks.json" "$OUTPUT_ROOT/input.json"
if [[ "$SCENARIO" == invalid-input ]]; then
  printf '{"schemaVersion":1,"tasks":[]}\n' > "$OUTPUT_ROOT/input.json"
fi
"$FIXTURE_DIR/bin/fixture-sha256" "$OUTPUT_ROOT/input.json" > "$OUTPUT_ROOT/input.sha256"
"$FIXTURE_DIR/bin/fixture-sha256" "$OUTPUT_ROOT/baseline.sif" > "$OUTPUT_ROOT/image.sha256"
if [[ "$SCENARIO" == checksum-mismatch ]]; then
  printf '%064d  input.json\n' 0 > "$OUTPUT_ROOT/input.sha256"
fi
# Slurm runs a spooled copy of the script, from the folder sbatch was run in.
mkdir -p "$OUTPUT_ROOT/spool"
cp "$WORKFLOW_ROOT/slurm/baseline.sbatch" "$OUTPUT_ROOT/spool/slurm_script"
export SLURM_SUBMIT_DIR="$WORKFLOW_ROOT"
export PATH="$FIXTURE_DIR/bin:$PATH"
export BASH_ENV="$FIXTURE_DIR/kill-override.bash"
export SLURM_JOB_ID=4242
export SLURM_TMPDIR="$OUTPUT_ROOT/scratch"
export BSSW_APPTAINER_CMD=apptainer
export BSSW_SRUN_CMD=srun
export BSSW_APP_ROOT="$WORKFLOW_ROOT/bin"
export BSSW_FAKE_RUNTIME_DIR="$OUTPUT_ROOT/scratch/bssw-4242"
export BSSW_FIXTURE_SCENARIO="$SCENARIO"
export BSSW_FIXTURE_SECRET=SECRET_FIXTURE_VALUE
export IMAGE_PATH="$OUTPUT_ROOT/baseline.sif"
export IMAGE_SHA256_FILE="$OUTPUT_ROOT/image.sha256"
export INPUT_PATH="$OUTPUT_ROOT/input.json"
export INPUT_SHA256_FILE="$OUTPUT_ROOT/input.sha256"
# EXPECTED_PATH is left unset on purpose: the script derives it from SLURM_SUBMIT_DIR.
unset EXPECTED_PATH BSSW_WORKFLOW_ROOT BSSW_SCRATCH_ROOT
export WORKER_COUNT=2 TASK_COUNT=4 READINESS_TIMEOUT=3 CLEANUP_TIMEOUT=1
# leading-zero-value: a setting written with a leading zero, which bash arithmetic would read as octal.
if [[ "$SCENARIO" == leading-zero-value ]]; then export READINESS_TIMEOUT=08; fi
# Run the job in its own process group and, when it ends, stop anything it left running, as a
# scheduler does at job end, so a step the job's cleanup missed cannot outlive the fixture run.
set -m
bash "$OUTPUT_ROOT/spool/slurm_script" &
job=$!
set +m
# The job must lead its own process group, or the record below could not see what it left running.
job_group=$(ps -o pgid= -p "$job" 2>/dev/null) || job_group=""
job_group=${job_group//[[:space:]]/}
wait "$job"
status=$?
# Before stopping anything, record what the job left running when it exited. The job's own cleanup
# should have stopped every step it started, so this file should be empty. A record that cannot be
# trusted says so, rather than coming out empty.
left="$OUTPUT_ROOT/left-running.txt"
if [[ -n "$job_group" && "$job_group" != "$job" ]]; then
  printf 'not checked: the job did not run in its own process group\n' > "$left"
elif ! snapshot=$(ps -A -o pid= -o pgid= -o command=) ||
  ! awk -v self="$$" '$1 == self { found = 1 } END { exit !found }' <<< "$snapshot"; then
  printf 'not checked: the process list could not be read\n' > "$left"
else
  awk -v group="$job" '$2 == group' <<< "$snapshot" > "$left"
fi
if kill -0 -- "-$job" 2>/dev/null; then
  kill -TERM -- "-$job" 2>/dev/null
  for _ in {1..20}; do kill -0 -- "-$job" 2>/dev/null || break; sleep 0.1; done
  kill -KILL -- "-$job" 2>/dev/null
fi
printf 'FIXTURE_RUNTIME=%s\n' "$BSSW_FAKE_RUNTIME_DIR"
exit "$status"
