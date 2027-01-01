import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import defaultFirebaseConfig from '../firebase-applet-config.json';
import { isHostnameInAuthorizedDomains } from './utils/authRules';

const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || defaultFirebaseConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || defaultFirebaseConfig.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || defaultFirebaseConfig.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || defaultFirebaseConfig.storageBucket,
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaultFirebaseConfig.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || defaultFirebaseConfig.appId,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || defaultFirebaseConfig.measurementId,
};

const firestoreDatabaseId =
  env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
  env.VITE_FIREBASE_DATABASE_ID ||
  defaultFirebaseConfig.firestoreDatabaseId;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
  },
  firestoreDatabaseId,
);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

let cachedDomainAuthPromise: Promise<boolean> | null = null;

export function checkCurrentDomainAuthorizedForOAuth(): Promise<boolean> {
  if (typeof window === 'undefined') {
    return Promise.resolve(true);
  }
  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return Promise.resolve(true);
  }
  if (!cachedDomainAuthPromise) {
    cachedDomainAuthPromise = fetch(
      `https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    )
      .then(async (res) => {
        if (!res.ok) return false;
        const data = (await res.json()) as { authorizedDomains?: unknown };
        const domains = Array.isArray(data.authorizedDomains)
          ? data.authorizedDomains.filter((d): d is string => typeof d === 'string')
          : [];
        return isHostnameInAuthorizedDomains(hostname, domains);
      })
      .catch(() => false);
  }
  return cachedDomainAuthPromise;
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

