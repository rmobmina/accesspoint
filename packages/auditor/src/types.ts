import type { Conformance, Finding, LinkOutcome, WcagVersion } from '@accesspoint/core';

export interface AuditOptions {
  startUrls: string[];
  /** page = only the given URLs; site = crawl within the site. */
  scope: 'page' | 'site';
  maxPages: number;
  maxDepth: number;
  wcagVersion: WcagVersion;
  level: Conformance;
  aoda: boolean;
  checkLinks: boolean;
  checkExternalLinks: boolean;
  screenshots: boolean;
  keyboard: boolean;
  textResize: boolean;
  reflow: boolean;
  /** URL substrings to skip. */
  exclude: string[];
  concurrency: number;
  /** Re-scan only pages whose content fingerprint changed since the previous audit of the same start URL. */
  incremental: boolean;
}

export const DEFAULT_OPTIONS: Omit<AuditOptions, 'startUrls'> = {
  scope: 'page',
  maxPages: 25,
  maxDepth: 3,
  wcagVersion: '2.0',
  level: 'AA',
  aoda: true,
  checkLinks: true,
  checkExternalLinks: false,
  screenshots: true,
  keyboard: true,
  textResize: true,
  reflow: false,
  exclude: ['/_layouts/', '/_vti_bin/', '/_api/', '/Forms/', '?Source=', 'action=edit'],
  concurrency: 1,
  incremental: false,
};

export type AuditStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PageFinding extends Finding {
  selector?: string;
  html?: string;
  webPart?: string;
  box?: Box;
  marker?: number;
  fingerprint: string;
}

export interface FocusStop {
  index: number;
  selector: string;
  tag: string;
  name: string;
  box: Box | null;
  visibleIndicator: boolean | null;
}

export interface PageResult {
  url: string;
  finalUrl: string;
  title: string;
  lang: string;
  httpStatus: number | null;
  status: 'scanned' | 'unauthorized' | 'error';
  error?: string;
  depth: number;
  fingerprint: string;
  findings: PageFinding[];
  passes: { rule: string; count: number }[];
  contrastPasses: { selector: string; text: string; fg: string; bg: string; ratio: string }[];
  outline: { level: number; text: string; box?: Box }[];
  images: { src: string; alt: string | null; decorative: boolean }[];
  links: { href: string; text: string }[];
  documents: { href: string; text: string; type: string }[];
  focusOrder: FocusStop[];
  webParts: { tag: string; count: number }[];
  coverage: Record<string, number | string>;
  shots: { full?: string; annotated?: string; focus?: string; resize?: string; reflow?: string };
  viewport: { width: number; height: number };
  scannedAt: string;
}

export interface LinkResult {
  url: string;
  sourcePages: string[];
  text: string;
  finalUrl: string | null;
  status: number | null;
  outcome: LinkOutcome;
  confirmedBroken: boolean;
  label: string;
  responseMs: number | null;
  redirects: number;
  checkedAt: string;
}
