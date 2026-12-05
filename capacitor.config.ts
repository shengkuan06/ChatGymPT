import type { CapacitorConfig } from '@capacitor/cli';

// SPEC §2/§11: the Android APK wraps the same Vite build (dist/).
// F-4 (lead decision): with CAP_SERVER_URL set, the APK loads the live Vercel site, so relative /api/* and CSP 'self' work.
// Without it the APK serves dist/ locally and /api calls (help, fall alerts, plan, link) cannot reach the server.
const serverUrl = process.env.CAP_SERVER_URL?.trim();
if (serverUrl) {
  let ok = false;
  let shown = serverUrl;
  try {
    const u = new URL(serverUrl);
    ok = u.protocol === 'https:' && !u.username && !u.password;
    if (u.username || u.password) shown = 'a URL with user:password@ (removed)'; // never echo credentials
  } catch { /* not a URL */ }
  if (!ok) throw new Error(`CAP_SERVER_URL must be an https URL without credentials (e.g. https://your-app.vercel.app), got "${shown}"`);
}

const config: CapacitorConfig = {
  appId: 'com.elderlyexercisecoach.app',
  appName: 'Elderly Exercise Coach',
  webDir: 'dist',
  ...(serverUrl ? { server: { url: serverUrl, androidScheme: 'https' } } : {}),
};

export default config;
