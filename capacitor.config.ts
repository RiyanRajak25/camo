import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.campusmobility.app',
  appName: 'CampusMobility',
  webDir: 'dist',
  server: {
    cleartext: true,
    allowNavigation: [
      'campusmobility.live',
      '*.campusmobility.live',
      '*.run.app',
      '*.project-osrm.org',
      '*.openstreetmap.org',
      '*.olamaps.io',
      'api.olamaps.io'
    ]
  },
  plugins: {
    CapacitorHttp: {
      // IMPORTANT: Keep this false. When true, it globally intercepts ALL fetch/XHR calls
      // including Firebase's internal REST API calls, breaking Firestore writes and auth
      // on Android. Instead, use the CapacitorHttp plugin explicitly in api.ts for
      // custom backend calls only.
      enabled: false
    },
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ["google.com"],
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"]
    },
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: "#000000",
      showSpinner: true,
      androidSpinnerStyle: "large",
      iosSpinnerStyle: "small",
      spinnerColor: "#10b981"
    }
  }
};

export default config;
