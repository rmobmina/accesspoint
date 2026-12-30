/**
 * Public entry of the UI bundle. The SPFx web part calls mount(domElement, options).
 * React is bundled inside, so the host page's React version does not matter.
 */
import { contrastRatio, findAccessibleReplacements, parseColor } from '@accesspoint/core';
import { createRoot, type Root } from 'react-dom/client';
import { App } from './App';
import { DEFAULT_CONFIG, loadConfig, mergeConfig, type OrgConfig } from './config';

export interface AccessPointMountOptions {
  configUrl?: string;
  config?: Record<string, unknown>;
  user?: { displayName?: string; email?: string };
  siteUrl?: string;
  theme?: { primary?: string; background?: string; text?: string; isDark?: boolean };
  initialTool?: string;
  getAuditorToken?: (resource: string) => Promise<string>;
}

export const version = '0.1.0';

function themeVars(theme: AccessPointMountOptions['theme']): Record<string, string> {
  const vars: Record<string, string> = {};
  const p = theme?.primary ? parseColor(theme.primary) : null;
  if (p) {
    // Only adopt the SharePoint theme colour if it is legible with white text; otherwise nudge it.
    const white = { r: 255, g: 255, b: 255 };
    const ok = contrastRatio(p, white) >= 4.5;
    vars['--ap-primary'] = ok ? theme!.primary! : findAccessibleReplacements(theme!.primary!, '#FFFFFF', 4.5)[0]?.hex ?? '#0F6CBD';
    vars['--ap-focus'] = vars['--ap-primary'];
  }
  return vars;
}

export function mount(element: HTMLElement, options: AccessPointMountOptions = {}) {
  let root: Root | null = createRoot(element);
  let current = options;
  let loaded: { config: OrgConfig; error?: string } = { config: mergeConfig(DEFAULT_CONFIG, options.config) };

  const render = () => {
    if (!root) return;
    const vars = themeVars(current.theme);
    for (const [k, v] of Object.entries(vars)) element.style.setProperty(k, v);
    root.render(
      <App config={loaded.config} configError={loaded.error} user={current.user} siteUrl={current.siteUrl} initialTool={current.initialTool} getAuditorToken={current.getAuditorToken} />,
    );
  };

  const reload = () =>
    loadConfig(current.configUrl, current.config).then((r) => {
      loaded = r;
      render();
    });

  render();
  void reload();

  return {
    update(next: AccessPointMountOptions) {
      const urlChanged = next.configUrl !== current.configUrl || JSON.stringify(next.config) !== JSON.stringify(current.config);
      current = { ...current, ...next };
      if (urlChanged) void reload();
      else render();
    },
    unmount() {
      root?.unmount();
      root = null;
    },
  };
}
