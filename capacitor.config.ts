import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.vercel.pixorami',
  appName: 'Pixora',
  webDir: 'public',
  server: {
    url: 'https://pixorami.vercel.app',
    cleartext: true,
  },
  android: {
    adjustMarginsForEdgeToEdge: 'auto',
  },
};

export default config;