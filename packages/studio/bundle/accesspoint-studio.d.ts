/** Public API of the AccessPoint UI bundle. Keep in sync with packages/studio/src/mount.tsx. */
export interface AccessPointMountOptions {
  /** URL of the organization config JSON (e.g. in a SharePoint document library). Optional. */
  configUrl?: string;
  /** Inline config object; merged over the defaults (and over configUrl's contents). */
  config?: Record<string, unknown>;
  /** Signed-in user, shown in the UI and recorded on manual reviews. */
  user?: { displayName?: string; email?: string };
  /** Current SharePoint site URL (pre-fills the auditor). */
  siteUrl?: string;
  /** Theme colours from SharePoint, if available. */
  theme?: { primary?: string; background?: string; text?: string; isDark?: boolean };
  /** Module to open first, e.g. "colour", "markdown", "builder". */
  initialTool?: string;
  /**
   * Returns an Entra ID access token for the auditor API (SPFx: AadTokenProvider.getToken(appIdUri)).
   * Omit when the auditor is not deployed.
   */
  getAuditorToken?: (resource: string) => Promise<string>;
}
export interface AccessPointHandle {
  update(options: AccessPointMountOptions): void;
  unmount(): void;
}
export declare function mount(element: HTMLElement, options?: AccessPointMountOptions): AccessPointHandle;
export declare const version: string;
