# Single-node reference workflow (Slurm or PBS, with Apptainer)

This bounded reference package runs one loopback coordinator and 1–16 workers in one
node allocation: as exclusive Slurm steps with `slurm/baseline.sbatch`, or as
background processes in one PBS job with `pbs/baseline.pbs` (see "Run under PBS").
Inputs are inert JSON; no input value is evaluated by a shell. A run succeeds only
when `result.json` is atomically created after schema, count, uniqueness, digest, and
expected-output verification. Passing fake-runtime tests is not representative-cluster
validation.

## Security and site assumptions

- Submit from an authorized Slurm (or PBS) account. Pass the account and partition (the
  queue under PBS) on the submit line, and adapt the wall-time and CPU lines if you need to.
- Apptainer must be available on the compute node under center policy.
- Compute-node loopback connections must be permitted, and under Slurm so must
  exclusive job steps.
- Scratch must be private, writable, large enough for logs/results, and suitable for
  an Apptainer bind. The launcher uses mode `0700` job storage and `0600` files.
- The image and input are regular files (a symbolic link to one is fine), each with a
  separately supplied SHA-256 record. The checksums show that the files match their
  records, not who made them, so keep the records where only you can change them.
  Never use credentials, shell fragments, or sensitive data here.

## Acquire the container

The lock file records an immutable Python 3.12.10 slim-bookworm OCI manifest: the
tag's 32-bit `linux/386` image. An x86-64 compute node runs it only if its kernel
keeps 32-bit support, as on every system tested so far, and the build warns
`Architecture 386 does not match build arch amd64`.
Review `container/image-lock.json`, then run:

```sh
workflows/baseline-slurm-apptainer/container/acquire.sh
```

The command builds from the digest-pinned OCI base into a temporary file, records
the resulting SIF SHA-256, and atomically installs `container/baseline.sif`. A SIF hash is intentionally not
predeclared because local Apptainer conversion can vary; the generated sidecar is
the immutable input to a submitted run. Alternatively build the checked-in
`container/Apptainer.def`, then create `baseline.sif.sha256` with your SHA-256 tool.
The pinned OCI record is documented at [Docker Hub](https://hub.docker.com/layers/library/python/3.12.10-slim-bookworm/images/sha256-90aa7f84f25a90382d75026a82010016d9ae811865bdda851ce48e5d14469b53).

## Validate and submit

```sh
cd workflows/baseline-slurm-apptainer
(cd inputs && sha256sum -c tasks.json.sha256)
sbatch --account=<account> --partition=<partition> --export=ALL,BSSW_SCRATCH_ROOT=<path> slurm/baseline.sbatch
```

Run both from the workflow folder. The checksum sidecar names a bare `tasks.json`, so
check it from the `inputs` directory. Slurm runs a spooled copy of the batch script, so
the script finds the workflow folder from where you ran `sbatch` (`SLURM_SUBMIT_DIR`),
or from `BSSW_WORKFLOW_ROOT` if you set it. Leave out `--account` and `--partition` if
your center sets a default. Replace `<path>` with a private directory that your center
names and that outlives the job.

Defaults expect four tasks, two workers, a 30-second deadline for each readiness wait and
for each example worker's whole run, and the acquired image beside its checksum. The
launcher records Slurm, Apptainer, image, and input versions/digests in private job
storage. Successful output is beneath `<path>/bssw-${SLURM_JOB_ID}`. If you leave
`BSSW_SCRATCH_ROOT` out, the launcher falls back to `${SLURM_TMPDIR}/bssw-${SLURM_JOB_ID}`
when your center sets `SLURM_TMPDIR`, otherwise to `${TMPDIR:-/tmp}/bssw-${SLURM_JOB_ID}`.
Any of these may be shared with other jobs, and a center's per-job folder is often
deleted when the job ends, together with `result.json`.

## Run under PBS

Status: **Tested on NCAR Derecho** (December 2026). `pbs/baseline.pbs` keeps
the Slurm script's contract: the same variables and bounds, except that it has no
`BSSW_SRUN_CMD`; the same integrity checks, runtime layout, events, readiness
gate and cleanup; and the same diagnostics and exit codes, except that a missing or
malformed job id prints `BSSW-PREQ-PBS` where the Slurm script prints
`BSSW-PREQ-SLURM`. It ran on four cores of a shared NCAR Derecho node in December 2026, with the image
tested on Purdue Anvil (a separate job also built the image, unprivileged, on a Derecho
compute node); an earlier revision also ran on one ALCF Polaris node, whose compute
nodes refused `--fakeroot` image builds. Its
other failure paths have been exercised only with the fake-runtime fixture described
below. The test records are on the project site.

```sh
cd workflows/baseline-slurm-apptainer
qsub -A <account> -q <queue> -v BSSW_SCRATCH_ROOT=<path> pbs/baseline.pbs
```

Run `qsub` from the workflow folder: PBS runs a spooled copy of the script, which finds
the workflow folder from where you submitted (`PBS_O_WORKDIR`), or from
`BSSW_WORKFLOW_ROOT` if you set it, and PBS copies the job's output file there. Pass
any path variable as an absolute path: PBS starts the job in your home folder, so a
relative one resolves there. Account, queue and any center-specific resource lines go
on the `qsub` command line, not in the file. The default `CLEANUP_TIMEOUT` of 5 seconds
stays inside PBS's default `kill_delay` of 10 seconds.

Set `BSSW_SCRATCH_ROOT` to a private directory that outlives the job. If you leave it
out, the run folder goes into PBS's `TMPDIR`, which PBS deletes when the job ends,
along with `result.json`.

The header requests one chunk with four CPUs for ten minutes. There are no job steps
under PBS, so the coordinator and workers share those CPUs: if you raise
`WORKER_COUNT`, also pass `-l select=1:ncpus=<n>` with enough CPUs for the coordinator
plus every worker.

**Where output goes.** PBS writes the combined output and error stream to
`bssw-baseline.o<number>` in the folder you submitted from (`<number>` is the numeric
part of the job id; the header sets `-j oe`). The workflow's own files are beneath
`<path>/bssw-<job id>`, where any character of the job id other than a letter, digit,
dot, underscore or hyphen becomes `_`.

**How to check the result.** Accept a run only when every check below that applies agrees:
all four if your center keeps job history, the last three if it does not.

- The job finished with exit status 0. If your center keeps job history,
  `qstat -x -f <job id>` shows `job_state = F` and `Exit_status = 0`. If it keeps
  none, `qstat -x` shows nothing once the job has ended, and the other three checks
  decide success.
- `bssw-baseline.o<number>` ends with
  `Done: result.json is in the run folder bssw-<job id>.` The script prints it only after
  its cleanup has stopped every service, just after `Results verified.` If your center
  adds a job summary to the end of the file, this is the last line the script printed.
- `result.json` in the run folder says `"status": "success"`.
- In `events.jsonl`, `coordinator-ready` comes before every `worker-start`.

On failure the job prints one line, `ERROR BSSW-…: <what went wrong>`, and exits
nonzero; find the ID on the
[Troubleshooting page](https://laptop-to-cluster.org/diagnostics/). A missing or
malformed `PBS_JOBID` prints `BSSW-PREQ-PBS` and exits 64.

**After `qdel` or a walltime stop.** PBS asks every process in the job to stop
(SIGTERM). The script prints `BSSW-CLEANUP-SIGNAL`, stops its services and removes
`result.json`. Once the queue's `kill_delay` has passed (10 seconds by default), PBS
forces anything still running to stop (SIGKILL), so a slower cleanup is cut short.
That is why `CLEANUP_TIMEOUT` defaults to 5 seconds.

`qstat -x -f` shows the status of the bash shell PBS starts the job in (the header sets
`-S /bin/bash`), not the script's 78: usually `Exit_status = 271` after `qdel` (256 plus
15, the number of SIGTERM). After a walltime stop it is `-29` on OpenPBS 22.05 and later,
or 271 on older releases (`qstat --version` shows yours), and the output file has a line
`=>> PBS: job killed: walltime <used> exceeded limit <limit>`. PBS can notice the limit
a minute or two late.

Sources: the PBS documentation and the OpenPBS 23.06.06 source:
[the job's shell](https://github.com/openpbs/openpbs/blob/v23.06.06/src/resmom/start_exec.c#L3285),
[the SIGTERM](https://github.com/openpbs/openpbs/blob/v23.06.06/src/resmom/requests.c#L1827-L1848),
[the wait for `kill_delay`](https://github.com/openpbs/openpbs/blob/v23.06.06/src/resmom/linux/mom_start.c#L738-L757),
[the SIGKILL after it](https://github.com/openpbs/openpbs/blob/v23.06.06/src/resmom/mom_main.c#L8630-L8639),
[the exit status of a stopped shell](https://github.com/openpbs/openpbs/blob/v23.06.06/src/resmom/linux/mom_start.c#L673),
and [the walltime stop](https://github.com/openpbs/openpbs/blob/v23.06.06/src/resmom/mom_main.c#L6019).

**What varies by center.**

- **Account and queue.** `-A <account>` and `-q <queue>` differ. Some centers need
  neither, and others need more options.
- **Extra resource lines.** Some centers require lines the template does not have, such
  as a memory request or a request for the file systems the job uses. Pass them to
  `qsub` as well.
- **How Apptainer is provided.** Under PBS, a module you load before `qsub` does not
  reach the job unless you add `-V`. Set `BSSW_APPTAINER_CMD` to the absolute path of
  `apptainer` on the compute nodes, or to a small wrapper that loads the module and
  then runs `apptainer`. Some centers also need proxy settings to pull images.
- **`TMPDIR`.** PBS Professional sets `TMPDIR` to a job-specific directory and removes
  it when the job ends
  ([PBS Professional 2022.1 User's Guide](https://help.altair.com/2022.1.0/PBS%20Professional/PBSUserGuide2022.1.pdf)),
  so set `BSSW_SCRATCH_ROOT` as above.
- **Stopping a job.** `kill_delay` is set per queue. Look for it in `qstat -Qf <queue>`,
  using the queue the job ran in (`queue` in `qstat -f <job id>`); if it is not listed,
  the default of 10 seconds applies. Keep `CLEANUP_TIMEOUT` at least 5 seconds below it.
  Stop a job with plain `qdel`: `qdel -W force` and `qsig -s TERM` do not give the
  script time to clean up. A center can also replace the whole stop sequence with its
  own termination script; ask what it does to a running job. By default there is no
  warning signal before the walltime ends.
- **Epilogue output.** Some centers add a job summary to the end of the output file.
  Then the completion line is the last line the script printed, not the last line of
  the file.
- **Job history.** Whether `qstat -x` still shows a finished job, and for how long, is a
  center setting. It is off by default.
- **Job id form.** PBS ids look like `1234.server` or `1234[5].server`.

Module 4 of the guide explains each change from the Slurm script, where the output
goes, how to check success and what varies by center:
[Slurm and PBS launch templates](https://laptop-to-cluster.org/guide/slurm-and-pbs-templates/).

## Adapter variables and bounds

Set these through `sbatch --export` (Slurm), `qsub -v` (PBS) or a center-owned
wrapper; do not edit input JSON into shell syntax.

| Variable | Default | Constraint / adaptation |
|---|---|---|
| `WORKER_COUNT` | `2` | integer 1–16; ensure allocated CPUs are sufficient |
| `TASK_COUNT` | `4` | integer 1–256 and exactly equal to input task count |
| `READINESS_TIMEOUT` | `30` | integer 1–300 seconds: a deadline for each readiness wait and for each example worker's whole run, checked between requests, so a request in flight can run a few seconds past it |
| `CLEANUP_TIMEOUT` | `5` | integer 1–60 seconds; keep it below Slurm's `KillWait` (30 seconds by default) and at least 5 seconds below PBS's `kill_delay` (10 seconds by default) |
| `IMAGE_PATH` | `container/baseline.sif` | immutable SIF file (a link to one is fine) |
| `IMAGE_SHA256_FILE` | `${IMAGE_PATH}.sha256` | SHA-256 sidecar from acquisition |
| `INPUT_PATH` | `inputs/tasks.json` | schema-version 1 inert JSON |
| `INPUT_SHA256_FILE` | input sidecar | trusted SHA-256 record |
| `EXPECTED_PATH` | `expected/results.json` | expected task outputs |
| `BSSW_SCRATCH_ROOT` | scheduler temp root | center-approved private scratch |
| `BSSW_APPTAINER_CMD` | `apptainer` | center module/wrapper command name |
| `BSSW_SRUN_CMD` | `srun` | Slurm template only: center Slurm step command name |
| `BSSW_WORKFLOW_ROOT` | `SLURM_SUBMIT_DIR` or `PBS_O_WORKDIR` | the workflow folder, if you do not submit from it |

Write each number without a leading zero: the templates reject `08` rather than let bash
read it as octal.

`BSSW_APP_ROOT` is where the workflow's programs are inside the image; it normally stays
`/opt/bssw/bin`. The image's programs check the same bounds for `TASK_COUNT` (at most
256, `bin/common.py`) and `READINESS_TIMEOUT` (at most 300, `bin/readiness.py` and
`bin/worker.py`), so raising a bound means editing those files and rebuilding the image.

## Output and diagnostics

`logs/` separates coordinator, readiness, each worker, verifier, input validation,
and machine-readable diagnostic output. `events.jsonl` records that readiness came
before every worker start. `results.json` is intermediate and is not a success claim.
Only `result.json` with `status: "success"` is the success marker. A handled failure or
cleanup problem removes it and returns nonzero; a job stopped outright (SIGKILL) can
leave it behind, so check the exit status as well.

On failure the job prints one line, `ERROR <ID>: <message>`, to its output, and
`logs/diagnostic.log` in the run folder keeps the same ID as JSON. The Troubleshooting
page lists every ID and exit code; `diagnostics.json` lists the ones the fixture tests
check. Prerequisite failures use
`BSSW-PREQ-*`; digest mismatches use `BSSW-INTEGRITY-*`; readiness timeout uses
`BSSW-READY-TIMEOUT`; early coordinator and worker failures use
`BSSW-COORDINATOR-EXIT` and `BSSW-WORKER-EXIT`; verification uses `BSSW-VERIFY-*`;
and bounded cleanup uses `BSSW-CLEANUP-*`. Diagnostics contain no input payload,
account, host, token, or selected filesystem path.

## Local deterministic fixtures

Run these from the repository root:

```sh
bash website/tests/fixtures/baseline-fake-runtime/run-scenario.sh success
(cd website && npx vitest run tests/unit/baseline-workflow.test.ts)
```

For the PBS template, run `bash website/tests/fixtures/baseline-fake-runtime-pbs/run-scenario.sh success`
and `(cd website && npx vitest run tests/unit/baseline-pbs-workflow.test.ts)`. That
fixture reuses the fake Apptainer and checksum tools above and their `kill` override
(set through `BASH_ENV`, since `kill` is a bash builtin), but not their `srun` or
`scontrol`, adds a fake `qstat`, and also covers a missing or invalid
`PBS_JOBID` and an unknown workflow folder.

The fixture covers success, invalid input, early coordinator exit, worker failure,
checksum mismatch, verification failure, cleanup failure, and readiness timeout
through fake scheduler, runtime, process, clock/timeout, and filesystem boundaries.
It does not execute Slurm or Apptainer and cannot support a validated-environment
claim.

## Representative-environment re-verification checklist

The fixtures above prove orchestration logic; they do **not** prove the image
builds or the job runs on a real cluster. The checks below are properties of
the site rather than of this code, so confirm each one on any cluster before you
trust a run there:

- [ ] **Job-scoped scratch.** Confirm whether the allocation exports
  `$SLURM_TMPDIR`. Anvil provides `$SCRATCH` but not `$SLURM_SCRATCH`; if
  `$SLURM_TMPDIR` is also absent, set `BSSW_SCRATCH_ROOT` explicitly to a
  private path that outlives the job. A silent fallback to `/tmp` on a shared
  node must not be accepted.
- [ ] **Single-image build.** `container/acquire.sh` runs `apptainer build`
  from `Apptainer.def`. Confirm it builds unprivileged (no `--fakeroot` needed,
  since `%post` installs nothing) and that the resulting `baseline.sif` loads
  and serves `/health` at `/opt/bssw/bin/coordinator.py`.
- [ ] **Loopback on shared partitions.** The coordinator binds `127.0.0.1` on
  an ephemeral port. Confirm compute-node loopback connections are permitted
  on the target partition (the SSH-tunnel access pattern the SOW describes).
- [ ] **`sha256sum` availability.** Confirm `sha256sum` is on `PATH` on the compute
  node; without it the job stops with `BSSW-PREQ-COMMAND`.
- [ ] **Exclusive step launch.** `srun --exclusive --ntasks=1` per step; confirm
  the center permits exclusive single-task steps within the allocation.

When a run on a new cluster completes, record it as an applicability record
(`evidence/`) and set the published validation status from its manifest.

Validation record: https://laptop-to-cluster.org/applicability/m2-baseline-anvil-2026-12/

## Acknowledgment

This work was supported by the Better Scientific Software Fellowship Program, a collaborative effort of the U.S. Department of Energy (DOE), Office of Advanced Scientific Research via ANL under Contract DE-AC02-06CH11357 and the National Nuclear Security Administration Advanced Simulation and Computing Program via LLNL under Contract DE-AC52-07NA27344; and by the National Science Foundation (NSF) via SHI under Grant No. 2435328.

Any opinions, findings, and conclusions or recommendations expressed in this material are those of the author(s) and do not necessarily reflect the views of the DOE or NSF.

This work used Anvil at Purdue University through an allocation from the Advanced Cyberinfrastructure Coordination Ecosystem: Services & Support (ACCESS) program, which is supported by U.S. National Science Foundation grants #2138259, #2138286, #2138307, #2137603, and #2138296.

ACCESS and Purdue also ask for these citations:

- Timothy J. Boerner, Stephen Deems, Thomas R. Furlani, Shelley L. Knuth, and John Towns. 2023. ACCESS: Advancing Innovation: NSF’s Advanced Cyberinfrastructure Coordination Ecosystem: Services & Support. “In Practice and Experience in Advanced Research Computing (PEARC ’23)”, July 23–27, 2023, Portland, OR, USA. ACM, New York, NY, USA, 4 pages. https://doi.org/10.1145/3569951.3597559.
- X. Carol Song, Preston Smith, Rajesh Kalyanam, Xiao Zhu, Eric Adams, Kevin Colby, Patrick Finnegan, Erik Gough, Elizabett Hillery, Rick Irvine, Amiya Maji, and Jason St. John. 2022. Anvil - System Architecture and Experiences from Deployment and Early User Operations. In Practice and Experience in Advanced Research Computing (PEARC '22). Association for Computing Machinery, New York, NY, USA, Article 23, 1–9. https://doi.org/10.1145/3491418.3530766
