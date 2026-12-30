import { useEffect, useMemo, useState } from 'react';
import { TOOLS, type ToolDef } from '../App';
import { useApi, type AuditListRow } from '../api';
import { cfgText, useApp } from '../config';
import { Icon } from '../icons';
import { getLocal, setLocal } from '../storage';
import { Section, StatusBadge } from '../ui';

const GROUP_ORDER = ['Accessibility', 'Design Studio', 'Build', 'Resources'];

export default function Home() {
  const { navigate, user, config } = useApp();
  const api = useApi();
  const [q, setQ] = useState('');
  const [favs, setFavs] = useState<string[]>(getLocal('favourites', []));
  const [audits, setAudits] = useState<AuditListRow[] | null>(null);
  const recents = getLocal<string[]>('recents', []).filter((id) => id !== 'home' && id !== 'settings' && TOOLS.some((t) => t.id === id));
  const tools = TOOLS.filter((t) => t.id !== 'home' && t.id !== 'settings');
  const org = cfgText(config.organization.name);

  useEffect(() => {
    if (!api.configured) return;
    api
      .json<AuditListRow[]>('/api/audits')
      .then((a) => setAudits(a.slice(0, 5)))
      .catch(() => setAudits(null));
  }, [api.configured, api.json]); // eslint-disable-line react-hooks/exhaustive-deps

  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return tools;
    return tools.filter((t) => terms.every((term) => `${t.title} ${t.summary} ${t.keywords} ${t.group}`.toLowerCase().includes(term)));
  }, [q, tools]);
  const toggleFav = (id: string) => {
    const next = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id];
    setFavs(next);
    setLocal('favourites', next);
  };

  const Card = ({ t }: { t: ToolDef }) => {
    const fav = favs.includes(t.id);
    return (
      <li>
        <div className="ap-toolcard">
          <span className="ap-toolicon">
            <Icon name={t.icon} />
          </span>
          <div className="ap-toolbody">
            <a
              className="ap-toollink"
              href={`#${t.id}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(t.id);
              }}
            >
              {t.title}
            </a>
            <p>{t.summary}</p>
          </div>
          <button type="button" className="ap-iconbtn" aria-pressed={fav} aria-label={`Favourite: ${t.title}`} title={fav ? 'Remove from favourites' : 'Add to favourites'} onClick={() => toggleFav(t.id)}>
            <Icon name="star" />
          </button>
        </div>
      </li>
    );
  };
  const Grid = ({ list }: { list: ToolDef[] }) => (
    <ul className="ap-grid">
      {list.map((t) => (
        <Card key={t.id} t={t} />
      ))}
    </ul>
  );
  const firstName = user?.displayName?.split(/[\s,]+/)[0];

  return (
    <div className="ap-stack" style={{ gap: 'var(--ap-space-8)', maxWidth: 'var(--ap-content)' }}>
      <header className="ap-stack" style={{ gap: 'var(--ap-space-2)' }}>
        <h2 className="ap-pagetitle" tabIndex={-1} data-tool-heading>
          {firstName ? `Welcome, ${firstName}` : 'Welcome to AccessPoint'}
        </h2>
        <p className="ap-pagedesc">
          Audit SharePoint pages for accessibility and design accessible content before you publish{org ? ` for ${org}` : ''}. The design tools run in your browser, so nothing you paste or upload leaves this page.
        </p>
        <div className="ap-field" style={{ maxWidth: 520, marginTop: 'var(--ap-space-3)' }}>
          <label htmlFor="ap-tool-search" className="ap-sr">
            Search tools
          </label>
          <input id="ap-tool-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tools, e.g. contrast, alt text, aspect ratio" aria-describedby="ap-tool-count" />
          <span id="ap-tool-count" className="ap-sr" role="status">
            {q ? `${results.length} tool${results.length === 1 ? '' : 's'} found` : ''}
          </span>
        </div>
      </header>

      {q ? (
        <Section title="Search results" description={`${results.length} tool${results.length === 1 ? '' : 's'}`}>
          {results.length ? <Grid list={results} /> : <p className="ap-secondary-text">No tools match "{q}". Try a shorter word.</p>}
        </Section>
      ) : (
        <>
          <div className="ap-hero">
            <div className="ap-entry">
              <span className="ap-toolicon">
                <Icon name="scan" />
              </span>
              <div>
                <a
                  href="#auditor"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('auditor', { view: 'new' });
                  }}
                >
                  Audit a SharePoint site
                </a>
                <p>Scan pages and get evidence, screenshots and fixes, checked against WCAG {config.compliance.wcagVersion} {config.compliance.level}.</p>
              </div>
            </div>
            <div className="ap-entry">
              <span className="ap-toolicon">
                <Icon name="palette" />
              </span>
              <div>
                <a
                  href="#colour"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('colour');
                  }}
                >
                  Open Design Studio
                </a>
                <p>Check contrast, build accessible palettes and components, and preview content safely.</p>
              </div>
            </div>
          </div>

          {favs.length > 0 && (
            <Section title="Favourites">
              <Grid list={favs.map((id) => TOOLS.find((t) => t.id === id)).filter((t): t is ToolDef => Boolean(t))} />
            </Section>
          )}
          {recents.length > 0 && (
            <Section title="Recently used">
              <Grid list={recents.slice(0, 3).map((id) => TOOLS.find((t) => t.id === id)!)} />
            </Section>
          )}

          {audits && audits.length > 0 && (
            <Section
              title="Recent audits"
              actions={
                <button type="button" className="ap-btn ap-ghost ap-small" onClick={() => navigate('auditor', { view: 'history' })}>
                  View all <Icon name="arrowRight" size="sm" />
                </button>
              }
            >
              <div className="ap-table-wrap">
                <table className="ap-data">
                  <caption className="ap-sr">Five most recent audits</caption>
                  <thead>
                    <tr>
                      <th scope="col">Site</th>
                      <th scope="col">Date</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="num">
                        Failed
                      </th>
                      <th scope="col" className="num">
                        Manual review
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {audits.map((a) => (
                      <tr key={a.id}>
                        <td className="ap-wrap-anywhere">
                          <button type="button" className="ap-linkbtn" onClick={() => navigate('auditor', { view: 'history', audit: a.id })}>
                            {a.startUrl.replace(/^https?:\/\//, '')}
                          </button>
                        </td>
                        <td>{new Date(a.createdAt).toLocaleDateString()}</td>
                        <td>
                          <StatusBadge status={a.status === 'completed' ? 'passed' : a.status === 'failed' ? 'failed' : 'not-scanned'}>{a.status[0].toUpperCase() + a.status.slice(1)}</StatusBadge>
                        </td>
                        <td className="num">{a.summary?.failed ?? '–'}</td>
                        <td className="num">{a.summary?.manualReview ?? '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          {GROUP_ORDER.map((g) => (
            <Section key={g} title={g}>
              <Grid list={tools.filter((t) => t.group === g)} />
            </Section>
          ))}
          <p className="ap-muted">
            Target standard: WCAG {config.compliance.wcagVersion} Level {config.compliance.level}
            {config.compliance.aoda ? ' (AODA)' : ''}. Automated checks support, but never replace, manual accessibility review.
          </p>
        </>
      )}
    </div>
  );
}
