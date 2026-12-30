import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Isolated, throwaway settings for tests. Must run before src/config.ts is imported.
process.env.DATA_DIR ??= mkdtempSync(join(tmpdir(), 'accesspoint-test-'));
process.env.ALLOWED_HOSTS ??= '127.0.0.1,*.sharepoint.com';
process.env.ALLOW_PRIVATE_HOSTS ??= 'true';
process.env.STORAGE_STATE ??= join(process.env.DATA_DIR, 'no-session.json');
process.env.POLITE_DELAY_MS ??= '0';
