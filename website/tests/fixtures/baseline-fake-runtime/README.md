# Deterministic baseline fake runtime

`run-scenario.sh` supplies fake Slurm, Apptainer, process, monotonic-timeout, and
job-filesystem boundaries. It never starts a container or claims cluster validation.
Supported scenarios are `success`, `invalid-input`, `early-coordinator-exit`,
`worker-failure`, `checksum-mismatch`, `verification-failure`, `cleanup-failure`,
`readiness-timeout`, and four setting checks: `old-name` (a `BSSW_` setting),
`unprefixed-name` (an old unprefixed setting), `leading-zero-value` and
`no-scratch-root`.

Each run uses a private job-scoped directory, preserves separate coordinator,
readiness, worker, verification, and diagnostic logs, and prints only the fixture
runtime path. Diagnostic messages intentionally exclude account names, hostnames,
tokens, input payloads, and source paths.

The job runs in its own process group. When it exits, the runner writes any
process the job left running to `left-running.txt` in the output folder, then
stops them, as a scheduler does at job end. The job's own cleanup should leave
that file empty. If the runner cannot take that record, because `ps` fails or
the job did not get its own process group, the file says "not checked" and why.
