/* github-light and github-dark are kept, except for the few colours that fall under 4.5:1 on the
   code surface (--surface in both themes). Those are swapped for a darker or lighter neighbour.
   The Markdown code blocks (through the codeContrast transformer) and the home page crosswalk
   (through contrastColour) both use this one table. */
export const CODE_CONTRAST = {
  light: { '#6A737D': '#57606A', '#22863A': '#116329', '#D73A49': '#B31D28', '#E36209': '#953800' },
  dark: { '#6A737D': '#8B949E' },
};

/* The swapped colour for a token colour in one theme, or the colour itself. */
export const contrastColour = (theme, colour, extra = {}) => {
  const key = colour.toUpperCase();
  return extra[key] ?? CODE_CONTRAST[theme][key] ?? colour;
};

export const codeContrast = {
  name: 'l2c-code-contrast',
  span(node) {
    const style = node.properties?.style;
    if (typeof style !== 'string') return;
    node.properties.style = style.replace(/--shiki-(light|dark):(#[0-9a-fA-F]{6})\b/g, (match, theme, colour) => {
      const swap = CODE_CONTRAST[theme][colour.toUpperCase()];
      return swap ? `--shiki-${theme}:${swap}` : match;
    });
  },
};
