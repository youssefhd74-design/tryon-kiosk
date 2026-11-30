// Firebase setup. When AI Studio provisions Firebase it gives you a config object:
// paste its values into the VITE_FIREBASE_* variables (.env / AI Studio secrets) or straight into `config` below.
// Without a config the app runs in DEMO MODE: sample data, nothing saved to the cloud.
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};
const databaseId = (env.VITE_FIREBASE_DATABASE_ID as string | undefined) || '(default)';

export const firebaseReady = !!(config.apiKey && config.projectId && config.appId);

export let app: FirebaseApp | null = null;
export let db: Firestore | null = null;
export let auth: Auth | null = null;
export const googleProvider = new GoogleAuthProvider();

if (firebaseReady) {
  app = initializeApp(config);
  db = getFirestore(app, databaseId);
  auth = getAuth(app);
}
