import { buildUrl, cleanUrl, createMarkdownRenderer } from '@accesspoint/core';
import { diffLines } from 'diff';
import TurndownService from 'turndown';
import { useMemo, useState } from 'react';
import { sanitizeHtml } from '../sanitize';
import { getLocal, setLocal } from '../storage';
import { CodeBlock, CopyButton, Notice, Select, Tabs, TextArea, TextField, ToolHeader } from '../ui';

export default function DevToolbox() {
  return (
    <>
      <ToolHeader
        title="Developer Toolbox"
        what="Everyday conversion, formatting and validation tools. Everything runs locally."
        limits="The formatters and validators are basic: they catch common mistakes but are not full parsers. HTML-to-Markdown conversion keeps what Markdown can express. Anything else stays as HTML, and nothing is dropped silently."
      />
      <Tabs
        label="Developer tools"
        tabs={[
          { id: 'mdhtml', label: 'Markdown ⇄ HTML', content: () => <MdHtml /> },
          { id: 'format', label: 'Format & validate', content: () => <Formatters /> },
          { id: 'diff', label: 'Compare', content: () => <Diff /> },
          { id: 'regex', label: 'Find, replace & regex', content: () => <Regex /> },
          { id: 'url', label: 'URLs & entities', content: () => <Urls /> },
          { id: 'aria', label: 'ARIA reference', content: () => <Aria /> },
          { id: 'snippets', label: 'Snippets', content: () => <Snippets /> },
        ]}
      />
    </>
  );
}

function MdHtml() {
  const [dir, setDir] = useState<'md2html' | 'html2md'>('md2html');
  const [input, setInput] = useState('## Heading\n\nSome **bold** text and a [descriptive link](https://example.com).\n\n- One\n- Two');
  const out = useMemo(() => {
    if (dir === 'md2html') return createMarkdownRenderer(true).render(input);
    const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' });
    td.keep(['table', 'thead', 'tbody', 'tr', 'th', 'td', 'caption', 'details', 'summary', 'sup', 'sub', 'span', 'div', 'section', 'aside', 'nav', 'figure', 'figcaption']);
    return td.turndown(sanitizeHtml(input, { allowStyleTag: false }).html);
  }, [dir, input]);
  return (
    <div className="ap-stack">
      <Select label="Direction" value={dir} onChange={setDir} options={[{ value: 'md2html', label: 'Markdown → HTML' }, { value: 'html2md', label: 'HTML → Markdown' }]} />
      <div className="ap-two">
        <TextArea label="Input" value={input} onChange={setInput} rows={12} />
        <CodeBlock label="Output" code={out} />
      </div>
      {dir === 'html2md' && <Notice>Tables, details/summary and layout elements stay as HTML because standard Markdown cannot express them. Scripts and event handlers are removed first.</Notice>}
    </div>
  );
}

function formatCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, (m) => `\n${m}\n`)
    .replace(/\s*{\s*/g, ' {\n  ')
    .replace(/;\s*(?!\n)/g, ';\n  ')
    .replace(/\s*}\s*/g, '\n}\n\n')
    .replace(/\n {2}\n}/g, '\n}')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function checkCss(css: string): string[] {
  const issues: string[] = [];
  const open = (css.match(/{/g) ?? []).length,
    close = (css.match(/}/g) ?? []).length;
  if (open !== close) issues.push(`Unbalanced braces: ${open} "{" and ${close} "}".`);
  css.split('\n').forEach((line, i) => {
    if (/:[^;{}]+$/.test(line.trim()) && !line.trim().endsWith(',') && !/{\s*$/.test(line) && /^\s*[a-z-]+\s*:/.test(line) && !line.includes('}')) {
      const next = css.split('\n')[i + 1]?.trim() ?? '';
      if (next && next !== '}') issues.push(`Line ${i + 1}: declaration may be missing a semicolon.`);
    }
    if (/!important/.test(line)) issues.push(`Line ${i + 1}: !important makes styles hard to override, including user styles for accessibility.`);
    if (/outline\s*:\s*(none|0)\b/.test(line)) issues.push(`Line ${i + 1}: removing the outline hides keyboard focus (WCAG 2.4.7) unless you add a visible replacement.`);
    if (/font-size\s*:\s*\d+(\.\d+)?px/.test(line)) issues.push(`Line ${i + 1}: font-size in px. Prefer rem so text follows the user's browser setting.`);
  });
  return issues;
}

function formatHtml(html: string): string {
  const voids = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
  let depth = 0;
  return html
    .replace(/>\s*</g, '>\n<')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      if (/^<\//.test(l)) depth = Math.max(0, depth - 1);
      const out = '  '.repeat(depth) + l;
      const m = l.match(/^<([a-z0-9-]+)/i);
      if (m && !voids.test(m[1]) && !/\/>$/.test(l) && !new RegExp(`</${m[1]}>$`, 'i').test(l)) depth++;
      return out;
    })
    .join('\n');
}

function checkHtml(html: string): string[] {
  const issues: string[] = [];
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const ids = new Map<string, number>();
  doc.querySelectorAll('[id]').forEach((el) => ids.set(el.id, (ids.get(el.id) ?? 0) + 1));
  for (const [id, n] of ids) if (n > 1) issues.push(`Duplicate id "${id}" used ${n} times.`);
  const stack: string[] = [];
  for (const m of html.matchAll(/<\/?([a-z][a-z0-9-]*)\b[^>]*?(\/?)>/gi)) {
    const tag = m[1].toLowerCase();
    if (/^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/.test(tag) || m[2]) continue;
    if (m[0].startsWith('</')) {
      if (stack[stack.length - 1] === tag) stack.pop();
      else issues.push(`Unexpected closing </${tag}>${stack.length ? ` (expected </${stack[stack.length - 1]}>)` : ''}.`);
    } else stack.push(tag);
  }
  if (stack.length) issues.push(`Unclosed element(s): ${stack.map((t) => `<${t}>`).join(', ')}.`);
  doc.querySelectorAll('img:not([alt])').forEach(() => issues.push('An <img> has no alt attribute.'));
  doc.querySelectorAll('a:not([href])').forEach(() => issues.push('An <a> has no href, so it is not keyboard-focusable.'));
  return issues;
}

function Formatters() {
  const [kind, setKind] = useState<'json' | 'css' | 'html'>('json');
  const [input, setInput] = useState('{"title":"Finance","cards":[{"name":"Banking","color":"#145B43"}]}');
  let out = '';
  let issues: string[] = [];
  if (kind === 'json') {
    try {
      out = JSON.stringify(JSON.parse(input), null, 2);
    } catch (e) {
      const msg = (e as Error).message;
      const pos = Number(msg.match(/position (\d+)/)?.[1]);
      if (Number.isFinite(pos)) {
        const before = input.slice(0, pos);
        issues = [`${msg} (line ${before.split('\n').length}, column ${pos - before.lastIndexOf('\n')}).`];
      } else issues = [msg];
    }
  } else if (kind === 'css') {
    out = formatCss(input);
    issues = checkCss(out);
  } else {
    out = formatHtml(input);
    issues = checkHtml(input);
  }
  return (
    <div className="ap-stack">
      <Select label="Language" value={kind} onChange={setKind} options={[{ value: 'json', label: 'JSON' }, { value: 'css', label: 'CSS' }, { value: 'html', label: 'HTML' }]} />
      <div className="ap-two">
        <TextArea label="Input" value={input} onChange={setInput} rows={14} />
        <div className="ap-stack">
          {issues.length ? (
            <Notice kind="warn" title={`${issues.length} issue${issues.length === 1 ? '' : 's'}:`}>
              <ul style={{ margin: 0 }}>
                {issues.map((i, k) => (
                  <li key={k}>{i}</li>
                ))}
              </ul>
            </Notice>
          ) : (
            <Notice kind="ok">No problems found by the basic checks.</Notice>
          )}
          {out && <CodeBlock label="Formatted" code={out} />}
        </div>
      </div>
    </div>
  );
}

function Diff() {
  const [a, setA] = useState('<h3>Banking</h3>\n<p>Click here for forms.</p>');
  const [b, setB] = useState('<h2>Banking</h2>\n<p>Download banking forms.</p>');
  const parts = diffLines(a, b);
  return (
    <div className="ap-stack">
      <div className="ap-two">
        <TextArea label="Original" value={a} onChange={setA} rows={8} />
        <TextArea label="Changed" value={b} onChange={setB} rows={8} />
      </div>
      <h3>Differences</h3>
      <pre className="ap-math" tabIndex={0} aria-label="Line differences">
        {parts.map((p, i) => (
          <span key={i} style={{ display: 'block', background: p.added ? '#E6F4E6' : p.removed ? '#FBE9EB' : undefined }}>
            {p.value
              .replace(/\n$/, '')
              .split('\n')
              .map((l) => `${p.added ? '+ ' : p.removed ? '- ' : '  '}${l}`)
              .join('\n')}
          </span>
        ))}
      </pre>
      <p className="ap-muted">Lines starting with + were added; lines starting with − were removed.</p>
    </div>
  );
}

function Regex() {
  const [pattern, setPattern] = useState('click here|read more');
  const [flags, setFlags] = useState('gi');
  const [replace, setReplace] = useState('');
  const [text, setText] = useState('For forms, click here. To learn about budgets, read more on the policy page.');
  let re: RegExp | null = null;
  let err = '';
  try {
    if (!/^[dgimsuy]*$/.test(flags)) throw new Error('Flags may only contain d, g, i, m, s, u, y.');
    re = new RegExp(pattern, flags);
  } catch (e) {
    err = (e as Error).message;
  }
  const matches = re && pattern ? [...text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))].slice(0, 500) : [];
  return (
    <div className="ap-stack">
      <div className="ap-row">
        <TextField label="Pattern" value={pattern} onChange={setPattern} width={300} error={err || undefined} />
        <TextField label="Flags" value={flags} onChange={setFlags} width={70} />
        <TextField label="Replace with (optional)" value={replace} onChange={setReplace} hint="Use $1 for groups" />
      </div>
      <TextArea label="Text" value={text} onChange={setText} rows={6} mono={false} />
      <p role="status">
        {matches.length} match{matches.length === 1 ? '' : 'es'}
      </p>
      <ol>
        {matches.map((m, i) => (
          <li key={i}>
            "{m[0]}" at position {m.index}
            {m.length > 1 && `, groups: ${m.slice(1).map((g) => `"${g ?? ''}"`).join(', ')}`}
          </li>
        ))}
      </ol>
      {re && replace !== '' && <CodeBlock label="Result" code={text.replace(re, replace)} />}
    </div>
  );
}

const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '\u00a0': '&nbsp;', '©': '&copy;', '–': '&ndash;', '—': '&mdash;', '’': '&rsquo;', '“': '&ldquo;', '”': '&rdquo;', é: '&eacute;', è: '&egrave;', à: '&agrave;', ç: '&ccedil;' };

function Urls() {
  const [raw, setRaw] = useState('https://nam02.safelinks.protection.outlook.com/?url=https%3A%2F%2Forg.sharepoint.com%2Fsites%2FFinance%2FSitePages%2FHome.aspx%3Futm_source%3Demail%26xsdata%3Dabc&data=05');
  const [text, setText] = useState('Café & "budget" 2025–2026 <draft>');
  const [base, setBase] = useState('https://org.sharepoint.com/sites/Finance/SitePages/Search.aspx');
  const [qs, setQs] = useState('q | budget\nsort | date');
  let cleaned: ReturnType<typeof cleanUrl> | null = null;
  let err = '';
  try {
    cleaned = cleanUrl(raw);
  } catch (e) {
    err = (e as Error).message;
  }
  let decoded = '';
  try {
    decoded = decodeURIComponent(text);
  } catch {
    decoded = '(not valid percent-encoding)';
  }
  let built = '';
  try {
    built = buildUrl(base, qs.split('\n').map((l) => l.split('|').map((x) => x.trim()) as [string, string]).filter(([k]) => k));
  } catch {
    built = '(invalid base URL)';
  }
  const encEnt = [...text].map((ch) => ENT[ch] ?? (ch.charCodeAt(0) > 127 ? `&#${ch.codePointAt(0)};` : ch)).join('');
  const decEnt = (() => {
    const t = document.createElement('textarea');
    t.innerHTML = text;
    return t.value;
  })();
  return (
    <div className="ap-stack">
      <h3>SharePoint link cleaner</h3>
      <TextField label="Link" value={raw} onChange={setRaw} width="100%" error={err || undefined} hint="Unwraps Outlook Safe Links and removes tracking parameters. SharePoint sharing tokens (e=…) are kept." />
      {cleaned && (
        <>
          <CodeBlock label="Clean link" code={cleaned.url} />
          <p className="ap-muted">
            {cleaned.unwrapped ? `Unwrapped from ${cleaned.unwrapped}. ` : ''}
            {cleaned.removed.length ? `Removed: ${cleaned.removed.join(', ')}.` : 'No tracking parameters found.'}
          </p>
        </>
      )}
      <h3>Encode and decode</h3>
      <TextField label="Text" value={text} onChange={setText} width="100%" />
      <table className="ap-data">
        <caption className="ap-sr">Encodings</caption>
        <tbody>
          {[
            ['URL-encoded', encodeURIComponent(text)],
            ['URL-decoded', decoded],
            ['HTML entities (encoded)', encEnt],
            ['HTML entities (decoded)', decEnt],
          ].map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td style={{ wordBreak: 'break-all' }}>
                <code>{v}</code>
              </td>
              <td>
                <CopyButton text={v} small />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Query string builder</h3>
      <div className="ap-two">
        <div className="ap-stack">
          <TextField label="Base URL" value={base} onChange={setBase} width="100%" />
          <TextArea label="Parameters (name | value, one per line)" value={qs} onChange={setQs} rows={4} />
        </div>
        <CodeBlock label="URL" code={built} />
      </div>
    </div>
  );
}

const ARIA: [string, string, string][] = [
  ['button', 'Clickable control that performs an action.', 'Prefer <button>. Needs keyboard support (Enter and Space) if you build it from a div.'],
  ['link', 'Navigates somewhere.', 'Prefer <a href>. Never use a link for actions, or a button for navigation.'],
  ['heading + aria-level', 'Section heading.', 'Prefer <h1>–<h6>.'],
  ['img + aria-label', 'Meaningful image or icon group.', 'Use for inline SVG icons that convey meaning. Use aria-hidden="true" for decorative ones.'],
  ['navigation', 'Group of navigation links.', 'Prefer <nav aria-label="…">. Give each nav landmark a unique label.'],
  ['region + aria-labelledby', 'Important section that should appear in the landmarks list.', 'Prefer <section aria-labelledby="heading-id">.'],
  ['alert', 'Important message that appears dynamically.', 'Announced immediately. Do not use it for static banners.'],
  ['status', 'Advisory message that appears dynamically (e.g. "Saved").', 'Announced politely. WCAG 2.1 SC 4.1.3.'],
  ['tablist / tab / tabpanel', 'Tabbed interface.', 'Needs arrow-key navigation and aria-selected / aria-controls.'],
  ['dialog + aria-modal', 'Modal window.', 'Move focus in, trap it while open, return it on close. Prefer <dialog>.'],
  ['aria-expanded', 'State: whether a controlled section is open.', 'Put it on the button that toggles. <details>/<summary> handles this for you.'],
  ['aria-current="page"', 'Marks the current item in navigation.', 'Use on the link to the current page.'],
  ['aria-describedby', 'Points to extra description (hints, errors).', 'Use for form hints and error messages.'],
  ['aria-hidden="true"', 'Hides from assistive technology.', 'Never on focusable elements. Use for decorative icons.'],
  ['aria-live', 'Announces changes in a region.', 'Use polite in most cases. The region must exist before the content changes.'],
];

function Aria() {
  const [q, setQ] = useState('');
  const rows = ARIA.filter((r) => r.join(' ').toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="ap-stack">
      <Notice>The first rule of ARIA: if a native HTML element does the job, use it instead of ARIA.</Notice>
      <TextField label="Filter" value={q} onChange={setQ} type="search" />
      <table className="ap-data">
        <caption className="ap-sr">ARIA roles, states and properties</caption>
        <thead>
          <tr>
            <th scope="col">Role / attribute</th>
            <th scope="col">Meaning</th>
            <th scope="col">Guidance</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              <th scope="row">
                <code>{r[0]}</code>
              </th>
              <td>{r[1]}</td>
              <td>{r[2]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Full reference: <a href="https://www.w3.org/WAI/ARIA/apg/">WAI-ARIA Authoring Practices Guide</a>.
      </p>
    </div>
  );
}

function Snippets() {
  const [items, setItems] = useState<{ name: string; code: string }[]>(getLocal('snippets', []));
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const save = (next: typeof items) => (setItems(next), setLocal('snippets', next));
  return (
    <div className="ap-stack">
      <p>Save snippets you reuse. They are stored only in this browser. For team-wide snippets, add them to the Help Centre links in the organization config.</p>
      <div className="ap-two">
        <div className="ap-stack">
          <TextField label="Name" value={name} onChange={setName} />
          <TextArea label="Code" value={code} onChange={setCode} rows={6} />
          <div>
            <button type="button" className="ap-btn" disabled={!name.trim() || !code.trim()} onClick={() => (save([...items.filter((i) => i.name !== name.trim()), { name: name.trim(), code }]), setName(''), setCode(''))}>
              Save snippet
            </button>
          </div>
        </div>
        <div className="ap-stack">
          {items.length === 0 && <p className="ap-muted">No snippets saved yet.</p>}
          {items.map((s) => (
            <div key={s.name}>
              <CodeBlock label={s.name} code={s.code} />
              <button type="button" className="ap-btn ap-danger ap-small" onClick={() => save(items.filter((i) => i.name !== s.name))} aria-label={`Delete snippet ${s.name}`}>
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
