import katex from 'katex';
import { Fragment, memo, type ReactNode } from 'react';

const cache = new Map<string, string>();

function renderTex(tex: string, display: boolean): string {
  const key = `${display ? 'D' : 'I'}${tex}`;
  let html = cache.get(key);
  if (html === undefined) {
    html = katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      output: 'htmlAndMathml',
    });
    cache.set(key, html);
  }
  return html;
}

export const Tex = memo(function Tex({ tex, display = false, className }: { tex: string; display?: boolean; className?: string }) {
  const Tag = display ? 'div' : 'span';
  return <Tag className={className ?? (display ? 'tex-display' : 'tex-inline')} dangerouslySetInnerHTML={{ __html: renderTex(tex, display) }} />;
});

/** Inline markup: **bold**, *italic*, `code`. Applied to non-math text segments. */
function inline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${keyPrefix}-${i++}`;
    if (tok.startsWith('**')) out.push(<strong key={k}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={k}>{tok.slice(1, -1)}</code>);
    else out.push(<em key={k}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Splits a paragraph into text / inline-math / display-math segments. */
function segments(par: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(par))) {
    if (m.index > last) out.push(...inline(par.slice(last, m.index), `${keyPrefix}t${i}`));
    if (m[1] !== undefined) out.push(<Tex key={`${keyPrefix}d${i}`} tex={m[1].trim()} display />);
    else out.push(<Tex key={`${keyPrefix}i${i}`} tex={m[2]} />);
    last = m.index + m[0].length;
    i++;
  }
  if (last < par.length) out.push(...inline(par.slice(last), `${keyPrefix}t${i}`));
  return out;
}

/**
 * Renders archive prose. Paragraphs are separated by blank lines; a paragraph
 * that is only display math renders as a block, lines beginning with "- "
 * become a list.
 */
export function Prose({ text, className }: { text: string; className?: string }) {
  const paragraphs = text.trim().split(/\n\s*\n/);
  return (
    <div className={className ?? 'prose'}>
      {paragraphs.map((p, idx) => {
        const trimmed = p.trim();
        if (/^- /.test(trimmed)) {
          const items = trimmed.split(/\n(?=- )/).map((s) => s.replace(/^- /, ''));
          return (
            <ul key={idx}>
              {items.map((it, j) => (
                <li key={j}>{segments(it, `${idx}-${j}`)}</li>
              ))}
            </ul>
          );
        }
        if (/^\$\$[\s\S]+\$\$$/.test(trimmed)) {
          return <Fragment key={idx}>{segments(trimmed, String(idx))}</Fragment>;
        }
        return <p key={idx}>{segments(trimmed, String(idx))}</p>;
      })}
    </div>
  );
}

/** Single-line prose without paragraph wrapping. */
export function InlineProse({ text }: { text: string }) {
  return <>{segments(text, 'il')}</>;
}

/** Titles and abstracts from outside feeds: renders `$…$` maths, leaves all other text untouched. */
export function MathText({ text }: { text: string }) {
  const parts = text.split(/\$([^$\n]{1,120}?)\$/g);
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return p;
        try {
          return <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(p, { throwOnError: true, strict: 'ignore', trust: false }) }} />;
        } catch {
          return `$${p}$`;
        }
      })}
    </>
  );
}
