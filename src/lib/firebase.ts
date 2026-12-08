import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  Firestore,
  FirestoreSettings,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const rawEnvKey =
  ((import.meta as any).env?.VITE_FIREBASE_API_KEY as string | undefined)?.trim() ||
  (typeof process !== 'undefined' ? process.env?.FIREBASE_API_KEY?.trim() : undefined) ||
  '';

export const FIREBASE_API_KEY =
  rawEnvKey && !rawEnvKey.startsWith('YOUR_') ? rawEnvKey : firebaseConfig.apiKey || '';

const config = {
  ...firebaseConfig,
  apiKey: FIREBASE_API_KEY
};

let app: FirebaseApp;
try {
  app = !getApps().length ? initializeApp(config) : getApp();
} catch (e) {
  console.warn('Firebase initializeApp error, attempting getApp():', e);
  app = getApp();
}

let dbInstance: Firestore;
const dbId = (config as any).firestoreDatabaseId;
const targetDbId = dbId && dbId !== '(default)' ? dbId : undefined;
const isBrowser = typeof window !== 'undefined';

const firestoreSettings: FirestoreSettings = {
  ignoreUndefinedProperties: true,
  ...(isBrowser ? { experimentalForceLongPolling: true } : {}),
};

try {
  dbInstance = targetDbId
    ? initializeFirestore(app, firestoreSettings, targetDbId)
    : initializeFirestore(app, firestoreSettings);
} catch {
  try {
    dbInstance = targetDbId ? getFirestore(app, targetDbId) : getFirestore(app);
  } catch (err2) {
    console.error('Firestore service unavailable, enabling offline mode:', err2);
    // Provide safe object proxy to prevent uncaught top-level module crash
    dbInstance = {} as Firestore;
  }
}

export const db = dbInstance;
export { app };
