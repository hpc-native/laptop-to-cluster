import { describe, expect, it } from 'vitest';
import { CONCEPTS } from '../../src/content/concepts';
import { CROSSWALK } from '../../src/content/crosswalk';
import { CODE_CONTRAST } from '../../plugins/code-contrast.mjs';
import { pages, text } from './dist';

/* The home page crosswalk: one panel per idea with only the lines that carry it, in file order, a
   "···" row wherever lines are left out, and an All lines panel with every line. The tab list ships
   hidden and the script shows it, so without scripts the four idea panels stand one after another. */
const home = pages.find(({ path }) => path === '/')!.html;
const section = /<section class="crosswalk not-content"[\s\S]*?<\/details>\s*<\/section>/.exec(home)![0];
const panel = (id: string) => new RegExp(`<section class="crosswalk__panel" id="${id}"[\\s\\S]*?</div>\\s*</div>\\s*</section>`).exec(section)?.[0] ?? '';
/* A token span is only colour: the line's words are the same with the spans taken out. */
const TOKEN = /<span class="crosswalk__tok" style="[^"]*">([^<]*)<\/span>/g;
/* The rows of one pane in a panel: the gap marker as "···", a line as its number (if any) and text. */
const paneRows = (block: string, pane: string) => {
  const figure = new RegExp(`<figure class="crosswalk__pane" data-pane="${pane}">([\\s\\S]*?)</figure>`).exec(block)?.[1] ?? '';
  return [...figure.matchAll(/<span class="crosswalk__line( crosswalk__gap)?">([\s\S]*?)\n<\/span>/g)].map(([, gap, inner]) => (gap ? '···' : text(inner.replace(TOKEN, '$1'))));
};
const expected = (paneId: string, key?: string) => {
  const pane = CROSSWALK.panes.find(({ id }) => id === paneId)!;
  const kept = pane.lines.map((line, index) => ({ line, index })).filter(({ line }) => !key || line.concepts.includes(key as never));
  return kept.flatMap(({ line, index }, k) => {
    const previous = kept[k - 1];
    const skipped = previous && (line.n !== undefined ? line.n - previous.line.n! > 1 : index - previous.index > 1);
    const row = text(`${line.n ?? ''} ${line.text}`);
    return skipped ? ['···', row] : [row];
  });
};

describe('home page crosswalk', () => {
  it('ships a hidden tab list of the four ideas and All lines, each tab controlling its panel', () => {
    expect(section).toMatch(/<div class="crosswalk__tabs" role="tablist" aria-label="Ideas" hidden>/);
    const tabs = [...section.matchAll(/<button type="button" role="tab"[^>]*id="([^"]+)-tab"[^>]*aria-controls="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)];
    expect(tabs.map(([, , , label]) => text(label).replace(/^[■◆▲●]\s*/, ''))).toEqual([...CONCEPTS.map(({ label }) => label), 'All lines']);
    for (const [, id, controls] of tabs) {
      expect(controls).toBe(id);
      expect(panel(id), id).not.toBe('');
    }
  });
  for (const concept of CONCEPTS) {
    it(`gives ${concept.label} only its own lines, beside each other`, () => {
      const block = panel(`crosswalk-${concept.key}`);
      expect(block).not.toMatch(/\shidden[\s>]/);
      expect(text(/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(block)![1])).toBe(text(`${concept.was} → becomes ${concept.label}`));
      for (const pane of ['compose', 'sbatch', 'coordinator']) expect(paneRows(block, pane), `${concept.key} ${pane}`).toEqual(expected(pane, concept.key));
    });
  }
  it('keeps every line, and the panes\' labels, in All lines, hidden until chosen', () => {
    const block = panel('crosswalk-all');
    expect(block).toMatch(/^<section class="crosswalk__panel" id="crosswalk-all"[^>]*\shidden[\s>]/);
    for (const pane of ['compose', 'sbatch', 'coordinator']) expect(paneRows(block, pane), pane).toEqual(expected(pane));
    expect(text(block)).toContain('simplified · Designed, not run');
    expect(block).toContain('>Test record</a>');
  });
  it('colours every code line with the site\'s code colours, none of the swapped-out ones', () => {
    const tokens = [...section.matchAll(/<span class="crosswalk__tok" style="([^"]*)">/g)].map(([, style]) => style);
    expect(tokens.length).toBeGreaterThan(0);
    const lines = [...section.matchAll(/<span class="crosswalk__line">([\s\S]*?)\n<\/span>/g)].map(([, inner]) => inner);
    expect(lines.length).toBeGreaterThan(0);
    for (const inner of lines) expect(inner, 'a line without token spans').toMatch(/crosswalk__tok/);
    const swapped = Object.keys(CODE_CONTRAST.light).map((colour) => colour.toLowerCase());
    for (const style of tokens) {
      expect(style).toMatch(/^--shiki-light:#[0-9a-fA-F]{6};--shiki-dark:#[0-9a-fA-F]{6}$/);
      expect(swapped).not.toContain(/--shiki-light:(#[0-9a-fA-F]{6})/.exec(style)![1].toLowerCase());
    }
  });
});
