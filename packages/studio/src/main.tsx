/** Local dev harness: `npm run dev:studio` → http://localhost:5173. Mimics what the SPFx web part does. */
import { mount } from './mount';

mount(document.getElementById('root')!, {
  configUrl: '/accesspoint.config.json',
  user: { displayName: 'Local developer' },
  siteUrl: '',
  // Point at a locally running auditor: npm run dev:auditor (see packages/auditor/README.md)
  config: import.meta.env.VITE_AUDITOR_URL ? { auditor: { apiUrl: import.meta.env.VITE_AUDITOR_URL } } : undefined,
});
