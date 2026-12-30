import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppContext, type OrgConfig } from './config';
import { APP_CSS } from './styles';
import { getLocal, setLocal } from './storage';
import { Icon, type IconName } from './icons';

export interface ToolDef {
  id: string;
  title: string;
  /** Navigation group / breadcrumb. */
  group: string;
  icon: IconName;
  summary: string;
  keywords: string;
  Component: React.LazyExoticComponent<React.ComponentType>;
}

/** The tool directory. Add a tool: create src/tools/YourTool.tsx (default export), add one entry here and one in NAV below. */
export const TOOLS: ToolDef[] = [
  { id: 'home', title: 'Home', group: 'Home', icon: 'home', summary: 'Overview, search and favourites.', keywords: 'start overview', Component: lazy(() => import('./tools/Home')) },
  { id: 'auditor', title: 'Site Auditor', group: 'Accessibility', icon: 'scan', summary: 'Audit SharePoint pages and get evidence for every result.', keywords: 'audit scan crawl site page axe broken links screenshot evidence history report', Component: lazy(() => import('./tools/Auditor')) },
  { id: 'checklist', title: 'Compliance Checklist', group: 'Accessibility', icon: 'checklist', summary: 'WCAG and AODA success criteria with manual-review tracking.', keywords: 'wcag aoda checklist criteria manual review iasr', Component: lazy(() => import('./tools/Checklist')) },
  { id: 'simulator', title: 'Accessibility Simulator', group: 'Accessibility', icon: 'eye', summary: 'Preview content with colour-vision, blur, zoom and spacing simulations.', keywords: 'simulate colour blindness protanopia deuteranopia tritanopia grayscale blur zoom text spacing viewport', Component: lazy(() => import('./tools/Simulator')) },
  { id: 'colour', title: 'Colour Laboratory', group: 'Design Studio', icon: 'palette', summary: 'Contrast checking, accessible palettes and colour replacements.', keywords: 'color colour contrast palette generator matrix replacement theme tokens css variables harmony shades tints convert oklch', Component: lazy(() => import('./tools/ColourLab')) },
  { id: 'typography', title: 'Typography Studio', group: 'Design Studio', icon: 'type', summary: 'Type scales, unit conversion, fluid sizes and readability.', keywords: 'font type scale rem px pt clamp readability flesch plain language word count case', Component: lazy(() => import('./tools/Typography')) },
  { id: 'layout', title: 'Layout & CSS Lab', group: 'Design Studio', icon: 'layout', summary: 'Aspect ratios, grid and flex, shadows, gradients and breakpoints.', keywords: 'aspect ratio object fit grid flex box shadow radius gradient media query spacing css', Component: lazy(() => import('./tools/LayoutLab')) },
  { id: 'images', title: 'Image Workshop', group: 'Design Studio', icon: 'image', summary: 'Resize, crop, compress and convert images on your computer.', keywords: 'image resize crop compress convert webp png jpeg metadata palette picker qr svg', Component: lazy(() => import('./tools/ImageWorkshop')) },
  { id: 'builder', title: 'Component Builder', group: 'Build', icon: 'blocks', summary: 'Build cards, banners, tables and FAQs as accessible HTML.', keywords: 'component builder card hero banner button alert table faq accordion stat quick links contact grid template', Component: lazy(() => import('./tools/ComponentBuilder')) },
  { id: 'markdown', title: 'Markdown Playground', group: 'Build', icon: 'code', summary: 'Preview Markdown and HTML safely with an accessibility report.', keywords: 'markdown html css playground lint preview', Component: lazy(() => import('./tools/MarkdownPlayground')) },
  { id: 'devtools', title: 'Developer Toolbox', group: 'Build', icon: 'wrench', summary: 'Converters, formatters, diff, regex and link cleaning.', keywords: 'json format validate diff regex url encode decode entity html to markdown sharepoint link cleaner aria', Component: lazy(() => import('./tools/DevToolbox')) },
  { id: 'designsystem', title: 'Design System', group: 'Resources', icon: 'layers', summary: 'Approved colours, pairs, fonts and spacing.', keywords: 'design system tokens approved brand standards', Component: lazy(() => import('./tools/DesignSystem')) },
  { id: 'help', title: 'Help Centre', group: 'Resources', icon: 'book', summary: 'Guides, publishing checklist and glossary.', keywords: 'help guide tutorial glossary faq checklist aoda wcag', Component: lazy(() => import('./tools/HelpCentre')) },
  { id: 'settings', title: 'Settings', group: 'Settings', icon: 'settings', summary: 'Configuration status and your local data.', keywords: 'settings privacy clear data config', Component: lazy(() => import('./tools/Settings')) },
];

interface NavItem {
  key: string;
  label: string;
  icon: IconName;
  tool: string;
  params?: Record<string, string>;
}
const item = (tool: string, extra: Partial<NavItem> = {}): NavItem => {
  const t = TOOLS.find((x) => x.id === tool)!;
  return { key: tool, label: t.title, icon: t.icon, tool, ...extra };
};
const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Accessibility',
    items: [
      item('auditor', { key: 'audit-new', label: 'New audit', params: { view: 'new' } }),
      item('auditor', { key: 'audit-history', label: 'Audit history', icon: 'history', params: { view: 'history' } }),
      item('checklist'),
      item('simulator'),
    ],
  },
  { group: 'Design Studio', items: [item('colour'), item('typography'), item('layout'), item('images')] },
  { group: 'Build', items: [item('builder'), item('markdown'), item('devtools')] },
  { group: 'Resources', items: [item('designsystem'), item('help')] },
];

export interface AppProps {
  config: OrgConfig;
  configError?: string;
  user?: { displayName?: string; email?: string };
  siteUrl?: string;
  initialTool?: string;
  getAuditorToken?: (resource: string) => Promise<string>;
}

function isActive(n: NavItem, tool: string, params: Record<string, string>) {
  if (n.tool !== tool) return false;
  if (n.tool === 'auditor') return (params.view === 'history') === (n.params?.view === 'history');
  return true;
}

export function App(props: AppProps) {
  const [config, setConfig] = useState(props.config);
  useEffect(() => setConfig(props.config), [props.config]);
  const [tool, setTool] = useState<string>(() => {
    const t = props.initialTool ?? getLocal('lastTool', 'home');
    return TOOLS.some((x) => x.id === t) ? t : 'home';
  });
  const [params, setParams] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>(() => getLocal('navCollapsed', []));
  const mainRef = useRef<HTMLElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const navigate = useCallback((id: string, p: Record<string, string> = {}) => {
    if (!TOOLS.some((t) => t.id === id)) return;
    setTool(id);
    setParams(p);
    setNavOpen(false);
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
  }, [tool, params.view]);

  // Mobile drawer: focus the first link when opened; Escape closes and returns focus.
  useEffect(() => {
    if (!navOpen) return;
    sidebarRef.current?.querySelector<HTMLElement>('.ap-navitem')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNavOpen(false);
        menuBtn.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navOpen]);

  const current = TOOLS.find((t) => t.id === tool) ?? TOOLS[0];
  const section = current.group === 'Home' || current.group === 'Settings' ? undefined : current.group;
  const ctx = useMemo(
    () => ({ config, setConfig, user: props.user, siteUrl: props.siteUrl, getAuditorToken: props.getAuditorToken, navigate, params, announce, section }),
    [config, props.user, props.siteUrl, props.getAuditorToken, navigate, params, announce, section],
  );
  const toggleGroup = (g: string) => {
    const next = collapsed.includes(g) ? collapsed.filter((x) => x !== g) : [...collapsed, g];
    setCollapsed(next);
    setLocal('navCollapsed', next);
  };

  const navButton = (n: NavItem) => (
    <button type="button" className="ap-navitem" aria-current={isActive(n, tool, params) ? 'page' : undefined} onClick={() => navigate(n.tool, n.params)}>
      <Icon name={n.icon} />
      <span>{n.label}</span>
    </button>
  );

  return (
    <AppContext.Provider value={ctx}>
      <style>{APP_CSS}</style>
      <div className="ap-root">
        <a className="ap-skip" href="#ap-main" onClick={(e) => (e.preventDefault(), mainRef.current?.focus())}>
          Skip to tool content
        </a>
        <div className={`ap-shell${navOpen ? ' ap-nav-open' : ''}`}>
          <div className="ap-sidebar" id="ap-sidebar" ref={sidebarRef}>
            <div className="ap-brand">
              <Logo />
              <span>AccessPoint</span>
            </div>
            <nav className="ap-nav" aria-label="AccessPoint">
              <ul>
                <li>{navButton(item('home'))}</li>
              </ul>
              {NAV.map(({ group, items }) => {
                const hasCurrent = items.some((n) => isActive(n, tool, params));
                const expanded = hasCurrent || !collapsed.includes(group);
                const gid = `ap-nav-${group.replace(/\W+/g, '-')}`;
                return (
                  <div className="ap-navgroup" key={group}>
                    <button type="button" className="ap-navgroup-btn" aria-expanded={expanded} aria-controls={gid} onClick={() => !hasCurrent && toggleGroup(group)}>
                      {group}
                      <Icon name="chevronDown" size="sm" className="ap-chev" />
                    </button>
                    {expanded && (
                      <ul id={gid}>
                        {items.map((n) => (
                          <li key={n.key}>{navButton(n)}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </nav>
            <div className="ap-sidebar-foot">{navButton(item('settings'))}</div>
          </div>
          <div className="ap-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />
          <div className="ap-mainwrap">
            <div className="ap-topbar">
              <button ref={menuBtn} type="button" className="ap-iconbtn" aria-expanded={navOpen} aria-controls="ap-sidebar" aria-label="Navigation menu" onClick={() => setNavOpen(!navOpen)}>
                <Icon name="menu" size="lg" />
              </button>
              <Logo />
              <span style={{ fontWeight: 600 }}>AccessPoint</span>
              <span className="ap-muted" style={{ marginLeft: 'auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {current.title}
              </span>
            </div>
            <main id="ap-main" className="ap-main" ref={mainRef} tabIndex={-1} aria-label={current.title}>
              {props.configError && (
                <div className="ap-notice warn">
                  <Icon name="warn" />
                  <div className="ap-notice-body">
                    <strong>Using default settings. </strong>
                    The organization configuration could not be loaded.
                    <details style={{ marginTop: 4 }}>
                      <summary>Technical details</summary>
                      <span className="ap-muted">{props.configError}</span>
                    </details>
                  </div>
                </div>
              )}
              <Suspense fallback={<p role="status" className="ap-muted">Loading {current.title}…</p>}>
                <ErrorBoundary key={current.id} name={current.title}>
                  <current.Component />
                </ErrorBoundary>
              </Suspense>
            </main>
          </div>
        </div>
        <div className="ap-sr" role="status" aria-live="polite">
          {message}
        </div>
      </div>
    </AppContext.Provider>
  );
}

function Logo() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect width="24" height="24" rx="6" fill="var(--ap-accent-current)" />
      <circle cx="12" cy="6.6" r="1.7" fill="#fff" />
      <path d="M7 10h10M12 10v4m0 0-2.6 4.4M12 14l2.6 4.4" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" fill="none" />
    </svg>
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
          <div className="ap-notice-body">
            <strong>{this.props.name} stopped working.</strong> Your other tools still work. If this keeps happening, report it to the AccessPoint maintainer with the steps you took.
            <details style={{ marginTop: 4 }}>
              <summary>Technical details</summary>
              <code>{this.state.error.message}</code>
            </details>
          </div>
        </div>
      );
    return this.props.children;
  }
}
