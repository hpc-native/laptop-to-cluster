import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { revisionLabel } from '../../src/content/evidence';
import { SYSTEMS, type SystemName } from '../../src/content/systems';
import { CURRENT_DERECHO_RECORD_ID, CURRENT_PBS_RECORD_ID, CURRENT_RECORD_ID } from '../../src/content/current-record';
import { pages, text } from './dist';

/* Check 2, evidence: every Tested badge and record summary says exactly what its test record says,
   and badges appear only on Module 2 and the milestone pages, one for each test record the page rests
   on (the home page carries none: Parm, Dec 4, 2026). The expected strings are built here from the YAML and the systems table, independently of
   the component. */
const BADGE_PAGES = ['/guide/baseline-single-node-pattern/', '/milestones/1/', '/milestones/2/'];
/* The records each page's badges come from, in page order: Slurm on Anvil, then PBS on Polaris and on Derecho. */
const BADGE_RECORDS: Record<string, string[]> = {
  '/guide/baseline-single-node-pattern/': [CURRENT_RECORD_ID, CURRENT_PBS_RECORD_ID, CURRENT_DERECHO_RECORD_ID],
  '/milestones/1/': ['m1-baseline-anvil'],
  '/milestones/2/': ['m2-baseline-anvil-2026-10', 'm2-baseline-polaris-2026-12', 'm2-baseline-derecho-2026-12'],
};
const directory = fileURLToPath(new URL('../../src/content/applicability', import.meta.url));
const records = new Map(readdirSync(directory).filter((name) => name.endsWith('.yml')).map((name) => {
  const record = parse(readFileSync(`${directory}/${name}`, 'utf8'));
  return [record.id, record];
}));
const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
/* How public text names a record's system: systems.ts says, so a self-managed system is never named as a center's. */
const where = (record: { environment: { public_name: SystemName } }) => SYSTEMS[record.environment.public_name].where;
const named = (name: string, version: string) => (version.toLowerCase().startsWith(name.toLowerCase()) ? version : `${name} ${version}`);
const items = (block: string, label: string) => [...(new RegExp(`<dt>${label}</dt><dd><ul>([\\s\\S]*?)</ul></dd>`).exec(block)?.[1] ?? '').matchAll(/<li>([\s\S]*?)<\/li>/g)].map((match) => text(match[1]));

const badges = pages.flatMap(({ path, html }) => [...html.matchAll(/<section class="applicability-projection[^"]*"[^>]*data-source-id="([^"]+)"[\s\S]*?<\/section>/g)].map((match) => ({ path, id: match[1], block: match[0] })));
const summaries = pages.flatMap(({ path, html }) => [...html.matchAll(/<section class="record-summary" data-source-id="([^"]+)"[\s\S]*?<\/section>/g)].map((match) => ({ path, id: match[1], block: match[0] })));

describe('Tested badges', () => {
  it('appear on Module 2 and both milestone pages, and not on the home page', () => {
    expect([...new Set(badges.map(({ path }) => path))].sort()).toEqual([...BADGE_PAGES].sort());
    for (const path of BADGE_PAGES) expect(badges.filter((badge) => badge.path === path).map(({ id }) => id), path).toEqual(BADGE_RECORDS[path]);
  });

  it('are the only evidence badges on the site: no other element uses the badge style', () => {
    const styled = pages.map(({ path, html }) => ({ path, count: html.match(/class="[^"]*\bevidence-badge(?![\w-])/g)?.length ?? 0 })).filter(({ count }) => count > 0);
    expect(styled.map(({ path }) => path).sort()).toEqual([...BADGE_PAGES].sort());
    for (const { path, count } of styled) expect(count, path).toBe(badges.filter((badge) => badge.path === path).length);
  });

  for (const { path, id, block } of badges) {
    it(`on ${path} match record ${id}`, () => {
      const record = records.get(id);
      expect(record, `no record ${id}`).toBeDefined();
      expect(record.status).toBe('validated');
      expect(text(/<p class="evidence-badge">([\s\S]*?)<\/p>/.exec(block)![1])).toBe('Tested');
      expect(text(/<p class="evidence-link">([\s\S]*?)<\/p>/.exec(block)![1])).toBe(`${where(record)} · ${month(record.validation_date)} · Test record`);
      expect(block).toContain(`href="/applicability/${id}/"`);
      const plain = record.plain_language;
      expect(items(block, 'Tested')).toEqual(plain ? [plain.tested.text] : record.result.checks);
      expect(items(block, 'You need')).toEqual(plain ? plain.you_need.map(({ text: value }: { text: string }) => value) : record.assumptions);
      expect(items(block, 'Depends on your center')).toEqual(plain ? plain.depends_on_center.map(({ text: value }: { text: string }) => value) : record.portability_boundaries);
    });
  }

  it('are the only tested claim on the home page: the hero makes none and offers its two routes', () => {
    const home = pages.find(({ path }) => path === '/')!.html;
    const hero = /<div class="hero">([\s\S]*?)<\/div>\s*<div class="hero-html/.exec(home)?.[1] ?? '';
    expect(hero, 'the hero markup').toContain('data-page-title');
    expect([...hero.matchAll(/class="sl-link-button\b/g)]).toHaveLength(2);
    expect([...hero.matchAll(/<a class="sl-link-button\b[^"]*" href="([^"]+)"/g)].map(([, href]) => href)).toEqual(['/guide/tour/', '/start/']);
    expect(text(hero)).not.toMatch(/real cluster|been run on|has been tested/i);
  });

  it('summarise the three current records on the evaluation guide, Slurm first', () => {
    expect(summaries.map(({ path }) => path)).toEqual(['/adoption/evaluate/', '/adoption/evaluate/', '/adoption/evaluate/']);
    expect(summaries.map(({ id }) => id)).toEqual([CURRENT_RECORD_ID, CURRENT_PBS_RECORD_ID, CURRENT_DERECHO_RECORD_ID]);
  });

  for (const { id, block } of summaries) it(`summarise record ${id} on the evaluation guide`, () => {
    const record = records.get(id);
    expect(text(/<p class="record-summary__tested">([\s\S]*?)<\/p>/.exec(block)![1])).toBe(`Tested on ${where(record)} · ${month(record.validation_date)}`);
    const scope = [...block.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((match) => text(match[1]));
    expect(scope).toEqual([
      `Scheduler: ${named(record.scheduler.family, record.scheduler.version)}`,
      ...(record.environment.operator === 'self-managed' ? ['Run on a self-managed system, not by a computing center'] : []),
      `Runtime: ${named(record.runtime.name, record.runtime.version)}`,
      `Workflow revision: ${revisionLabel(record.workflow_revision)}`,
      record.plain_language ? record.plain_language.tested.text : record.result.checks[0],
      ...record.limitations,
    ]);
  });
});
