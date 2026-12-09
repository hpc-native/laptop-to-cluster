import type { ConceptKey } from './concepts';

const DESIGNED_NOT_RUN = 'Designed, not run';

export interface CrosswalkLine { n?: number; text: string; concepts: ConceptKey[] }
export interface CrosswalkPane { id: 'compose' | 'sbatch' | 'coordinator'; file: string; note: string; lines: CrosswalkLine[] }
export interface CrosswalkData { title: string; disclosure: string; panes: CrosswalkPane[] }

/* The revision the script excerpts are quoted from. Pane labels name this
   revision; they never claim a test. The test record is linked beside them. */
export const CROSSWALK_REVISION = 'v0.5.0';

/* Laptop form of the baseline, trimmed for display: same services, same
   /health contract. It has never been run, so it is labelled Designed, not run. */
const compose: CrosswalkLine[] = [
  { text: 'services:', concepts: [] },
  { text: '  coordinator:', concepts: ['step'] },
  { text: '    build: .', concepts: [] },
  { text: '    command: python3 /opt/l2c/bin/coordinator.py …', concepts: [] },
  { text: '    # ports: none (127.0.0.1 only)', concepts: ['net'] },
  { text: '    healthcheck:', concepts: ['gate'] },
  { text: '      test: ["CMD", "python3", "-c", "…check /health…"]', concepts: ['gate'] },
  { text: '      interval: 1s', concepts: ['gate'] },
  { text: '      retries: 30  # about L2C_READINESS_TIMEOUT=30', concepts: ['gate'] },
  { text: '    volumes: [work:/work]', concepts: ['scratch'] },
  { text: '  worker:', concepts: ['step'] },
  { text: '    build: .', concepts: [] },
  { text: '    deploy: {replicas: 2}', concepts: ['step'] },
  { text: '    network_mode: "service:coordinator"', concepts: ['net'] },
  { text: '    depends_on: {coordinator: {condition: service_healthy}}', concepts: ['gate'] },
  { text: '    volumes: [work:/work]', concepts: ['scratch'] },
  { text: '  verify:  # one-shot; yours to replace', concepts: [] },
  { text: '    build: .', concepts: [] },
  { text: '    # waits for the workers to finish; not a gate', concepts: [] },
  { text: '    depends_on: {worker: {condition: service_completed_successfully}}', concepts: [] },
  { text: '    volumes: [work:/work]', concepts: ['scratch'] },
  { text: 'volumes:', concepts: [] },
  { text: '  work: {}  # kept until down -v', concepts: ['scratch'] },
];

/* Exact lines of workflows/baseline-slurm-apptainer/slurm/baseline.sbatch at v0.5.0. */
const sbatch: CrosswalkLine[] = [
  { n: 3, text: '#SBATCH --nodes=1', concepts: [] },
  { n: 6, text: '#SBATCH --time=00:10:00', concepts: [] },
  { n: 103, text: 'step_exec() {', concepts: ['step'] },
  { n: 104, text: '  exec "$L2C_SRUN_CMD" --exclusive --nodes=1 --ntasks=1 --cpus-per-task=1 "$@" 3>&-', concepts: ['step'] },
  { n: 105, text: '}', concepts: [] },
  { n: 149, text: 'trap cleanup EXIT', concepts: [] },
  { n: 194, text: 'RUNTIME_DIR=${L2C_SCRATCH_ROOT%/}/l2c-${SLURM_JOB_ID}', concepts: ['scratch'] },
  { n: 195, text: 'mkdir -m 700 -- "$RUNTIME_DIR" 2>/dev/null && mkdir -m 700 -- "$RUNTIME_DIR/logs" ||', concepts: ['scratch'] },
  { n: 201, text: 'CONTAINER_CMD=("$L2C_APPTAINER_CMD" exec --cleanenv --bind "${RUNTIME_DIR}:/work" "$L2C_IMAGE_PATH")', concepts: ['step', 'scratch'] },
  { n: 226, text: 'step_exec "${CONTAINER_CMD[@]}" python3 "$L2C_APP_ROOT/coordinator.py" --input /work/input.json \\', concepts: ['step'] },
  { n: 227, text: '  --results /work/results.json --endpoint-file /work/endpoint.json \\', concepts: ['net'] },
  { n: 228, text: '  > "$RUNTIME_DIR/logs/coordinator.log" 2>&1 &', concepts: ['step'] },
  { n: 246, text: 'container_exec python3 "$L2C_APP_ROOT/readiness.py" --endpoint "$ENDPOINT" \\', concepts: ['gate'] },
  { n: 247, text: '  --task-count "$L2C_TASK_COUNT" --timeout "$L2C_READINESS_TIMEOUT" \\', concepts: ['gate'] },
  { n: 258, text: 'for ((index=1; index<=L2C_WORKER_COUNT; index++)); do', concepts: ['step'] },
  { n: 260, text: '  step_exec "${CONTAINER_CMD[@]}" python3 "$L2C_APP_ROOT/worker.py" --endpoint "$ENDPOINT" \\', concepts: ['step', 'net'] },
  { n: 269, text: '  wait "$worker_pid" || fail "L2C-WORKER-EXIT" 76 "a worker step failed (see logs/worker-*.log)"', concepts: ['step'] },
  { n: 275, text: 'container_exec python3 "$L2C_APP_ROOT/verify.py" --input /work/input.json \\', concepts: [] },
  { n: 276, text: '  --results /work/results.json --expected /work/expected.json --output /work/result.json \\', concepts: [] },
];

export const CROSSWALK: CrosswalkData = {
  /* The big-idea rows above already name the four ideas, so the legend and the code panes share
     one disclosure; the heading says what opening it shows. */
  title: 'Where each idea lives in the code',
  disclosure: 'Show the Compose file beside the batch script',
  panes: [
    { id: 'compose', file: 'docker-compose.yml', note: `simplified · ${DESIGNED_NOT_RUN}`, lines: compose },
    { id: 'sbatch', file: 'slurm/baseline.sbatch', note: `excerpt · line numbers from ${CROSSWALK_REVISION}`, lines: sbatch },
    {
      id: 'coordinator', file: 'bin/coordinator.py', note: `excerpt · line numbers from ${CROSSWALK_REVISION}`,
      lines: [{ n: 114, text: 'server = CoordinatorServer(("127.0.0.1", 0), state)', concepts: ['net'] }],
    },
  ],
};
