import type { CapacitorConfig } from '@capacitor/cli';

// SPEC §2/§11: the Android APK wraps the same Vite build (dist/).
// appId/appName: PRD app name is still TBC; change both before the first `npx cap add android` (appId is hard to change after).
const config: CapacitorConfig = {
  appId: 'com.elderlyexercisecoach.app',
  appName: 'Elderly Exercise Coach',
  webDir: 'dist',
};

export default config;
