import { createHighlighter, type BundledLanguage } from 'shiki';
import { contrastColour } from '../../plugins/code-contrast.mjs';
import type { CrosswalkLine, CrosswalkPane } from './crosswalk';

/* The crosswalk's code takes the site's code colours: github-light and github-dark, with the same
   contrast swaps as the Markdown code blocks (plugins/code-contrast.mjs). Each idea's tint sits
   behind the code, so a colour that passes on the pane may still fail on a tint; the swaps below
   are only for those, and only for the crosswalk. */
const CROSSWALK_CONTRAST: { light: Record<string, string>; dark: Record<string, string> } = { light: {}, dark: {} };

const LANGUAGE: Record<string, BundledLanguage> = { yml: 'yaml', sbatch: 'bash', py: 'python' };
const languageOf = (file: string) => LANGUAGE[file.split('.').pop()!] ?? 'yaml';

export interface CrosswalkToken { content: string; style: string }

/* The tokens of every line of every pane, by pane id and line. Each pane is tokenized whole, in order,
   because a line's colours depend on the lines before it (a docstring, a heredoc). */
export const highlightPanes = async (panes: CrosswalkPane[]): Promise<Map<string, Map<CrosswalkLine, CrosswalkToken[]>>> => {
  const highlighter = await createHighlighter({ themes: ['github-light', 'github-dark'], langs: ['yaml', 'bash', 'python'] });
  const result = new Map<string, Map<CrosswalkLine, CrosswalkToken[]>>();
  for (const pane of panes) {
    const { tokens } = highlighter.codeToTokens(pane.lines.map(({ text }) => text).join('\n'), {
      lang: languageOf(pane.file),
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false,
    });
    const lines = new Map<CrosswalkLine, CrosswalkToken[]>();
    pane.lines.forEach((line, index) => {
      lines.set(line, (tokens[index] ?? []).map((token) => {
        const light = contrastColour('light', token.htmlStyle?.['--shiki-light'] ?? '#24292E', CROSSWALK_CONTRAST.light);
        const dark = contrastColour('dark', token.htmlStyle?.['--shiki-dark'] ?? '#E1E4E8', CROSSWALK_CONTRAST.dark);
        return { content: token.content, style: `--shiki-light:${light};--shiki-dark:${dark}` };
      }));
    });
    result.set(pane.id, lines);
  }
  highlighter.dispose();
  return result;
};
