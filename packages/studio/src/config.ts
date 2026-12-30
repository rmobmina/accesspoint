/** Organization configuration: defaults + loader. Schema documented in config/accesspoint.config.example.json. */
import type { Conformance, WcagVersion } from '@accesspoint/core';
import { createContext, useContext } from 'react';

export interface OrgColor {
  name: string;
  hex: string;
  role?: string;
}

export interface OrgConfig {
  organization: { name: string; accessibilityContact: string; standardsUrl: string };
  compliance: { wcagVersion: WcagVersion; level: Conformance; aoda: boolean };
  renderer: { allowHtml: boolean; allowInlineStyles: boolean; allowStyleTag: boolean; expectedFirstHeadingLevel: 1 | 2 };
  preview: { allowedImageHosts: string[] };
  designSystem: {
    strictMode: boolean;
    colors: OrgColor[];
    approvedPairs: { fg: string; bg: string }[];
    fonts: string[];
    typeScale: { basePx: number; ratio: number; lineHeight: number };
    spacingBasePx: number;
    radiiPx: number[];
    iconSizesPx: number[];
    breakpointsPx: number[];
    image: { bannerRatio: string; cardRatio: string; maxUploadKb: number; preferredFormat: string };
  };
  plainLanguage: { maxSentenceWords: number; phrases: Record<string, string> };
  linting: { ambiguousLinkText: string[]; genericAltText: string[] };
  help: { links: { title: string; url: string }[] };
  auditor: { apiUrl: string; apiAppIdUri: string };
}

export const DEFAULT_CONFIG: OrgConfig = {
  organization: { name: '', accessibilityContact: '', standardsUrl: '' },
  compliance: { wcagVersion: '2.0', level: 'AA', aoda: true },
  renderer: { allowHtml: true, allowInlineStyles: true, allowStyleTag: false, expectedFirstHeadingLevel: 2 },
  preview: { allowedImageHosts: [] },
  designSystem: {
    strictMode: false,
    colors: [
      { name: 'Brand green', hex: '#145B43', role: 'primary' },
      { name: 'Text', hex: '#1A1A1A', role: 'text' },
      { name: 'Background', hex: '#FFFFFF', role: 'background' },
      { name: 'Link', hex: '#0F5BA8', role: 'link' },
    ],
    approvedPairs: [],
    fonts: ['Arial, Helvetica, sans-serif', '"Segoe UI", sans-serif'],
    typeScale: { basePx: 16, ratio: 1.25, lineHeight: 1.5 },
    spacingBasePx: 4,
    radiiPx: [0, 4, 8],
    iconSizesPx: [16, 24, 32, 48],
    breakpointsPx: [480, 768, 1024, 1280],
    image: { bannerRatio: '19:2', cardRatio: '16:9', maxUploadKb: 500, preferredFormat: 'image/webp' },
  },
  plainLanguage: { maxSentenceWords: 25, phrases: {} },
  linting: { ambiguousLinkText: [], genericAltText: [] },
  help: { links: [] },
  auditor: { apiUrl: '', apiAppIdUri: '' },
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function mergeConfig<T>(base: T, over: unknown): T {
  if (!isObj(over) || !isObj(base)) return base;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (k.startsWith('$')) continue;
    const b = (base as Record<string, unknown>)[k];
    out[k] = isObj(b) && isObj(v) ? mergeConfig(b, v) : v === undefined ? b : v;
  }
  return out as T;
}

export async function loadConfig(url?: string, inline?: unknown): Promise<{ config: OrgConfig; error?: string }> {
  let cfg = DEFAULT_CONFIG;
  let error: string | undefined;
  if (url) {
    try {
      const res = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      cfg = mergeConfig(cfg, await res.json());
    } catch (e) {
      error = `Could not load configuration from ${url} (${(e as Error).message}). Using defaults.`;
    }
  }
  if (inline) cfg = mergeConfig(cfg, inline);
  return { config: cfg, error };
}

export interface AppContextValue {
  config: OrgConfig;
  setConfig: (c: OrgConfig) => void;
  user?: { displayName?: string; email?: string };
  siteUrl?: string;
  getAuditorToken?: (resource: string) => Promise<string>;
  navigate: (tool: string, params?: Record<string, string>) => void;
  params: Record<string, string>;
  announce: (msg: string) => void;
  /** Title of the navigation group the current tool belongs to (breadcrumb). */
  section?: string;
}

export const AppContext = createContext<AppContextValue>(null as unknown as AppContextValue);
export const useApp = () => useContext(AppContext);

/** Hide unfilled template placeholders ("TODO: …") from end users. */
export const cfgText = (s: string | undefined | null): string => (s && !/^\s*TODO\b/i.test(s) && !/TODO-TENANT/i.test(s) ? s : '');
