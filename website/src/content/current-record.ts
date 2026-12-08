/* The test record the site presents as the current one: the Tested badges on the home page, Module 2
   and the evaluation guide, the "Test record" links, and the sidebar entry all read it from here.
   A page that cites a specific record (a milestone page, a dated note such as "the October 2026
   test") keeps that record's id written out. A new record becomes current by changing this id. */
export const CURRENT_RECORD_ID = 'm2-baseline-anvil-2026-10';

/** The current record's page. */
export const CURRENT_RECORD_PATH = `/applicability/${CURRENT_RECORD_ID}/`;

/* The PBS template's primary test record, at a center: NCAR Derecho. Module 4 cites it, and its "What the
   test records found" table shows it beside the Slurm record (cluster-values.yml points at its items).
   Wherever both PBS records appear, it comes first. */
export const CURRENT_PBS_RECORD_ID = 'm2-baseline-derecho-2026-12';

/** The PBS record's page. */
export const CURRENT_PBS_RECORD_PATH = `/applicability/${CURRENT_PBS_RECORD_ID}/`;

/* The PBS template's other test record: ALCF Polaris, whose run of December 3, 2026 met the Milestone 2
   deliverable. Module 2, the evaluation guide and the sidebar show it after the primary record. */
export const SECONDARY_PBS_RECORD_ID = 'm2-baseline-polaris-2026-12';

/** The secondary PBS record's page. */
export const SECONDARY_PBS_RECORD_PATH = `/applicability/${SECONDARY_PBS_RECORD_ID}/`;
