import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppContext, type OrgConfig } from './config';
import { APP_CSS } from './styles';
import { getLocal, setLocal } from './storage';

export interface ToolDef {
  id: string;
  title: string;
  group: string;
  summary: string;
  keywords: string;
  Component: React.LazyExoticComponent<React.ComponentType>;
}

/** The tool directory. Add a tool: create src/tools/YourTool.tsx (default export) and add one entry here. */
export const TOOLS: ToolDef[] = [
  { id: 'home', title: 'Home', group: 'Start', summary: 'Overview, search and favourites.', keywords: 'start overview', Component: lazy(() => import('./tools/Home')) },
  { id: 'auditor', title: 'Site Auditor', group: 'Accessibility Auditor', summary: 'Scan SharePoint pages with evidence (needs the auditing backend).', keywords: 'audit scan crawl site page axe broken links screenshot evidence', Component: lazy(() => import('./tools/Auditor')) },
  { id: 'checklist', title: 'WCAG / AODA Checklist', group: 'Accessibility Auditor', summary: 'Success criteria for your target, with manual-review tracking.', keywords: 'wcag aoda checklist criteria manual review iasr', Component: lazy(() => import('./tools/Checklist')) },
  { id: 'colour', title: 'Colour Laboratory', group: 'Design Studio', summary: 'Contrast checker with full maths, palette generator, matrix, replacements, themes.', keywords: 'color colour contrast palette generator matrix replacement theme tokens css variables harmony shades tints convert oklch', Component: lazy(() => import('./tools/ColourLab')) },
  { id: 'typography', title: 'Typography Studio', group: 'Design Studio', summary: 'Type scales, unit conversion, fluid clamp(), readability and plain language.', keywords: 'font type scale rem px pt clamp readability flesch plain language word count case', Component: lazy(() => import('./tools/Typography')) },
  { id: 'layout', title: 'Layout & CSS Lab', group: 'Design Studio', summary: 'Aspect ratios, object-fit, grid/flex, shadows, radius, gradients, breakpoints.', keywords: 'aspect ratio object fit grid flex box shadow radius gradient media query spacing css', Component: lazy(() => import('./tools/LayoutLab')) },
  { id: 'images', title: 'Image Workshop', group: 'Asset Workshop', summary: 'Resize, crop, compress, convert, pick colours, extract palettes, QR codes. All local.', keywords: 'image resize crop compress convert webp png jpeg metadata palette picker qr svg', Component: lazy(() => import('./tools/ImageWorkshop')) },
  { id: 'icons', title: 'Icon Library', group: 'Asset Workshop', summary: 'Bundled icons with colour, size, background and contrast checks.', keywords: 'icon svg png lucide', Component: lazy(() => import('./tools/IconLibrary')) },
  { id: 'builder', title: 'Component Builder', group: 'Build', summary: 'Design cards, banners, buttons, tables, FAQs and more; copy accessible HTML.', keywords: 'component builder card hero banner button alert table faq accordion stat quick links contact grid', Component: lazy(() => import('./tools/ComponentBuilder')) },
  { id: 'markdown', title: 'Markdown Playground', group: 'Build', summary: 'Write Markdown/HTML/CSS, preview safely and get an accessibility report.', keywords: 'markdown html css playground lint preview', Component: lazy(() => import('./tools/MarkdownPlayground')) },
  { id: 'devtools', title: 'Developer Toolbox', group: 'Build', summary: 'Converters, formatters, validators, diff, regex, URLs, entities, ARIA reference.', keywords: 'json format validate diff regex url encode decode entity html to markdown sharepoint link cleaner aria', Component: lazy(() => import('./tools/DevToolbox')) },
  { id: 'simulator', title: 'Accessibility Simulator', group: 'Accessibility Lab', summary: 'Preview content with colour-vision, blur, zoom, spacing and viewport simulations.', keywords: 'simulate colour blindness protanopia deuteranopia tritanopia grayscale blur zoom text spacing viewport', Component: lazy(() => import('./tools/Simulator')) },
  { id: 'designsystem', title: 'Design System', group: 'Standards', summary: 'Approved colours, pairs, fonts and spacing from your organization config.', keywords: 'design system tokens approved brand standards', Component: lazy(() => import('./tools/DesignSystem')) },
  { id: 'help', title: 'Help Centre', group: 'Standards', summary: 'Guides, publishing checklist, glossary and links.', keywords: 'help guide tutorial glossary faq checklist aoda wcag', Component: lazy(() => import('./tools/HelpCentre')) },
  { id: 'settings', title: 'Settings & Privacy', group: 'Standards', summary: 'Configuration status and clearing local data.', keywords: 'settings privacy clear data config', Component: lazy(() => import('./tools/Settings')) },
];

export interface AppProps {
  config: OrgConfig;
  configError?: string;
  user?: { displayName?: string; email?: string };
  siteUrl?: string;
  initialTool?: string;
  getAuditorToken?: (resource: string) => Promise<string>;
}

export function App(props: AppProps) {
  const [config, setConfig] = useState(props.config);
  useEffect(() => setConfig(props.config), [props.config]);
  const [tool, setTool] = useState<string>(props.initialTool ?? getLocal('lastTool', 'home'));
  const [params, setParams] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  const navigate = useCallback((id: string, p: Record<string, string> = {}) => {
    if (!TOOLS.some((t) => t.id === id)) return;
    setTool(id);
    setParams(p);
    setLocal('lastTool', id);
    const recents = getLocal<string[]>('recents', []).filter((x) => x !== id);
    setLocal('recents', [id, ...recents].slice(0, 6));
  }, []);

  const announce = useCallback((m: string) => {
    setMessage('');
    setTimeout(() => setMessage(m), 30);
  }, []);

  // Move focus to the new tool's heading after navigation (not on first load).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const t = setTimeout(() => mainRef.current?.querySelector<HTMLElement>('[data-tool-heading]')?.focus(), 60);
    return () => clearTimeout(t);
  }, [tool]);

  const current = TOOLS.find((t) => t.id === tool) ?? TOOLS[0];
  const groups = useMemo(() => [...new Set(TOOLS.map((t) => t.group))], []);
  const ctx = useMemo(
    () => ({ config, setConfig, user: props.user, siteUrl: props.siteUrl, getAuditorToken: props.getAuditorToken, navigate, params, announce }),
    [config, props.user, props.siteUrl, props.getAuditorToken, navigate, params, announce],
  );

  return (
    <AppContext.Provider value={ctx}>
      <style>{APP_CSS}</style>
      <div className="ap-root">
        <a className="ap-skip" href="#ap-main" onClick={(e) => (e.preventDefault(), mainRef.current?.focus())}>
          Skip to AccessPoint tool content
        </a>
        <div className="ap-shell">
          <nav className="ap-nav" aria-label="AccessPoint tools">
            <div className="ap-brand">
              <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <circle cx="12" cy="12" r="11" fill="#0F6CBD" />
                <circle cx="12" cy="6.5" r="1.8" fill="#fff" />
                <path d="M6.5 9.5h11M12 9.5v4.5m0 0-3 5m3-5 3 5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
              </svg>
              AccessPoint
            </div>
            {groups.map((g) => (
              <div key={g}>
                <h2>{g}</h2>
                <ul>
                  {TOOLS.filter((t) => t.group === g).map((t) => (
                    <li key={t.id}>
                      <button type="button" aria-current={t.id === current.id ? 'page' : undefined} onClick={() => navigate(t.id)}>
                        {t.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <main id="ap-main" className="ap-main" ref={mainRef} tabIndex={-1} aria-label={current.title}>
            {props.configError && (
              <div className="ap-notice warn">
                <strong>Configuration: </strong>
                {props.configError}
              </div>
            )}
            <Suspense fallback={<p role="status">Loading {current.title}…</p>}>
              <ErrorBoundary key={current.id} name={current.title}>
                <current.Component />
              </ErrorBoundary>
            </Suspense>
          </main>
        </div>
        <div className="ap-sr" role="status" aria-live="polite">
          {message}
        </div>
      </div>
    </AppContext.Provider>
  );
}

class ErrorBoundary extends React.Component<{ name: string; children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error)
      return (
        <div className="ap-notice error" role="alert">
          <strong>{this.props.name} hit an error.</strong> {this.state.error.message}. Your other tools still work. If this keeps happening, report it to the AccessPoint maintainer with the steps you took.
        </div>
      );
    return this.props.children;
  }
}
