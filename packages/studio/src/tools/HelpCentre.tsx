import { useState } from 'react';
import { useApp } from '../config';
import { ToolHeader } from '../ui';

interface Article {
  id: string;
  title: string;
  tags: string;
  tool?: string;
  body: React.ReactNode;
}

const W = (sc: string, slug: string) => <a href={`https://www.w3.org/WAI/WCAG22/Understanding/${slug}`}>WCAG {sc}</a>;

const ARTICLES: Article[] = [
  {
    id: 'start',
    title: 'Getting started with AccessPoint',
    tags: 'start overview how',
    body: (
      <>
        <p>AccessPoint has two halves:</p>
        <ul>
          <li>
            <strong>Prevent</strong>: design tools (Colour Lab, Component Builder, Markdown Playground…) that check your work before you publish. They run in your browser and never upload your content.
          </li>
          <li>
            <strong>Audit</strong>: the Site Auditor scans published pages and gives evidence for each result. It needs the auditing service, which your administrator sets up.
          </li>
        </ul>
        <p>Typical workflow: draft in the Markdown Playground → fix issues → publish → run the Site Auditor on the page → complete the manual checks in the Checklist.</p>
      </>
    ),
  },
  {
    id: 'aoda',
    title: 'AODA, IASR and WCAG: what applies?',
    tags: 'aoda iasr law legal ontario wcag 2.0',
    body: (
      <>
        <p>
          The Integrated Accessibility Standards Regulation (O. Reg. 191/11) under the AODA requires websites and web content to meet <strong>WCAG 2.0 Level AA</strong>, except SC 1.2.4 (live captions) and 1.2.5 (pre-recorded audio
          description). It also has rules about which content and organizations are in scope, including how it applies to intranets. Ask your accessibility lead how it applies to your site.
        </p>
        <p>WCAG 2.1 and 2.2 add criteria (reflow, non-text contrast, target size and more). They are good practice even where the law only requires 2.0.</p>
        <p>
          AccessPoint keeps four categories separate: <strong>AODA requirements</strong>, <strong>WCAG criteria</strong>, <strong>organizational design standards</strong> and <strong>general website quality</strong>. A misaligned icon is a design issue; text that clips at 200% zoom is
          a WCAG failure.
        </p>
        <p>
          Sources: <a href="https://www.ontario.ca/laws/regulation/110191">O. Reg. 191/11</a>, <a href="https://www.ontario.ca/page/how-make-websites-accessible">How to make websites accessible (Ontario)</a>, <a href="https://www.w3.org/TR/WCAG20/">WCAG 2.0</a>.
        </p>
      </>
    ),
  },
  {
    id: 'contrast',
    title: 'Colour contrast',
    tags: 'colour color contrast ratio 4.5 3 large text',
    tool: 'colour',
    body: (
      <>
        <p>
          {W('1.4.3', 'contrast-minimum')} requires text contrast of at least <strong>4.5:1</strong>, or <strong>3:1</strong> for large text (18pt / 24px, or 14pt / 18.67px bold). Logos and purely decorative text are exempt.
        </p>
        <p>WCAG 2.1 adds {W('1.4.11', 'non-text-contrast')}: icons, input borders and focus indicators need 3:1.</p>
        <p>Text over photos or gradients cannot be checked automatically. Add a solid overlay or a text background.</p>
        <p>Do not round: 4.49:1 fails. AccessPoint truncates displayed ratios so a failure never looks like a pass.</p>
      </>
    ),
  },
  {
    id: 'alt',
    title: 'Alternative text for images',
    tags: 'alt text image picture decorative 1.1.1',
    tool: 'markdown',
    body: (
      <>
        <p>{W('1.1.1', 'non-text-content')}: every meaningful image needs a text alternative that serves the same purpose.</p>
        <ul>
          <li>Describe the purpose, not the file: "Org chart of the Finance branch", not "image1.png" or "picture".</li>
          <li>Don't start with "Image of". Screen readers already say "image".</li>
          <li>Decorative images: leave the alt text empty. In SharePoint's Image web part, turn on "Decorative".</li>
          <li>Images of text: put the text in the page instead ({W('1.4.5', 'images-of-text')}).</li>
          <li>Charts: give a short alt and the data or key findings in the text or a table.</li>
        </ul>
        <p>
          <strong>In SharePoint:</strong> edit the page → select the image → Edit web part (pencil) → Alternative text.
        </p>
      </>
    ),
  },
  {
    id: 'headings',
    title: 'Headings',
    tags: 'heading h1 h2 structure outline 1.3.1 2.4.6',
    body: (
      <>
        <p>Screen reader users jump between headings to scan a page. Use real headings, not bold text, and keep levels in order.</p>
        <ul>
          <li>On SharePoint pages, the page title is the H1. Start your content at H2 (Heading 1 in the text web part toolbar is H2).</li>
          <li>Don't skip levels (H2 → H4) just to get a smaller font.</li>
          <li>Make headings describe the section ({W('2.4.6', 'headings-and-labels')}).</li>
        </ul>
        <p>In Markdown: <code>## Section</code>, <code>### Subsection</code>.</p>
      </>
    ),
  },
  {
    id: 'links',
    title: 'Writing link text',
    tags: 'link click here read more 2.4.4',
    body: (
      <>
        <p>{W('2.4.4', 'link-purpose-in-context')}: the purpose of each link must be clear from its text, or from the text plus its sentence.</p>
        <ul>
          <li>Avoid "click here", "read more" and "learn more" on their own.</li>
          <li>Say where the link goes: "Download the 2025 budget summary (PDF, 2 MB)".</li>
          <li>Links with the same text should go to the same place.</li>
          <li>If a link opens a new tab, say so in the link text.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'tables',
    title: 'Accessible tables',
    tags: 'table header caption scope 1.3.1',
    tool: 'builder',
    body: (
      <>
        <p>Use tables for data, not layout. Give every column a header, add a caption, and avoid merged cells.</p>
        <p>
          Use <code>&lt;th scope="col"&gt;</code> for column headers and <code>&lt;th scope="row"&gt;</code> for row headers. The Component Builder's "Accessible table" generates this for you.
        </p>
      </>
    ),
  },
  {
    id: 'keyboard',
    title: 'Keyboard accessibility',
    tags: 'keyboard focus tab trap 2.1.1 2.4.7',
    tool: 'simulator',
    body: (
      <>
        <p>Everything must work with a keyboard alone ({W('2.1.1', 'keyboard')}) and focus must be visible ({W('2.4.7', 'focus-visible')}).</p>
        <ul>
          <li>
            Use real <code>&lt;button&gt;</code> and <code>&lt;a href&gt;</code>. A <code>&lt;div onclick&gt;</code> cannot be reached by keyboard.
          </li>
          <li>
            Never remove focus outlines (<code>outline: none</code>) without a visible replacement.
          </li>
          <li>
            For accordions, use <code>&lt;details&gt;&lt;summary&gt;</code>.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'markdown',
    title: 'Markdown in SharePoint: tips',
    tags: 'markdown sharepoint web part html css renderer',
    tool: 'markdown',
    body: (
      <>
        <ul>
          <li>Different Markdown web parts support different features. Some strip &lt;style&gt; blocks, scripts or certain HTML. AccessPoint's "renderer" settings record what yours supports.</li>
          <li>
            Use <code>min-height</code>, never a fixed <code>height</code> with <code>overflow: hidden</code>: enlarged text gets cut off.
          </li>
          <li>
            Use rem for font sizes, and <code>max-width</code> instead of fixed widths.
          </li>
          <li>Images: give alt text in the Markdown: <code>![Description](url)</code>.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'checklist',
    title: 'Pre-publication checklist',
    tags: 'publish checklist before qa',
    body: (
      <ol>
        <li>Page has a clear title; content starts at H2 and heading levels are in order.</li>
        <li>Every meaningful image has accurate alt text; decorative images are marked decorative.</li>
        <li>Link text makes sense out of context; no bare "click here".</li>
        <li>Text contrast is at least 4.5:1 (3:1 for large text). Checked in the Colour Lab.</li>
        <li>Information is not conveyed by colour alone.</li>
        <li>Tables have headers and a caption.</li>
        <li>Content works at 200% zoom with nothing cut off.</li>
        <li>Everything works with the keyboard and focus is visible.</li>
        <li>Videos have captions; audio has a transcript.</li>
        <li>Documents (PDF, Word, PowerPoint) were checked with the Office Accessibility Checker or a PDF tool.</li>
        <li>Language is plain and sentences are short.</li>
        <li>After publishing: run the Site Auditor on the page.</li>
      </ol>
    ),
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    tags: 'problem error help not working',
    body: (
      <dl>
        <dt>"Configuration: Could not load…"</dt>
        <dd>The web part's configuration-file URL is wrong, or you don't have access to that library. Defaults are used until it is fixed. Tell your AccessPoint admin.</dd>
        <dt>Site Auditor says "not configured"</dt>
        <dd>The auditing service hasn't been set up yet, or its URL isn't in the configuration. The design tools still work.</dd>
        <dt>Images don't show in the preview</dt>
        <dd>For safety, previews only load images from approved hosts (configuration: preview.allowedImageHosts).</dd>
        <dt>Copy button doesn't work</dt>
        <dd>Some browsers block clipboard access in embedded pages. Select the code and press Ctrl+C.</dd>
      </dl>
    ),
  },
  {
    id: 'glossary',
    title: 'Glossary',
    tags: 'glossary terms definitions',
    body: (
      <dl>
        <dt>Accessible name</dt>
        <dd>What a screen reader announces for an element (e.g. link text, alt text, aria-label).</dd>
        <dt>Contrast ratio</dt>
        <dd>The difference in brightness between two colours, from 1:1 (same) to 21:1 (black on white).</dd>
        <dt>ΔE (delta E)</dt>
        <dd>How different two colours look. Under 2 is hard to see; over 10 is clearly different.</dd>
        <dt>Landmark</dt>
        <dd>A page region (navigation, main, footer) that screen reader users can jump to.</dd>
        <dt>Reflow</dt>
        <dd>Content fits a 320px-wide screen without horizontal scrolling (WCAG 2.1 SC 1.4.10).</dd>
        <dt>Sanitise</dt>
        <dd>Removing anything unsafe (scripts, event handlers) from pasted HTML before showing it.</dd>
        <dt>Success criterion (SC)</dt>
        <dd>A single testable WCAG requirement, e.g. SC 1.4.3 Contrast (Minimum).</dd>
      </dl>
    ),
  },
];

export default function HelpCentre() {
  const { config, navigate } = useApp();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = ARTICLES.filter((a) => terms.every((t) => `${a.title} ${a.tags}`.toLowerCase().includes(t)));
  const links = config.help.links.filter((l) => terms.every((t) => l.title.toLowerCase().includes(t)));
  return (
    <>
      <ToolHeader title="Help Centre" what="Short guides on accessibility and SharePoint publishing, plus links your team has added." />
      <div className="ap-field" style={{ maxWidth: 420, marginBottom: 16 }}>
        <label htmlFor="help-q">Search help</label>
        <input id="help-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-describedby="help-count" />
        <span id="help-count" className="ap-muted" role="status">
          {list.length + links.length} result{list.length + links.length === 1 ? '' : 's'}
        </span>
      </div>
      {list.map((a) => (
        <details key={a.id} className="ap-finding" open={open === a.id || (terms.length > 0 && list.length === 1)} onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && setOpen(a.id)}>
          <summary>
            <h3 style={{ display: 'inline', fontSize: '1.0625rem' }}>{a.title}</h3>
          </summary>
          <div style={{ marginTop: 8 }}>
            {a.body}
            {a.tool && (
              <button type="button" className="ap-btn ap-secondary ap-small" onClick={() => navigate(a.tool!)}>
                Open the related tool
              </button>
            )}
          </div>
        </details>
      ))}
      {links.length > 0 && (
        <section aria-labelledby="help-links">
          <h3 id="help-links">Team resources</h3>
          <ul>
            {links.map((l) => (
              <li key={l.url}>
                <a href={l.url}>{l.title}</a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {config.organization.accessibilityContact && <p>Questions? Contact {config.organization.accessibilityContact}.</p>}
    </>
  );
}
