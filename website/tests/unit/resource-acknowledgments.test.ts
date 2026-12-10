import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ACKNOWLEDGMENT_DISCLAIMER, ACKNOWLEDGMENT_STATEMENT, ACKNOWLEDGMENT_TEXT } from '../../src/content/acknowledgment';
import {
  ACCESS_ACKNOWLEDGMENT_TEMPLATE, ACCESS_ANVIL_ACKNOWLEDGMENT, ACCESS_JETSTREAM2_ACKNOWLEDGMENT, NCAR_DERECHO_ACKNOWLEDGMENT,
  RESOURCE_ACKNOWLEDGMENTS,
} from '../../src/content/resource-acknowledgments';
import { applicabilityRecordSchema } from '../../src/content/schema';
import { SYSTEMS, SYSTEM_NAMES } from '../../src/content/systems';
import { FUNDED_READMES, read, root, trackedTextFiles } from './content-helpers';

/* An ACCESS project id is three letters and six digits (an XSEDE one began with TG-); a cluster account
   made for an ACCESS user starts with x-. Neither may appear in anything the repository publishes. */
const ALLOCATION_ID = /\b[A-Z]{3}\d{6}\b|\bTG-[A-Z]{3}\d{6}\b/i;
const ACCESS_ACCOUNT = /\bx-[a-z]{2,}\d\b/;
const anvil = RESOURCE_ACKNOWLEDGMENTS['access-anvil'];
const jetstream2 = RESOURCE_ACKNOWLEDGMENTS['access-jetstream2'];
const records = readdirSync(join(root, 'src/content/applicability')).filter((name) => name.endsWith('.yml'))
  .map((name) => parse(read(`src/content/applicability/${name}`)) as Record<string, any>);
const count = (text: string, part: string) => text.split(part).length - 1;

describe('the ACCESS acknowledgment for Purdue Anvil', () => {
  it('is ACCESS’s template with Anvil named and the allocation number left out; every other character is ACCESS’s', () => {
    expect(ACCESS_ANVIL_ACKNOWLEDGMENT).toBe(ACCESS_ACKNOWLEDGMENT_TEMPLATE
      .replace('[resource-name]', 'Anvil')
      .replace('[resource provider]', 'Purdue University')
      .replace('through allocation [allocation number]', 'through an allocation'));
    expect(anvil.text).toBe(ACCESS_ANVIL_ACKNOWLEDGMENT);
  });
  it('says who requires it and where its wording comes from, and carries no citation (the site is not a publication)', () => {
    expect(anvil.note).toBe('ACCESS, which allocated the time, requires this sentence. It is ACCESS’s, with the allocation number left out.');
    expect(anvil.sources).toEqual([{ title: 'Acknowledging and Citing ACCESS', url: 'https://access-ci.org/about/acknowledging-access/' }]);
    expect(anvil).not.toHaveProperty('citations');
  });
  it('names no allocation and leaves no placeholder', () => {
    expect(ACCESS_ANVIL_ACKNOWLEDGMENT).not.toMatch(/[[\]]/);
    expect(ACCESS_ANVIL_ACKNOWLEDGMENT).not.toMatch(ALLOCATION_ID);
    expect(ACCESS_ANVIL_ACKNOWLEDGMENT).toContain('through an allocation from the Advanced Cyberinfrastructure Coordination Ecosystem');
  });
  it('stays apart from the fellowship acknowledgment, which never names ACCESS', () => {
    expect(ACKNOWLEDGMENT_TEXT).not.toContain('ACCESS');
    expect(ACCESS_ANVIL_ACKNOWLEDGMENT).not.toContain('Better Scientific Software');
    expect(read('src/content/acknowledgment.ts')).not.toContain('Advanced Cyberinfrastructure Coordination Ecosystem');
  });
});

describe('the ACCESS acknowledgment for Jetstream2', () => {
  it('is ACCESS’s template with Jetstream2 named and the allocation number left out; every other character is ACCESS’s', () => {
    expect(ACCESS_JETSTREAM2_ACKNOWLEDGMENT).toBe(ACCESS_ACKNOWLEDGMENT_TEMPLATE
      .replace('[resource-name]', 'Jetstream2')
      .replace('[resource provider]', 'Indiana University')
      .replace('through allocation [allocation number]', 'through an allocation'));
    expect(jetstream2.text).toBe(ACCESS_JETSTREAM2_ACKNOWLEDGMENT);
  });
  it('says who requires it and where its wording comes from, and carries no citation', () => {
    expect(jetstream2.note).toBe('ACCESS, which allocated the time, requires this sentence. It is ACCESS’s, with the allocation number left out.');
    expect(jetstream2.sources).toEqual([{ title: 'Acknowledging and Citing ACCESS', url: 'https://access-ci.org/about/acknowledging-access/' }]);
    expect(jetstream2).not.toHaveProperty('citations');
  });
  it('names no allocation and leaves no placeholder', () => {
    expect(ACCESS_JETSTREAM2_ACKNOWLEDGMENT).not.toMatch(/[[\]]/);
    expect(ACCESS_JETSTREAM2_ACKNOWLEDGMENT).not.toMatch(ALLOCATION_ID);
    expect(ACCESS_JETSTREAM2_ACKNOWLEDGMENT).toContain('through an allocation from the Advanced Cyberinfrastructure Coordination Ecosystem');
  });
  it('the Jetstream2 VM requires it, and no other system claims it', () => {
    expect(SYSTEMS['Jetstream2 OpenPBS VM'].requiredAcknowledgment).toBe('access-jetstream2');
    for (const name of SYSTEM_NAMES.filter((system) => system !== 'Jetstream2 OpenPBS VM')) expect(SYSTEMS[name].requiredAcknowledgment, name).not.toBe('access-jetstream2');
  });
});

describe('the NSF NCAR acknowledgment for Derecho', () => {
  const ncar = RESOURCE_ACKNOWLEDGMENTS['ncar-derecho'];
  it('is NCAR’s sentence for University allocations, with its DOI, and carries no citation', () => {
    expect(ncar.text).toBe(NCAR_DERECHO_ACKNOWLEDGMENT);
    expect(NCAR_DERECHO_ACKNOWLEDGMENT).toContain('(doi:10.5065/qx9a-pg09)');
    expect(ncar.note).toBe('NSF NCAR requires users to acknowledge its support. This is its sentence for University allocations, which must keep the DOI.');
    expect(ncar).not.toHaveProperty('citations');
    expect(ncar.sources).toEqual([{ title: 'Acknowledging NSF NCAR and CISL', url: 'https://ncar-hpc-docs.readthedocs.io/en/latest/getting-started/acknowledging-ncar-and-cisl/' }]);
  });
  it('NCAR Derecho requires it, and no other system claims it', () => {
    expect(SYSTEMS['NCAR Derecho'].requiredAcknowledgment).toBe('ncar-derecho');
    for (const name of SYSTEM_NAMES.filter((system) => system !== 'NCAR Derecho')) expect(SYSTEMS[name].requiredAcknowledgment, name).not.toBe('ncar-derecho');
  });
});

describe('resource acknowledgments and the systems that need them', () => {
  it('a record may name exactly the keys that have a text, and every key a system requires has one', () => {
    expect([...applicabilityRecordSchema.shape.resource_acknowledgment.unwrap().options].sort()).toEqual(Object.keys(RESOURCE_ACKNOWLEDGMENTS).sort());
    for (const name of SYSTEM_NAMES) {
      const key = SYSTEMS[name].requiredAcknowledgment;
      if (key) expect(RESOURCE_ACKNOWLEDGMENTS[key], name).toBeDefined();
    }
  });
  it('every entry says who requires it and names its sources, and none carries a citation', () => {
    for (const [key, entry] of Object.entries(RESOURCE_ACKNOWLEDGMENTS)) {
      /* NCAR requires an acknowledgment of its support rather than one fixed sentence, so its note says so. */
      expect(entry.note, key).toMatch(/requires this sentence|requires users to acknowledge/);
      expect(entry.sources.length, key).toBeGreaterThan(0);
      expect(entry, key).not.toHaveProperty('citations');
      expect(entry.note, key).not.toMatch(/citation/i);
    }
  });
  it('Purdue Anvil requires the ACCESS acknowledgment, and no other system claims it', () => {
    expect(SYSTEMS['Purdue Anvil'].requiredAcknowledgment).toBe('access-anvil');
    for (const name of SYSTEM_NAMES.filter((system) => system !== 'Purdue Anvil')) expect(SYSTEMS[name].requiredAcknowledgment, name).not.toBe('access-anvil');
  });
  it('every system a test record names says which acknowledgment it needs, so the attribution page lists them all', () => {
    expect(records.length).toBeGreaterThan(0);
    for (const record of records) {
      const name = record.environment.public_name as keyof typeof SYSTEMS;
      expect(SYSTEMS[name].requiredAcknowledgment, `${record.id} runs on ${name}: add its acknowledgment to resource-acknowledgments.ts and systems.ts first`).toBeDefined();
    }
  });
  it('every Anvil test record carries it, and a record without it, or with another key, is refused with the value to write', () => {
    const onAnvil = records.filter((record) => record.environment.public_name === 'Purdue Anvil');
    expect(onAnvil.length).toBeGreaterThan(0);
    for (const record of onAnvil) expect(record.resource_acknowledgment, record.id).toBe('access-anvil');
    const { resource_acknowledgment: _key, ...without } = onAnvil[0];
    const issues = (candidate: Record<string, any>) => {
      const result = applicabilityRecordSchema.safeParse(candidate);
      return result.success ? [] : result.error.issues.map(({ message }) => message);
    };
    expect(issues(without).join()).toContain('a run on Purdue Anvil must set resource_acknowledgment: access-anvil (ACCESS acknowledgment for Purdue Anvil)');
    expect(issues({ ...onAnvil[0], resource_acknowledgment: 'alcf' }).join()).toContain('resource_acknowledgment: alcf (Argonne Leadership Computing Facility acknowledgment) does not apply to Purdue Anvil');
    expect(issues(onAnvil[0])).toEqual([]);
  });
});

/* Provider acknowledgments go only where a run's results are reported: the test record pages, and the
   attribution page's list (project decision, 2026-12-09). The READMEs carry the fellowship acknowledgment
   and disclaimer only. */
describe('the READMEs carry the fellowship acknowledgment and no provider acknowledgment or citation', () => {
  for (const path of FUNDED_READMES) {
    it(`${path} ends its Acknowledgment section with the fellowship disclaimer`, () => {
      const text = read(path);
      const start = text.indexOf('\n## Acknowledgment\n');
      expect(start).toBeGreaterThanOrEqual(0);
      const next = text.indexOf('\n## ', start + 1);
      const section = text.slice(start, next < 0 ? undefined : next);
      expect(section).toContain(ACKNOWLEDGMENT_STATEMENT);
      expect(section.trimEnd().endsWith(ACKNOWLEDGMENT_DISCLAIMER)).toBe(true);
      for (const entry of Object.values(RESOURCE_ACKNOWLEDGMENTS)) expect(count(text, entry.text), path).toBe(0);
      expect(text).not.toMatch(/ask for (?:these|this) citations?:/);
    });
  }
});

describe('the repository', () => {
  const files = trackedTextFiles().filter(({ path }) => !path.startsWith('website/tests/') && path !== 'website/src/content/resource-acknowledgments.ts');
  it('holds no copy of the ACCESS or Anvil texts that differs from the source', () => {
    for (const { path, text } of files) {
      expect(count(text, 'Coordination Ecosystem: Services & Support'), path).toBe(count(text, ACCESS_ANVIL_ACKNOWLEDGMENT));
      expect(count(text, 'Jetstream2 at Indiana University'), path).toBe(0);
      /* The providers' papers (ACCESS, Anvil, Jetstream2, NCAR's Derecho citation) are not reproduced anywhere. */
      for (const doi of ['3569951.3597559', '3491418.3530766', '3437359.3465565', 'University Community Computing']) expect(count(text, doi), path).toBe(0);
    }
  });
  it('names no ACCESS allocation and no ACCESS cluster account in any tracked file', () => {
    for (const { path, text } of trackedTextFiles()) {
      expect(ALLOCATION_ID.test(text), path).toBe(false);
      expect(ACCESS_ACCOUNT.test(text), path).toBe(false);
    }
  });
});
