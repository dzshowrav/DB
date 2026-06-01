import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.devnote.app',
  appName: 'DevNoteApp',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      showSpinner: false,
      backgroundColor: "#00000000",
      splashFullScreen: false,
      splashImmersive: false
    }
  }
};

export default config;
