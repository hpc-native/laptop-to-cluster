# Changelog

The full release notes of laptop-to-cluster, newest first. The site's [Changes](https://laptop-to-cluster.org/about/changes/) page keeps a short summary of each release: what to act on, which test records it added or superseded, and corrections that changed a claim or a status label.

Every version is a tag in this repository; its page is `https://github.com/hpc-native/laptop-to-cluster/releases/tag/<version>`, for example [v0.5.2](https://github.com/hpc-native/laptop-to-cluster/releases/tag/v0.5.2).

## v0.5.2 (2026-12-10)

A documentation and naming release. The baseline templates, the image and the test records are the same as in v0.5.0, so the two December 2026 test records still apply.

### Changed

- The acknowledgments that computing providers ask for appear only beside the results they cover: on each test record page and in the Attribution page's list of computing resources. The repository, evidence and workflow READMEs no longer repeat the ACCESS acknowledgment for Purdue Anvil; they keep the fellowship acknowledgment and disclaimer.
- The site no longer reproduces the papers that ACCESS, Purdue, Jetstream2 and NSF NCAR ask publications to cite. The test records and the Attribution page keep each provider's acknowledgment sentence and link the page it comes from.
- The layered install trees workflow's settings and placeholders start with `L2C_`, as the baseline templates' do since v0.5.0: `L2C_SCRATCH_ROOT`, `L2C_SLURM_ACCOUNT`, `L2C_SLURM_ACCOUNT_GPU`, `L2C_CHARLIECLOUD_PREFIX`, `L2C_HOST_LIBCUDA` and `L2C_BUNDLED_LIBCUDA_DIR`, and its scripts print `L2C_VERSIONS` lines. Setting them no longer trips the baseline templates' check for old `BSSW_` names.
- Release notes move from the Milestone 2 page to this changelog. The site's new [Changes](https://laptop-to-cluster.org/about/changes/) page gives each release a few lines, and the footer's release link opens it; every old link to a release's notes still resolves.
- The Milestone 2 page lists the union of containers (layered install trees), published as the SC26 research poster, with the other work beyond the statement of work; no page announces a module for it.
- Milestone 2 maps the feedback from the June 24, 2026 PESO meeting and US-RSE'26 to the pages that answer it; Module 5 says Charliecloud has no Compose-like command.
- A reading pass makes the learning path shorter and plainer. The sidebar numbers the five-minute tour 0 and marks Run the example as hands-on, and Troubleshooting is titled Troubleshooting. The tour's cleanup step and allocation sentence, Module 1's Adapt it (now a short worksheet), Module 2's readiness paragraph, Module 3's run-folder bullet and status column (one Tested link above the table), Module 4's shared features and Run the example's PBS note say the same in fewer words. Module 2 says the package is in the release you cloned, explains that its line numbers are from v0.5.0, and shows how to pretty-print a JSON file. Module 4 leaves the whole-second detail of the cleanup wait to the workflow README, and Module 5's field notes become one sentence.

## v0.5.1 (2026-12-09)

A documentation release. The templates, the image and the test records are the same as in v0.5.0, so the two December 2026 test records still apply.

### Changed

- Module 4 says in plainer words that the cleanup's wait counts whole seconds, so its forced stop can come up to a second early.
- The workflow README links both current test records, Slurm and PBS, and one sentence in its PBS section now names the template it means.

### Corrected

- Milestone 2 said the Slurm template was first tested in October 2026. An earlier revision ran on Purdue Anvil in July 2026, for Milestone 1; the row now links the July and October records.
- Module 3's Step 4 said the job's output reports that the workflow completed. Since v0.5.0 its last line is `Done: result.json is in the run folder l2c-<job ID>.`, which the step now quotes.
- Module 2's list of what the workflow source holds names `pbs/baseline.pbs` beside `slurm/baseline.sbatch`.
- The five-minute tour's What you need asks for a private folder that outlives the job, as the required `L2C_SCRATCH_ROOT` does since v0.5.0.

## v0.5.0 (2026-12-09)

### Added

- New test records of the launch templates in this release: the Slurm template on Purdue Anvil and the PBS template on NCAR Derecho, each with a run that finished and a run made to fail at the readiness gate. Both were submitted with the new one-line commands, and both ran one image file, built by the release's `container/acquire.sh` in a job on a Derecho compute node.
- Each job prints one line when it starts: the job, the worker and task counts, the two timeouts and the run folder's name.
- A template stops with `L2C-PREQ-VALUE` (67) when a setting with the old `BSSW_` prefix is set (any variable whose name starts with `BSSW_`, even one set for another tool), and prints a warning for an old unprefixed name such as `READINESS_TIMEOUT`, which it no longer reads. `container/acquire.sh` refuses old `BSSW_` settings the same way.
- Module 2 shows the six steps as a dozen-line sketch (Designed, not run) before the full script.
- A unit test keeps the parts the two templates share identical.
- Fixture scenarios for a setting under its old `BSSW_` name, an old unprefixed name, a number with a leading zero and a missing scratch root: `L2C-PREQ-VALUE` (67) and `L2C-PREQ-STORAGE` (72) are now Shim-tested.

### Changed

- The two launch templates read top to bottom: a short header with the submit command, a block of the settings you may change, helpers marked "no need to edit", and six "Step N of 6" banners that match Module 2's timeline. The PBS header no longer carries the stop sequence's details; the workflow README and Module 4 keep them.
- Every setting of the templates and of `container/acquire.sh` starts with `L2C_`, such as `L2C_READINESS_TIMEOUT` and `L2C_SCRATCH_ROOT`, and every diagnostic ID with `L2C-`, such as `L2C-READY-TIMEOUT`; exit codes are unchanged. Troubleshooting lists each old `BSSW-` ID beside its new one. Run folders are named `l2c-<job id>`, and the job name is `l2c-baseline`.
- Both templates find the workflow folder from where you submit (`SLURM_SUBMIT_DIR` or `PBS_O_WORKDIR`, or `L2C_WORKFLOW_ROOT`), so every submit command on the site is one line: the account, the partition or queue, and `L2C_SCRATCH_ROOT`. `L2C_CLEANUP_TIMEOUT` defaults to 5 seconds in both, which keeps the cleanup inside PBS's default `kill_delay`.
- `L2C_SCRATCH_ROOT` is required: without it a job stops with `L2C-PREQ-STORAGE` (72) before it starts any service. The templates had fallen back to the job's temporary folder (`SLURM_TMPDIR`, `TMPDIR` or `/tmp`), which a center may delete when the job ends. Module 4's section on it is now "The run folder".
- A failure prints one plain line, `ERROR <ID>: <message>`, that names the file to read; the JSON line goes to `logs/diagnostic.log` in the run folder. Exit codes are unchanged, except that a missing image checksum file now reports `L2C-PREQ-IMAGE` (68).
- Symbolic links to the image, the input files or the scratch folder are accepted; the checksums still pin the content. The input is checked once, as the job's own copy.
- Both templates build the container command once, as `CONTAINER_CMD`, so the image and its options are set in one place.
- The override variables that only the tests used (`BSSW_KILL_CMD`, `BSSW_SHA256_CMD` and the two version commands) are gone; the fixtures replace `kill` through `BASH_ENV`, since it is a bash builtin.
- Module 2's excerpts and line table, and the home page's crosswalk, come from tag v0.5.0, and Modules 3 and 4, Run the example, the cheat sheet, Troubleshooting and the workflow README follow the new templates. The current test records are the new Anvil and Derecho ones; the October 2026 Anvil record, the December 3 Polaris record and the December 8 Derecho record ran earlier revisions and are marked superseded.

### Corrected

- The Slurm template's cleanup stops the job steps themselves: each step starts through `exec`, so the cleanup's signal reaches `srun` instead of the shell that started it.
- `container/acquire.sh` checks for `apptainer`, `python3` and `sha256sum` before it starts, accepts a relative output path, and moves the image and its checksum file into place only when both are complete.
- The two readiness waits print different messages, a failing `apptainer --version` or input copy prints an ID instead of none, and a stop signal is recorded in `events.jsonl` and always reaches the job output.
- A setting written with a leading zero, such as `READINESS_TIMEOUT=08`, passed the check and then stopped the job with no ID, because bash reads `08` as octal. The templates now reject it with `L2C-PREQ-VALUE` (67).
- The example image is built from the tag's `linux/amd64` image, the one for x86-64 nodes; v0.4.2 pinned its 32-bit `linux/386` image, as its notes say. The image's scripts moved from `/opt/bssw/bin` to `/opt/l2c/bin`, so build the image again after updating: with an older image the job stops at the input check with `L2C-PREQ-INPUT` (73). On Purdue Anvil, `container/acquire.sh` now builds the image without extra privileges; with the 32-bit base it had stopped at `%post`.
- The example's input check refuses a task whose output would be larger than 48 KiB as JSON, below the coordinator's 64 KiB request limit; such a task had passed the check, and its result was then refused. Workers send their results as UTF-8 JSON, without escaping non-ASCII characters.
- Each example request waits only as long as its deadline allows: the socket timeout of a worker request is the time left, at most 5 seconds, and that of a readiness probe the time left, at most 1 second, never less than a tenth of a second. Before, each could wait the full 5 or 1 seconds even when the deadline was closer.
- The success line, `BSSW workflow completed: …`, came before the cleanup, which can still fail and remove `result.json`. Step 5 now prints `Results verified.`, and `Done: result.json is in the run folder …` comes only after the cleanup has stopped every service.
- Comments, the workflow README and Module 4 no longer claim more than the code does: the cleanup runs on a normal exit or a handled signal, `L2C_READINESS_TIMEOUT` is a deadline checked between requests, `events.jsonl` records the order of events, and the checksums show that files match their records, not who made them. Accepting a PBS run follows one rule.
- Troubleshooting, Module 4 and the workflow README say that the first readiness wait and the cleanup's grace period count whole seconds, so each can end up to a second early, and that `L2C_READINESS_TIMEOUT` also caps each example worker's whole run, that the image's programs enforce the same bounds, and that a center's per-job `SLURM_TMPDIR` may be deleted at job end; Module 2's file table says only the launcher reads `endpoint.json`.

## v0.4.2 (2026-12-08)

### Added

- A test record of the PBS template on NCAR Derecho: four cores of one shared node in the develop queue, PBS Professional 2024.1.6 and Apptainer 1.4.1, with the image tested on Purdue Anvil, and a second run made to fail at the readiness gate. Milestone 2 and Module 2 list it in their Tested badge, and Evaluate and adopt shows its summary.
- The NSF NCAR acknowledgment for Derecho, with NCAR's citation, on the record page and under Computing resources on the Attribution page.
- The sidebar's For center staff group links the Derecho test record, before the Polaris one.

### Changed

- NCAR Derecho is the PBS template's primary test record: Module 4's "What the test records found" table quotes it, and the sidebar, the Tested badges, Evaluate and adopt, and every page that names both PBS records list it before ALCF Polaris. Milestone 2 still names Polaris, whose December 3 run met the deliverable. Its container build privileges row quotes a separate build job: the release's `container/acquire.sh` builds the image unprivileged on a Derecho compute node.
- Milestone 2 and Module 2 show one Tested badge for their three test records, in place of three stacked badges: one line per record, naming where it ran, its scheduler and the month, and one "What this means for you" for all three.
- Pages that say where the PBS template was tested name NCAR Derecho beside ALCF Polaris: Milestone 2, Run the example, the five-minute tour, Modules 3, 4 and 5, Evaluate and adopt, Related tools, Troubleshooting, the cheat sheet, and the repository and workflow READMEs.

### Corrected

- Test record pages call a README cited at the tested revision that revision's README; they had said it predated the test run.
- In tables, a file path wraps only after a "/": Milestone 2's template files, Module 2's `container/acquire.sh`, Run the example's `inputs/tasks.json` and two Module 5 commands had split inside a name. On a phone, table cells have less side padding, so two more tables fit without scrolling.
- The example image's lock file names its pinned base's platform as `linux/386`, the tag's 32-bit image; it had said `linux/amd64`. Module 5 and the workflow README say the image is 32-bit, and that an x86-64 node runs it only if its kernel keeps 32-bit support.

## v0.4.1 (2026-12-06)

### Added

- Milestone 2 and Module 2 show a Tested badge for each test record they rest on: the Slurm template on Purdue Anvil and the PBS template on ALCF Polaris. Evaluate and adopt shows both records' summaries.
- Each test record opens with a one-line status: the label, the result, the run made to fail, the scheduler and runtime versions, the run date and the review date.
- The SC26 page explains the poster's idea, layered install trees, from the poster itself, and its acknowledgment follows the links. Milestone 2 and the About roadmap credit the poster for that research, and Module 5 links the overview; a guide module is planned for Milestone 3.
- A Related tools page, under For center staff, groups representative tools that run services on shared clusters by who keeps the services running; it lists tools named in the US-RSE’26 talk and peer-reviewed work, each with the month its source was checked. Evaluate and adopt links it below its decision grid, and it follows that page in the reading order.
- The home page crosswalk's code takes the site's syntax colours, under each idea's tint.

### Changed

- Milestone 1 has one release section and a two-column table. Milestone 2's tables drop columns in which every row was the same and link the templates by file name; Scope notes and the empty "None in this release" sections go; v0.4.0's notes are regrouped into fewer bullets with the same facts; and On this page lists the main sections only.
- The About, Talks and papers, Attribution, Accessibility and Support pages are tighter: an opening paragraph and a tidier roadmap; the link policy in the Talks introduction and the I-GUIDE poster's own title; the acknowledgment in a quiet panel, roles and licenses as two-column lists, and no sponsorship line repeating the acknowledgment; no On this page list on the two one-screen pages; the log-sanitizing rule as a notice; a line on what each issue form is for; and the maintainer's email address shown.
- Evaluate and adopt groups its reasons not to use the pattern into five, keeping every condition, and says what PBS does instead of the Slurm-only assumptions.
- Test record pages show the configuration more compactly (no Environment role row, Operated by only for a self-managed system, and one date row when a run was validated the same day), list both runs in one evidence table, show a commit revision as a short link, and list under Provenance only the sources not already shown.
- The glossary reads as two columns where there is room, and its labels section is headed "Status labels". On screen, the cheat sheet keeps step names whole and groups the error IDs; it still prints on one page.
- Every lede takes the column's width and wraps like the text below it. Concept rows and crosswalk headings break before the arrow, and the crosswalk's arrow sits level with its first lines; Slurm and PBS tables keep more directives on one line; the tour's big idea takes the home page's heading, and its On this page lists the main sections only; Module 1's README link opens the workflow package's README in the current release; Module 2 says why its excerpts quote v0.1.0; Module 3's worksheet headers are shorter; and Module 5's FROM line fits.
- The CI, release and rollback workflows use the Node 24 versions of their GitHub actions.

### Corrected

- The home page's four concept notes are in the text colour again; in v0.4.0 a class-name clash made them muted.
- Each test record table had a frame inside a frame; it now has one, and its hashes break into even halves.
- The Purdue Anvil test records point at the project's current repository address, and the October 2026 record cites the Slurm template it ran.
- The ALCF Polaris test record links its two evidence bundles at the commit that added them; since v0.3.0 the links had pointed at the tested commit, which predates the bundles, and GitHub found neither file. The evidence check now fails a record whose links miss their bundles.
- Module 4's table of what the test records say drops its Scratch root row, which only repeated a general Polaris sentence that belongs to the account row.

## v0.4.0 (2026-12-05)

v0.4.0 includes the changes prepared as v0.3.2, which was not released on its own.

### Added

- Run the example opens with a one-line check that your cluster has Slurm, so the first command can be copied without scrolling, even on a phone. Its quick start for Slurm gets the code, builds the image, checks the input and submits the job in one command that stops at the first step that fails, and "How we know this works" links both test records.
- Run the example's "Check that it worked" gives the commands that read the scheduler's record of the job, the last line of its output, the result, and the order of its events.
- The US-RSE’26 talk links its slides on Zenodo, and the SC26 poster links its page in the SC26 proceedings, which has the poster and its summary; this page lists both under "Materials posted".
- Module 4's "What varies by center" adds a table of what the Purdue Anvil and ALCF Polaris test records say about each value, after the table of Slurm and PBS syntax.

### Changed

- Run the example: every step has the same shape (what to check first, the command under a header that says where to run it, then what success looks like beside what to check if it fails), the walkthrough steps are numbered, and it asks for your local values before the prerequisite checks that use them. Module 4's "Submit under PBS" uses the same layout.
- The home page's first screen says what the site is, a learning guide for Docker Compose users, and offers one main action, the five-minute tour, with Run the example beside it. Its figure pairs the same programs row by row: on your laptop Docker runs them with no time limit, and on a cluster one allocation runs them on one node for a fixed time. Each door leads with where it goes, then who it is for and its time, and shows when the pointer or keyboard focus is on it.
- Further down the home page, the big idea is headed "The allocation is the orchestrator" and reads in two columns, each cluster term linking its glossary entry; the crosswalk shows one idea at a time (each idea's tab pairs only its Compose lines and its cluster lines, side by side, and an All lines tab shows both files whole), its code no longer wraps back to the left edge, and "···" marks lines left out; and a new note says what "laptop" means here, including the `--platform linux/amd64` that an image built on an Apple Silicon Mac needs. The test-record badge, the status-label key, the author credit, the line of project facts and the closing call to action leave the home page; the tour, the glossary, Module 2 and the About pages keep what readers need from them, and the talk and poster line moves to the end.
- Prose, code, tables and step boxes share one column and line up at both edges; only the diagrams are wider, and tables sit in a framed box. Key points sit in a tinted card, the disclosures that hold the tour's steps, the crosswalk and the release notes look like buttons, inline code no longer breaks at a hyphen (a flag such as `--cpus-per-task` stays whole), and the Copy buttons, the theme toggle and the GitHub link are easier to tap.
- The footer is shorter: one line links the funding acknowledgment in the first section of the Attribution page, and carries the edit link and the last-updated date. The cheat sheet and both event pages still print the acknowledgment in full. The footer no longer repeats the header's GitHub link, and Evaluate and adopt's Next link now goes to Troubleshooting.
- Module 4's Slurm-to-PBS crosswalk and the scheduler values on Run the example compare Slurm and PBS task by task; on a narrow screen each task stacks, and no command breaks inside a flag. "What varies by center" breaks commands the same way, and becomes a table only when it has room for one.
- Each repeated item has one home, and other pages link to it: the files you edit and the 14 settings are in Module 3 (Module 2's "Adapt it" links there), the six-step timeline in Module 2, the definitions of the three labels in the glossary, and "What varies by center" in Module 4. Module 1 tells the Compose mapping once, in its table, with its Compose sketch on short lines; Module 4 states its `TMPDIR` and `kill_delay` rules once, in "Submit under PBS"; Modules 4 and 5 open with a short status instead of ending with a "What was tested" section. Evaluate and adopt folds its Limits into "When not to use this pattern", and its checklist points to the assumptions table; the glossary folds readiness check, semantic readiness, readiness contract and verifier into their main entries; the cheat sheet marks only the rows that have not run on a cluster, and lists the error IDs once, in exit-code order, each with its label.
- Wording is tighter across Run the example, the tour, the modules, Troubleshooting, the glossary, and the About, event and milestone pages: repeated passages are cut and long sentences split, without changing what any page claims. The tour and Modules 1 to 5 open with "Before you start", their prerequisites and required resources, instead of a list of objectives, and the Support page's title and summary say what the page covers.
- The release notes on this page sit in one section, closed until you open it, and a link to a release's notes opens it. The glossary separates its entries with a hairline, marks the entry a link lands on, and puts each Compose note on its own line. Test record pages show the tested configuration as one compact table, the home page crosswalk's code panes can be scrolled from the keyboard, and in the sidebar the milestones sit in the Project group.

### Deprecated

- The Guide index at `/resources/` is retired. Its address redirects to the five-minute tour, and links to its sections land there.

### Corrected

- Module 2 and Module 3 no longer say `expected/results.json` can be deleted. The job checks for it when it starts and stops with [`BSSW-PREQ-INPUT`](https://laptop-to-cluster.org/diagnostics/#bssw-preq-input) if it is missing, so the pages say to replace it, or to delete it only together with the result check and that start-up check.
- The CPU rule reads the same everywhere: one CPU for the coordinator and one per worker, so at least `WORKER_COUNT` + 1.
- Evaluate and adopt no longer names Ray or SkyPilot as tools whose components recover on their own.
- Run the example quotes `result.json` as the job writes it, one line of JSON; describes `container/acquire.sh` in the order it works (it installs the image, then writes its SHA-256); and says that script needs `python3`. Module 1's exercise asks for what its Adapt it section names.
- The readiness gate waits for the coordinator's address and then for its answer, each within `READINESS_TIMEOUT` (30 seconds by default), and the same limit caps each worker's run. The tour, Module 2, Run the example, Evaluate and adopt and the timeline had described one 30-second wait. Troubleshooting adds the worker case to [`BSSW-WORKER-EXIT`](https://laptop-to-cluster.org/diagnostics/#bssw-worker-exit).
- The cleanup step runs when the script exits, but not if the scheduler kills the job outright; the tour had said it runs however the job ends. The scratch root is a private folder that outlives the job, on the pages (Run the example included) and in the package README, and Evaluate and adopt no longer says nothing is kept beyond the allocation.
- Labels cover only what they should: the tour no longer says Module 5 runs the image under Charliecloud; Module 1 marks only accelerator requests Designed, not run; Module 5 names both test records; Module 3 says its Tested rows that name no system ran on Purdue Anvil; and the cheat sheet says a readiness timeout is Tested only at the wait for the coordinator's address, and Shim-tested at the wait for its `/health` answer.
- Module 4 gives one `CLEANUP_TIMEOUT` margin, at least 5 seconds below the scheduler's grace period, and counts its adapter variables correctly: 14 per template, twelve of them shared. Module 2 gives the input check as the first cause of exit 73, and Milestone 1 no longer says its pages were never revised.
- Flags in code on Run the example and Modules 4 and 5, such as `srun --pty` and `--cleanenv`, showed an en dash in place of their two hyphens. They now print as typed.

## v0.3.1 (2026-12-03)

### Added

- A share image, so a link to any page shows the guide’s title card in chat and social apps.
- On the home page, a key to the three labels the site uses for how much proof stands behind a claim. The pages that define the labels now use the same words.
- Each home page door shows how long its page takes, taken from the line above that page’s title.
- Troubleshooting has rows that start from what you see when the job printed no ID, and each entry shows its exit status.
- Glossary entries for account and partition (queue).
- The tour links outside guides for the Compose, shell and Slurm basics it assumes, and says what the guide does not cover, with the SC26 tutorial “Using Containers to Accelerate HPC” as the next step for containers. Module 5 points readers new to containers to the same tutorial, and Module 3 links Docker’s Compose file reference.
- The sidebar lists the ALCF Polaris test record, in a new “For center staff” group with Evaluate and adopt and the Purdue Anvil test record.

### Changed

- The summary under each page title and the home page introduction use the body text size.
- Evaluate and adopt puts when not to use the pattern and the decision grid right after what the pattern is, shows its reading time, and links the off-cluster test fixtures in its sources.
- Troubleshooting’s introduction links to the list of IDs, and a new first row helps when you have only the job’s exit status.
- The sidebar group “Evidence” is now “Milestones”.
- The four oldest troubleshooting entries, `BSSW-PREQ-SLURM`, `BSSW-PREQ-APPTAINER`, `BSSW-PREQ-STORAGE` and `BSSW-READY-TIMEOUT`, are rewritten in plain words.
- Run the example, Module 2 and Module 4 say “account” for the name jobs are charged to, and Run the example lists what to remove from a log before sharing it, as the support page and Troubleshooting now do.
- Glossary terms are no bolder than the headings.
- The site description names PBS.
- Every module ends the same way: Key points, Check your work, Continue learning, then Sources and scope. The tour and Run the example gain a Continue learning section, and the workflow package links and Module 3’s next step move into it.
- The reference pages (Troubleshooting, the cheat sheet, the glossary, and the About, Accessibility, Attribution and Support pages) end with Related pages.
- The share card’s alt text names the card instead of repeating the page title and description beside it.
- The cheat sheet prints the acknowledgment at 8 point instead of 7.
- The two current test records describe the run that was made to fail in two short sentences.

### Corrected

- [`BSSW-CLEANUP-CHILD`](https://laptop-to-cluster.org/diagnostics/#bssw-cleanup-child) (exit 79) means the command that stops a job step failed. A step that only needs longer to stop is forced to stop without this ID. The entry’s title, causes and recovery steps now say so.
- [`BSSW-PREQ-INPUT`](https://laptop-to-cluster.org/diagnostics/#bssw-preq-input) lists a container that does not start during the input check as a cause of exit 73, and Module 2 sends a container that cannot start or reach the run folder there instead of to `BSSW-PREQ-STORAGE`.
- `BSSW-PREQ-IMAGE` and `BSSW-INTEGRITY-IMAGE` say that `container/acquire.sh` prints the same ID, not that it exits with the same code.
- The tour and Module 5 say the example is Tested with PBS on ALCF Polaris as well as with Slurm on Purdue Anvil.
- Module 4’s sources say the PBS template is labelled by its test record.

## v0.3.0 (2026-12-02)

### Added

- Module 4, [Slurm and PBS launch templates](https://laptop-to-cluster.org/guide/slurm-and-pbs-templates/): the example job written for PBS (`pbs/baseline.pbs`), a walk-through of each change, how to submit it, and a "What varies by center" table. The PBS template is Tested on ALCF Polaris.
- Module 5, [Apptainer and Charliecloud](https://laptop-to-cluster.org/guide/apptainer-and-charliecloud/): how the same image is built and run under each runtime, and what a center must allow. Charliecloud with this workflow is Designed, not run.
- A [portability-boundaries section](https://laptop-to-cluster.org/guide/compose-to-hpc-translation/#portability-boundaries) in Module 3 that labels each scheduler and runtime combination.
- An [SC26 poster page](https://laptop-to-cluster.org/events/sc26-2026/) that links to the poster’s program entry and its artifact repository.
- A troubleshooting entry for [BSSW-PREQ-PBS](https://laptop-to-cluster.org/diagnostics/#bssw-preq-pbs), PBS notes in the entries both templates share, and glossary entries for the container terms Module 5 uses.
- Test records can now describe a PBS run.
- A Copy button on each code block.
- A test record of the PBS template on ALCF Polaris, December 2026, with ALCF's acknowledgment on its page. Module 4's "What varies by center" table gains an ALCF Polaris column.
- The ACCESS acknowledgment for Purdue Anvil, without the allocation number, with the two citations ACCESS and Purdue ask for. It is on each Anvil test record, in a new [Computing resources](https://laptop-to-cluster.org/about/attribution/#computing-resources) section of the attribution page, and in the four READMEs that carry the fellowship acknowledgment.

### Changed

- Layered install trees, planned as Module 5, move to Milestone 3 (see [Moved to Milestone 3](#planned)).
- This page lists each Milestone 2 deliverable under the deliverable it belongs to.
- This page names the two dissemination engagements the statement of work asks for, the I-GUIDE Forum 2026 poster and the US-RSE’26 talk, and lists the SC26 research poster as an additional one.
- Run the example, Evaluate and adopt and the tour point PBS readers to Module 4, and the cheat sheet gives the PBS submit command.
- Run the example says which parts of the workflow folder are unchanged since the tested v0.1.0 revision: the Slurm job is, and the PBS template is new.
- Run the example walks a first-time Slurm user through the job: where the job id comes from, how to wait for the job and cancel it, and how to get a shell on a compute node. Its submit command includes the account and partition.
- Troubleshooting lists its entries in the order the job makes its checks, and says what to do when no BSSW ID is printed.
- On guide pages the six-step timeline reads as a list, and its key names the coordinator and worker lines.
- Every page gives the same rule for results: copy them out as soon as the job finishes.
- The home page asks whether you are new to Slurm or PBS, or already submit batch jobs, and each door is a link across its whole card.
- The “What varies by center” table shows its link to the test record above the table, where keyboard focus stays visible.
- On tablets and narrow laptop windows, wide figures no longer start off the screen or under the sidebar, and the home page's figure keeps its programs inside their allocation instead of scrolling the page sideways.
- Diagrams keep their 14px text on every screen and scroll sideways on a phone instead of shrinking; a line above a diagram that scrolls says so.
- In windows from 1152 to 1439px wide, the On this page list shows above the page. Before, it was hidden at those widths.
- The cheat sheet's concept shapes are hidden from screen readers, and its two cleanup rows are numbered 6a and 6b. Module 3's submit command matches Run the example's.
- The tour fits its five minutes: who the guide is for and what you need come first, and the step details sit behind a disclosure.
- The sidebar numbers the modules as the pages call themselves, and every page's next links follow the same order. Module 1 and Module 2 titles use sentence case, and Module 2 is a reading page that sends you to Run the example for the steps.
- Page titles, section headings, talk titles, pager titles and search results follow the type scale; no text is under 14px.
- Each troubleshooting entry has a link to itself, and links to older IDs land with the entry in view.
- Commands and IDs are marked so that a browser's page translation leaves them alone.
- The cheat sheet prints on one page, Letter or A4, and test-record pages use one name.
- The About page's roadmap names each milestone in full, and the home page no longer leaves an empty band above its footer.

## v0.2.1 (2026-12-01)

### Added

- A single sun and moon button switches between the light and dark themes. Until you press it, the site follows your system setting.
- Module 2’s code excerpts sit behind a “Show the code” toggle, so the explanation reads first; the title, source link and annotation stay visible.
- Each troubleshooting entry is an expandable section, and a link to an entry opens it.

### Changed

- The site is built on the standard Starlight documentation template. Every page keeps its address.
- The home page has one starting point, the five-minute tour, and explains an allocation and root access in plain words.
- The home page no longer features the US-RSE’26 talk; it points to the Talks and papers page, which lists every talk and poster.
- The repository is reorganised: the site lives in `website/`, the README is shorter, `LICENSE` holds the full Apache License 2.0 text, and the README’s License section replaces the artifact inventory, the third-party record and the `licenses/` folder.
- The repository has moved to the `hpc-native` organization on GitHub: [github.com/hpc-native/laptop-to-cluster](https://github.com/hpc-native/laptop-to-cluster). Links to its old address still work.

### Corrected

- The Attribution page links to the current license files and credits the site’s fonts.
- Tested claims on the home page come only from the dated test record.

## v0.2.0 (2026-10-20)

### Added

- A home page written for newcomers: a two-environment figure, three doors (understand the model, translate a Compose file, evaluate and adopt), the four concepts of the big idea, and a Compose-to-sbatch crosswalk.
- A six-step timeline of one allocation from start to finish, on the five-minute tour and in Modules 1–2.
- A five-minute tour of the model, a Compose-to-Slurm translation module, and an evaluation guide for research software engineers and center staff, including what has not been tested.
- A Talks and papers page that links to each presentation where it is hosted.
- An evidence badge and panel on pages that rely on a test, each linking to the dated test record. Material not run on a cluster is labelled “Shim-tested” (run off-cluster against test fixtures) or “Designed, not run”.
- A new visual system: self-hosted fonts, and light and dark themes that follow your system setting. One toggle switches the theme and remembers your choice.

### Changed

- Module 2 explains which parts of the workflow package to keep, which to replace, and how its result files are meant to be read.
- The getting-started path, the glossary and the navigation follow the same plain-language-first order as the home page.
- Each test record opens with a plain-language summary of what was tested.
- Module 2 was re-tested in October 2026. The image was reused, not rebuilt: it has the same digest as the July build, because this release’s script cannot rebuild it without privileges on the newer Apptainer there. The [dated test record](https://laptop-to-cluster.org/applicability/m2-baseline-anvil-2026-10/) gives the date, the system and the versions, and the July record is kept.

### Corrected

- The v0.2.0 workflow README now points to the dated validation record instead of describing the workflow as not run.
- Diagnostic identifiers are consistent between the diagnostics page and the workflow.
- The test record now lists the deliberate failure run next to the successful run.
- The README fingerprints shown on the July test record and on the scheduler-as-orchestrator page now match the files at the v0.1.0 tag they link to.

## v0.1.0 (2026-08-07)

The Milestone 1 release. Its notes are on the [Milestone 1 page](https://laptop-to-cluster.org/milestones/1/#release-v0-1-0).
