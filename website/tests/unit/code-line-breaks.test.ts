import { describe, expect, it } from 'vitest';
import { keepHyphensTogether } from '../../plugins/code-line-breaks.mjs';

/* Inline code never breaks at a hyphen: a short code that has one does not wrap at all, and a long one
   wraps only after a space, "/", "=" or ",", with each hyphenated part, and each placeholder that holds
   a space, kept whole. In a table cell a path wraps only after a "/", each part kept whole. Code blocks,
   code that already holds markup, and code with no hyphen and no path in a cell are left as they are. */
describe('inline code line breaks', () => {
  it('keeps a short hyphenated code on one line, adding the class beside its other attributes', () => {
    expect(keepHyphensTogether('<p>Run <code translate="no">--cpus-per-task=4</code>.</p>'))
      .toBe('<p>Run <code translate="no" class="code-nobr">--cpus-per-task=4</code>.</p>');
    expect(keepHyphensTogether('<h2 id="x"><code class="id">BSSW-PREQ-SLURM</code></h2>'))
      .toBe('<h2 id="x"><code class="id code-nobr">BSSW-PREQ-SLURM</code></h2>');
  });

  it('lets a long code wrap only between its parts, keeping each hyphenated part whole', () => {
    expect(keepHyphensTogether('<code>workflows/baseline-slurm-apptainer/container/acquire.sh</code>'))
      .toBe('<code>workflows/<wbr><span class="code-nobr">baseline-slurm-apptainer/</span><wbr>container/<wbr>acquire.sh</code>');
    expect(keepHyphensTogether('<code>&lt;scratch root&gt;/bssw-&lt;job id&gt;/logs/diagnostic.log</code>'))
      .toBe('<code><span class="code-nobr">&lt;scratch root&gt;/</span><wbr><span class="code-nobr">bssw-&lt;job id&gt;/</span><wbr>logs/<wbr>diagnostic.log</code>');
  });

  it('never splits a placeholder', () => {
    expect(keepHyphensTogether('<code>sacct -j &lt;job id&gt; --format=JobID,State,Elapsed,Timelimit</code>'))
      .toBe('<code>sacct <span class="code-nobr">-j</span> <span class="code-nobr">&lt;job id&gt;</span> <span class="code-nobr">--format=</span><wbr>JobID,<wbr>State,<wbr>Elapsed,<wbr>Timelimit</code>');
  });

  it('leaves code blocks, code holding markup and code without a hyphen alone', () => {
    const untouched = ['<pre class="x"><code>a-b c-d</code></pre>', '<pre><code>git clone --branch x</code></pre>', '<code><span class="vt__part">--account=</span></code>', '<code>sha256:abc</code>'];
    for (const html of untouched) expect(keepHyphensTogether(html)).toBe(html);
  });

  it('puts back the two hyphens that smart punctuation turned into a dash at the start of a flag', () => {
    expect(keepHyphensTogether('<li>directives, <code translate="no">\u2013export</code> and <code>\u2013cleanenv</code></li>'))
      .toBe('<li>directives, <code translate="no" class="code-nobr">--export</code> and <code class="code-nobr">--cleanenv</code></li>');
    expect(keepHyphensTogether('<code>2026\u20132027</code>')).toBe('<code>2026\u20132027</code>');
  });

  it('in a table cell, lets a path wrap only after a "/", keeping each part whole', () => {
    expect(keepHyphensTogether('<td><a href="x"><code>slurm/baseline.sbatch</code></a></td>'))
      .toBe('<td><a href="x"><code><span class="code-nobr">slurm/</span><wbr><span class="code-nobr">baseline.sbatch</span></code></a></td>');
    expect(keepHyphensTogether('<th scope="row"><code>PREPEND_LD_LIBRARY_PATH=/.singularity.d/libs</code></th>'))
      .toBe('<th scope="row"><code><span class="code-nobr">PREPEND_LD_LIBRARY_PATH=</span><wbr><span class="code-nobr">/.singularity.d/</span><wbr><span class="code-nobr">libs</span></code></th>');
    expect(keepHyphensTogether('<td><code>apptainer build &lt;image&gt;.sif docker://&lt;name&gt;@sha256:&lt;digest&gt;</code></td>'))
      .toBe('<td><code><span class="code-nobr">apptainer</span> <span class="code-nobr">build</span> <span class="code-nobr">&lt;image&gt;.sif</span> <span class="code-nobr">docker://</span><wbr><span class="code-nobr">&lt;name&gt;@sha256:&lt;digest&gt;</span></code></td>');
  });

  it('outside a table cell, and for code in a cell without a "/", keeps the hyphen rule only', () => {
    expect(keepHyphensTogether('<p><code>slurm/baseline.sbatch</code></p>')).toBe('<p><code>slurm/baseline.sbatch</code></p>');
    expect(keepHyphensTogether('<td><code>BSSW-PREQ-SLURM</code> and <code>result.json</code></td>'))
      .toBe('<td><code class="code-nobr">BSSW-PREQ-SLURM</code> and <code>result.json</code></td>');
  });

  it('changes no text', () => {
    const html = '<p><code>ch-run --unset-env=\'*\' --set-env --bind &lt;job folder&gt;:/work &lt;image&gt; -- &lt;command&gt;</code></p>';
    const text = (value: string) => value.replace(/<[^>]+>/g, '');
    expect(text(keepHyphensTogether(html))).toBe(text(html));
  });
});
