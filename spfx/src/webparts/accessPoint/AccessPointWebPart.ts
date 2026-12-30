/**
 * AccessPoint SharePoint web part.
 *
 * This file is deliberately thin. The whole application (React UI, Design Studio, Help Centre,
 * auditor client) lives in packages/studio and is built into ONE self-contained ES module
 * (packages/studio/bundle/accesspoint-studio.js, React included) that this web part loads on demand.
 * Keeping React inside the bundle avoids "two copies of React" problems with SPFx.
 *
 * Properties (edit the web part → property pane):
 *   configUrl      – URL of accesspoint.config.json in a SharePoint document library (org design system etc.)
 *   initialTool    – which tool opens first (home, colour, markdown, auditor, …)
 *   auditorApiUrl  – optional override of config.auditor.apiUrl
 *   auditorAppIdUri – optional override of config.auditor.apiAppIdUri (Entra app ID URI, e.g. api://<client-id>)
 */
import { Version } from '@microsoft/sp-core-library';
import { type IPropertyPaneConfiguration, PropertyPaneDropdown, PropertyPaneTextField, PropertyPaneLabel } from '@microsoft/sp-property-pane';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';
import type { IReadonlyTheme } from '@microsoft/sp-component-base';
import * as strings from 'AccessPointWebPartStrings';

export interface IAccessPointWebPartProps {
  configUrl: string;
  initialTool: string;
  auditorApiUrl: string;
  auditorAppIdUri: string;
}

import type { AccessPointHandle, AccessPointMountOptions } from '@accesspoint/studio-bundle';

type Studio = typeof import('@accesspoint/studio-bundle');

const TOOLS: [string, string][] = [
  ['home', 'Home'],
  ['auditor', 'Site Auditor'],
  ['checklist', 'WCAG / AODA Checklist'],
  ['colour', 'Colour Laboratory'],
  ['typography', 'Typography Studio'],
  ['layout', 'Layout & CSS Lab'],
  ['images', 'Image Workshop'],
  ['icons', 'Icon Library'],
  ['builder', 'Component Builder'],
  ['markdown', 'Markdown Playground'],
  ['devtools', 'Developer Toolbox'],
  ['simulator', 'Accessibility Simulator'],
  ['designsystem', 'Design System'],
  ['help', 'Help Centre'],
  ['settings', 'Settings & Privacy'],
];

export default class AccessPointWebPart extends BaseClientSideWebPart<IAccessPointWebPartProps> {
  private _handle: AccessPointHandle | undefined;
  private _themePrimary: string | undefined;

  private _options(): AccessPointMountOptions {
    const p = this.properties;
    const user = this.context.pageContext.user;
    const appIdUri = (p.auditorAppIdUri || '').trim();
    return {
      configUrl: (p.configUrl || '').trim() || undefined,
      // Web-part overrides for the auditor; everything else comes from the config file.
      config: p.auditorApiUrl || appIdUri ? { auditor: { ...(p.auditorApiUrl ? { apiUrl: p.auditorApiUrl.trim() } : {}), ...(appIdUri ? { apiAppIdUri: appIdUri } : {}) } } : undefined,
      user: { displayName: user.displayName, email: user.email },
      siteUrl: this.context.pageContext.web.absoluteUrl,
      theme: { primary: this._themePrimary },
      initialTool: p.initialTool || 'home',
      // Entra ID token for the auditing service (only used when the auditor is configured).
      // Requires the API permission request in config/package-solution.json to be approved by an admin.
      // `resource` is the auditor's app ID URI from the config file (or the web-part override above).
      getAuditorToken: async (resource: string) => {
        const provider = await this.context.aadTokenProviderFactory.getTokenProvider();
        return provider.getToken(resource);
      },
    };
  }

  public render(): void {
    if (this._handle) {
      this._handle.update(this._options());
      return;
    }
    this.domElement.innerHTML = `<p role="status" style="padding:16px;font:14px 'Segoe UI',sans-serif">${strings.Loading}</p>`;
    import(/* webpackChunkName: 'accesspoint-studio' */ '@accesspoint/studio-bundle')
      .then((studio: Studio) => {
        if (this._handle) return;
        this.domElement.innerHTML = '';
        this._handle = studio.mount(this.domElement, this._options());
      })
      .catch((e: Error) => {
        this.domElement.innerHTML = `<div role="alert" style="padding:16px;font:14px 'Segoe UI',sans-serif;border:2px solid #B10E1C">${strings.LoadError} ${String(e && e.message).replace(/[<>&]/g, '')}</div>`;
      });
  }

  protected onThemeChanged(theme: IReadonlyTheme | undefined): void {
    this._themePrimary = theme?.palette?.themePrimary;
    if (this._handle) this._handle.update(this._options());
  }

  protected onDispose(): void {
    this._handle?.unmount();
    this._handle = undefined;
  }

  protected get dataVersion(): Version {
    return Version.parse('1.0');
  }

  protected get disableReactivePropertyChanges(): boolean {
    return true; // apply property changes when the pane's Apply button is pressed
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    return {
      pages: [
        {
          header: { description: strings.PropertyPaneDescription },
          groups: [
            {
              groupName: strings.BasicGroupName,
              groupFields: [
                PropertyPaneTextField('configUrl', { label: strings.ConfigUrlLabel, description: strings.ConfigUrlDescription }),
                PropertyPaneDropdown('initialTool', { label: strings.InitialToolLabel, options: TOOLS.map(([key, text]) => ({ key, text })) }),
              ],
            },
            {
              groupName: strings.AuditorGroupName,
              groupFields: [
                PropertyPaneLabel('auditorHelp', { text: strings.AuditorHelp }),
                PropertyPaneTextField('auditorApiUrl', { label: strings.AuditorApiUrlLabel }),
                PropertyPaneTextField('auditorAppIdUri', { label: strings.AuditorAppIdUriLabel }),
              ],
            },
          ],
        },
      ],
    };
  }
}
