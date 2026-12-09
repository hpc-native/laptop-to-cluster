#!/usr/bin/env bash
set -uo pipefail
SCENARIO=${1:?scenario is required}
FIXTURE_DIR=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
SLURM_FIXTURE_DIR=$(CDPATH= cd -- "${FIXTURE_DIR}/../baseline-fake-runtime" && pwd)
REPOSITORY_ROOT=$(CDPATH= cd -- "${FIXTURE_DIR}/../../../.." && pwd)
L2C_WORKFLOW_ROOT=$REPOSITORY_ROOT/workflows/baseline-slurm-apptainer
OUTPUT_ROOT=${2:-$(mktemp -d "${TMPDIR:-/tmp}/bssw-fixture-pbs.XXXXXX")}
mkdir -p "$OUTPUT_ROOT/scratch" "$OUTPUT_ROOT/spool"
printf 'fixture image: no container execution\n' > "$OUTPUT_ROOT/baseline.sif"
cp "$L2C_WORKFLOW_ROOT/inputs/tasks.json" "$OUTPUT_ROOT/input.json"
if [[ "$SCENARIO" == invalid-input ]]; then
  printf '{"schemaVersion":1,"tasks":[]}\n' > "$OUTPUT_ROOT/input.json"
fi
"$SLURM_FIXTURE_DIR/bin/fixture-sha256" "$OUTPUT_ROOT/input.json" > "$OUTPUT_ROOT/input.sha256"
"$SLURM_FIXTURE_DIR/bin/fixture-sha256" "$OUTPUT_ROOT/baseline.sif" > "$OUTPUT_ROOT/image.sha256"
if [[ "$SCENARIO" == checksum-mismatch ]]; then
  printf '%064d  input.json\n' 0 > "$OUTPUT_ROOT/input.sha256"
fi
# PBS runs a spooled copy of the script, not the file in the repository.
cp "$L2C_WORKFLOW_ROOT/pbs/baseline.pbs" "$OUTPUT_ROOT/spool/job.SC"
# A PBS node has no Slurm. PATH gets this fixture's tools first (a fake qstat, and srun
# and scontrol stubs that fail as a missing command does), then only the fake Apptainer
# and checksum tools of the Slurm fixture, never its pass-through srun or scontrol.
mkdir -p "$OUTPUT_ROOT/bin"
for tool in apptainer fixture-sha256 sha256sum; do
  ln -s "$SLURM_FIXTURE_DIR/bin/$tool" "$OUTPUT_ROOT/bin/$tool"
done
export PATH="$FIXTURE_DIR/bin:$OUTPUT_ROOT/bin:$PATH"
case "$SCENARIO" in
  missing-pbs-jobid) unset PBS_JOBID ;;
  invalid-pbs-jobid) export PBS_JOBID='not-a-job' ;;
  *) export PBS_JOBID=4242.fakeserver ;;
esac
# unknown-workflow-folder: neither PBS_O_WORKDIR nor L2C_WORKFLOW_ROOT is set, so the script
# cannot derive L2C_EXPECTED_PATH and must stop with a named error instead of guessing a path.
if [[ "$SCENARIO" == unknown-workflow-folder ]]; then
  unset PBS_O_WORKDIR
else
  export PBS_O_WORKDIR="$L2C_WORKFLOW_ROOT"
fi
export L2C_SCRATCH_ROOT="$OUTPUT_ROOT/scratch"
export L2C_APPTAINER_CMD=apptainer
export BASH_ENV="$SLURM_FIXTURE_DIR/kill-override.bash"
export L2C_APP_ROOT="$L2C_WORKFLOW_ROOT/bin"
export L2C_FAKE_RUNTIME_DIR="$OUTPUT_ROOT/scratch/l2c-4242.fakeserver"
export L2C_FIXTURE_SCENARIO="$SCENARIO"
export L2C_FIXTURE_SECRET=SECRET_FIXTURE_VALUE
export L2C_IMAGE_PATH="$OUTPUT_ROOT/baseline.sif"
export L2C_IMAGE_SHA256_FILE="$OUTPUT_ROOT/image.sha256"
export L2C_INPUT_PATH="$OUTPUT_ROOT/input.json"
export L2C_INPUT_SHA256_FILE="$OUTPUT_ROOT/input.sha256"
# L2C_EXPECTED_PATH is left unset on purpose: the script derives it from PBS_O_WORKDIR.
unset L2C_EXPECTED_PATH L2C_WORKFLOW_ROOT
export L2C_WORKER_COUNT=2 L2C_TASK_COUNT=4 L2C_READINESS_TIMEOUT=3 L2C_CLEANUP_TIMEOUT=1
# leading-zero-value: a setting written with a leading zero, which bash arithmetic would read as octal.
if [[ "$SCENARIO" == leading-zero-value ]]; then export L2C_READINESS_TIMEOUT=08; fi
# old-name: a setting under its pre-v0.5.0 name; unprefixed-name: an old unprefixed setting;
# no-scratch-root: the required scratch root is missing.
case "$SCENARIO" in
  old-name) export BSSW_SCRATCH_ROOT="$L2C_SCRATCH_ROOT" ;;
  unprefixed-name) export READINESS_TIMEOUT=60 ;;
  no-scratch-root) unset L2C_SCRATCH_ROOT ;;
esac
bash "$OUTPUT_ROOT/spool/job.SC"
status=$?
printf 'FIXTURE_RUNTIME=%s\n' "$L2C_FAKE_RUNTIME_DIR"
exit "$status"
