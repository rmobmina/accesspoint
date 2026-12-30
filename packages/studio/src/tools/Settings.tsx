import { ACCESSPOINT_CORE_VERSION } from '@accesspoint/core';
import { useState } from 'react';
import { useApp } from '../config';
import { clearLocalData } from '../storage';
import { Notice, ToolHeader } from '../ui';

export default function Settings() {
  const { config, user, siteUrl } = useApp();
  const [cleared, setCleared] = useState<number | null>(null);
  const rows: [string, string][] = [
    ['Signed in as', user?.displayName ?? 'Unknown (local development)'],
    ['Current site', siteUrl || '(not running in SharePoint)'],
    ['Target standard', `WCAG ${config.compliance.wcagVersion} ${config.compliance.level}${config.compliance.aoda ? ', AODA exemptions applied' : ''}`],
    ['Renderer', `HTML ${config.renderer.allowHtml ? 'allowed' : 'not allowed'} · inline styles ${config.renderer.allowInlineStyles ? 'allowed' : 'not allowed'} · style blocks ${config.renderer.allowStyleTag ? 'allowed' : 'not allowed'}`],
    ['Preview image hosts', config.preview.allowedImageHosts.join(', ') || '(none: only data: and blob: images)'],
    ['Auditing service', config.auditor.apiUrl || 'Not configured'],
    ['Version', `AccessPoint ${ACCESSPOINT_CORE_VERSION}`],
  ];
  return (
    <>
      <ToolHeader title="Settings & Privacy" what="See how AccessPoint is configured and manage the data it keeps in your browser." />
      <table className="ap-data" style={{ maxWidth: 760 }}>
        <caption className="ap-sr">Configuration status</caption>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 style={{ marginTop: 20 }}>Your privacy</h3>
      <ul>
        <li>Design tools process everything in your browser. Nothing you paste, type or upload is sent to any server.</li>
        <li>AccessPoint uses no analytics, no external fonts or scripts, and no AI services.</li>
        <li>This browser stores only your preferences (favourites, recent tools) and things you explicitly save (snippets, saved components, checklist notes).</li>
        <li>The Site Auditor, when configured, sends page URLs to your organization's own auditing service, which only reads pages you are allowed to see.</li>
      </ul>
      <button type="button" className="ap-btn ap-danger" onClick={() => setCleared(clearLocalData())}>
        Clear my local AccessPoint data
      </button>
      <div role="status">{cleared !== null && <Notice kind="ok">Removed {cleared} saved item{cleared === 1 ? '' : 's'} from this browser.</Notice>}</div>
    </>
  );
}
