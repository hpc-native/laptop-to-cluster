---
title: "Changes"
description: "What each release changed that you may need to act on: renamed settings, new or superseded test records, and corrected claims."
lastUpdated: 2026-12-10
---
<article>

Each release lists only what you may need to act on, the test records it added or superseded, and corrections that changed a claim or a status label. The full notes of every release are in the repository's [CHANGELOG.md](https://github.com/hpc-native/laptop-to-cluster/blob/main/CHANGELOG.md). To cite a release, use its page on GitHub, for example [v0.5.2](https://github.com/hpc-native/laptop-to-cluster/releases/tag/v0.5.2).

## v0.5.2, December 10, 2026 {#release-v0-5-2}

A documentation and naming release; the v0.5.0 test records still apply.

- The layered install trees workflow's settings start with `L2C_`, like the baseline templates'. Rename any `BSSW_` setting you set for it.
- Provider acknowledgments appear only on the test records and the [Attribution](/about/attribution/#computing-resources) page. The site no longer reproduces the papers the providers ask publications to cite.
- Release notes moved here from the Milestone 2 page.

## v0.5.1, December 9, 2026 {#release-v0-5-1}

Documentation only; the v0.5.0 test records still apply.

- Correction: the Slurm template was first tested on Purdue Anvil in July 2026, for Milestone 1, not in October.

## v0.5.0, December 9, 2026 {#release-v0-5-0}

- Every setting starts with `L2C_` and every failure ID with `L2C-`. A setting under its old `BSSW_` name stops the job with exit 67; [Troubleshooting](/diagnostics/) lists each old ID beside its new one.
- `L2C_SCRATCH_ROOT` is required: without it the job stops with exit 72.
- The example image is built from the `linux/amd64` base, with its programs in `/opt/l2c/bin`, so build it again if you built it with an earlier release. On Purdue Anvil, `container/acquire.sh` now builds it without extra privileges.
- The Slurm template's cleanup stops each job step itself, and the `Done` line prints only after the cleanup has finished.
- New test records: [Purdue Anvil (Slurm)](/applicability/m2-baseline-anvil-2026-12/) and [NCAR Derecho (PBS)](/applicability/m2-baseline-derecho-2026-12b/). They supersede the October 2026 Anvil, December 3 Polaris and December 8 Derecho records.

## v0.4.2, December 8, 2026 {#release-v0-4-2}

- New test record: [NCAR Derecho (PBS)](/applicability/m2-baseline-derecho-2026-12/), since superseded.
- Correction: the example image's base was the 32-bit `linux/386` image, not `linux/amd64` as its lock file said. v0.5.0 switched it.

## v0.4.1, December 6, 2026 {#release-v0-4-1}

- Milestone 2 and Module 2 show a Tested badge for each test record they rest on.
- Correction: the [ALCF Polaris record](/applicability/m2-baseline-polaris-2026-12/) linked its evidence bundles at a commit that did not hold them.

## v0.4.0, December 5, 2026 {#release-v0-4-0}

<span id="release-v0-3-2"></span>It includes the changes prepared as v0.3.2.

- The Guide index at `/resources/` is retired; its address redirects to the [five-minute tour](/guide/tour/).
- Corrections: `expected/results.json` cannot be deleted, because the job checks for it, and the cleanup step does not run if the scheduler kills the job outright.
- Each page's footer links the full funding acknowledgment on the [Attribution](/about/attribution/#funding-acknowledgment) page.

## Earlier releases {#earlier-releases}

- <span id="release-v0-3-1"></span>**v0.3.1, December 3, 2026.** Troubleshooting covers jobs that print no ID, and corrects what exit codes 73 and 79 mean.
- <span id="release-v0-3-0"></span>**v0.3.0, December 2, 2026.** Modules 4 and 5, the PBS template and its test record on ALCF Polaris, since superseded.
- <span id="release-v0-2-1"></span>**v0.2.1, December 1, 2026.** The site moved to the standard Starlight template and the repository to the `hpc-native` organization; every address kept working.
- <span id="release-v0-2-0"></span>**v0.2.0, October 20, 2026.** The home page, the five-minute tour, Module 3 and Evaluate and adopt, and a re-test of Module 2 on Purdue Anvil in October 2026, since superseded.
- <span id="release-v0-1-0"></span>**v0.1.0.** The Milestone 1 release; its notes are on [Milestone 1](/milestones/1/#release-v0-1-0).

</article>
