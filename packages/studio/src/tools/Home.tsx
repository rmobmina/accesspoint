import { useMemo, useState } from 'react';
import { TOOLS } from '../App';
import { useApp } from '../config';
import { getLocal, setLocal } from '../storage';

export default function Home() {
  const { navigate, user, config } = useApp();
  const [q, setQ] = useState('');
  const [favs, setFavs] = useState<string[]>(getLocal('favourites', []));
  const recents = getLocal<string[]>('recents', []).filter((id) => id !== 'home');
  const tools = TOOLS.filter((t) => t.id !== 'home');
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
  const Card = ({ id }: { id: string }) => {
    const t = TOOLS.find((x) => x.id === id);
    if (!t) return null;
    const fav = favs.includes(t.id);
    return (
      <li className="ap-card ap-tool">
        <div className="ap-row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <h3>
            <a
              href={`#${t.id}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(t.id);
              }}
            >
              {t.title}
            </a>
          </h3>
          <button type="button" className="ap-iconbtn" aria-pressed={fav} aria-label={`Favourite ${t.title}`} onClick={() => toggleFav(t.id)}>
            <span aria-hidden="true">{fav ? '★' : '☆'}</span>
          </button>
        </div>
        <span className="ap-muted">{t.group}</span>
        <p style={{ margin: 0 }}>{t.summary}</p>
      </li>
    );
  };
  return (
    <>
      <header style={{ marginBottom: 16 }}>
        <h2 tabIndex={-1} data-tool-heading>
          AccessPoint{config.organization.name ? ` for ${config.organization.name}` : ''}
        </h2>
        <p className="ap-lead">
          {user?.displayName ? `Welcome, ${user.displayName}. ` : ''}
          Audit SharePoint pages for accessibility with evidence, and design accessible, consistent components before you publish. The design tools run entirely in your browser: nothing you paste or upload leaves this page.
        </p>
        <p className="ap-muted">
          Target standard: WCAG {config.compliance.wcagVersion} Level {config.compliance.level}
          {config.compliance.aoda ? ' (AODA / IASR)' : ''}. Automated checks never prove full compliance; manual review is always part of the process.
        </p>
      </header>
      <div className="ap-field" style={{ maxWidth: 480, marginBottom: 16 }}>
        <label htmlFor="ap-tool-search">Search tools</label>
        <input id="ap-tool-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. contrast, aspect ratio, alt text" aria-describedby="ap-tool-count" />
        <span id="ap-tool-count" className="ap-muted" role="status">
          {results.length} tool{results.length === 1 ? '' : 's'}
        </span>
      </div>
      {!q && favs.length > 0 && (
        <section aria-labelledby="ap-favs">
          <h3 id="ap-favs">Favourites</h3>
          <ul className="ap-grid" style={{ listStyle: 'none', padding: 0 }}>
            {favs.map((id) => (
              <Card key={id} id={id} />
            ))}
          </ul>
        </section>
      )}
      {!q && recents.length > 0 && (
        <section aria-labelledby="ap-recent">
          <h3 id="ap-recent">Recently used</h3>
          <ul className="ap-grid" style={{ listStyle: 'none', padding: 0 }}>
            {recents.slice(0, 3).map((id) => (
              <Card key={id} id={id} />
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="ap-all">
        <h3 id="ap-all">{q ? 'Search results' : 'All tools'}</h3>
        <ul className="ap-grid" style={{ listStyle: 'none', padding: 0 }}>
          {results.map((t) => (
            <Card key={t.id} id={t.id} />
          ))}
        </ul>
        {results.length === 0 && <p>No tools match "{q}". Try a shorter word.</p>}
      </section>
    </>
  );
}
