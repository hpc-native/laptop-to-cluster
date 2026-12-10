/* Acknowledgments that a computing resource's organizations ask for (the program that allocated the time,
   and the center that runs the system), kept apart from the Better Scientific Software Fellowship
   acknowledgment (acknowledgment.ts), which they never join or modify. A test record on a system that
   needs one must carry its key (systems.ts, requiredAcknowledgment); the record page prints it in its own
   section, and the attribution page lists each one a record uses. Each text is the organization's own
   wording, copied from its policy page. Never retype or paraphrase it. The one change the project makes
   is to leave out allocation numbers (project decision, 2026-11-30); the entry's `note` says so. The
   citations some providers ask publications to include are not reproduced: the site is not a publication
   (project decision, 2026-12-09). */

/** A page the wording comes from, linked by its own title. */
export interface ResourceSource {
  readonly title: string;
  readonly url: string;
}

export interface ResourceAcknowledgment {
  readonly heading: string;
  readonly text: string;
  /** Who requires the text, and how the text differs from theirs. Printed under the text. */
  readonly note: string;
  readonly sources: readonly ResourceSource[];
}

/* ALCF Acknowledgement Policy, section "Non-INCITE, Non-ALCC ALCF Acknowledgement" (for Director's
   Discretionary, Early Science Program and other allocations outside INCITE and ALCC):
   https://docs.alcf.anl.gov/policies/alcf-acknowledgement-policy/ (page last updated 2025-11-11,
   read 2026-11-29). ALCF's own copy of the policy is https://www.alcf.anl.gov/user-guides/alcf-acknowledgement-policy
   (it refused automated fetches). INCITE and ALCC allocations use different wording; do not use this
   text for them. */
export const ALCF_ACKNOWLEDGMENT =
  'This research used resources of the Argonne Leadership Computing Facility, which is a U.S. Department of Energy Office of Science User Facility operated under contract DE-AC02-06CH11357.';

/* "Acknowledging and Citing ACCESS", https://access-ci.org/about/acknowledging-access/ (modified 2026-08-03,
   read 2026-11-30). Under "Acknowledge the contribution of individual resource providers and cite this
   publication:" it gives this template. An older copy on support.access-ci.org
   reads "National Science Foundation" without "U.S."; the page above is the current one. */
export const ACCESS_ACKNOWLEDGMENT_TEMPLATE =
  'This work used [resource-name] at [resource provider] through allocation [allocation number] from the Advanced Cyberinfrastructure Coordination Ecosystem: Services & Support (ACCESS) program, which is supported by U.S. National Science Foundation grants #2138259, #2138286, #2138307, #2137603, and #2138296.';

/* The template for Anvil at Purdue University. "through allocation [allocation number]" reads "through an
   allocation", because the site leaves out the allocation number; every other character is ACCESS's. */
export const ACCESS_ANVIL_ACKNOWLEDGMENT =
  'This work used Anvil at Purdue University through an allocation from the Advanced Cyberinfrastructure Coordination Ecosystem: Services & Support (ACCESS) program, which is supported by U.S. National Science Foundation grants #2138259, #2138286, #2138307, #2137603, and #2138296.';

/* The template for Jetstream2 at Indiana University, made the same way as Anvil's: "through allocation
   [allocation number]" reads "through an allocation", every other character is ACCESS's. */
export const ACCESS_JETSTREAM2_ACKNOWLEDGMENT =
  'This work used Jetstream2 at Indiana University through an allocation from the Advanced Cyberinfrastructure Coordination Ecosystem: Services & Support (ACCESS) program, which is supported by U.S. National Science Foundation grants #2138259, #2138286, #2138307, #2137603, and #2138296.';

/* "Acknowledging NSF NCAR and CISL", https://ncar-hpc-docs.readthedocs.io/en/latest/getting-started/acknowledging-ncar-and-cisl/
   (source NCAR/HPC-Docs docs/getting-started/acknowledging-ncar-and-cisl.md at commit 421ca41, read 2026-12-08):
   "A requirement of all allocations and use of NSF NCAR HPC resources managed by CISL [...] is to acknowledge
   NSF NCAR support for your research." Under "For Derecho projects", "Acknowledgments", "For University/CHAP and
   NSF NCAR allocations" (the project's is an Exploratory Allocation (University)); NCAR asks that the DOI stay
   in the text. */
export const NCAR_DERECHO_ACKNOWLEDGMENT =
  'We would like to acknowledge high-performance computing support from the Derecho system (doi:10.5065/qx9a-pg09) provided by the NSF National Center for Atmospheric Research (NCAR), sponsored by the National Science Foundation.';

const ACKNOWLEDGMENTS = {
  alcf: {
    heading: 'Argonne Leadership Computing Facility acknowledgment',
    text: ALCF_ACKNOWLEDGMENT,
    note: 'ALCF requires this sentence.',
    sources: [{ title: 'ALCF Acknowledgement Policy', url: 'https://docs.alcf.anl.gov/policies/alcf-acknowledgement-policy/' }],
  },
  'access-anvil': {
    heading: 'ACCESS acknowledgment for Purdue Anvil',
    text: ACCESS_ANVIL_ACKNOWLEDGMENT,
    note: 'ACCESS, which allocated the time, requires this sentence. It is ACCESS’s, with the allocation number left out.',
    sources: [{ title: 'Acknowledging and Citing ACCESS', url: 'https://access-ci.org/about/acknowledging-access/' }],
  },
  'access-jetstream2': {
    heading: 'ACCESS acknowledgment for Jetstream2',
    text: ACCESS_JETSTREAM2_ACKNOWLEDGMENT,
    note: 'ACCESS, which allocated the time, requires this sentence. It is ACCESS’s, with the allocation number left out.',
    sources: [{ title: 'Acknowledging and Citing ACCESS', url: 'https://access-ci.org/about/acknowledging-access/' }],
  },
  'ncar-derecho': {
    heading: 'NSF NCAR acknowledgment for Derecho',
    text: NCAR_DERECHO_ACKNOWLEDGMENT,
    note: 'NSF NCAR requires users to acknowledge its support. This is its sentence for University allocations, which must keep the DOI.',
    sources: [{ title: 'Acknowledging NSF NCAR and CISL', url: 'https://ncar-hpc-docs.readthedocs.io/en/latest/getting-started/acknowledging-ncar-and-cisl/' }],
  },
} satisfies Record<string, ResourceAcknowledgment>;

export type ResourceAcknowledgmentKey = keyof typeof ACKNOWLEDGMENTS;
export const RESOURCE_ACKNOWLEDGMENTS: Readonly<Record<ResourceAcknowledgmentKey, ResourceAcknowledgment>> = ACKNOWLEDGMENTS;
/** The keys a record may name, for the record schema. */
export const RESOURCE_ACKNOWLEDGMENT_KEYS = Object.keys(ACKNOWLEDGMENTS) as [ResourceAcknowledgmentKey, ...ResourceAcknowledgmentKey[]];
