import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

export interface FirebaseResolvedConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

const env = import.meta.env;

function pickEnvOrApplet(envVal: string | undefined, appletVal: string | undefined): string {
  const trimmed = (envVal || '').trim();
  if (trimmed && !trimmed.startsWith('MY_') && !trimmed.includes('YOUR_')) {
    return trimmed;
  }
  return (appletVal || '').trim();
}

export const firebaseConfig: FirebaseResolvedConfig = {
  apiKey: pickEnvOrApplet(env.VITE_FIREBASE_API_KEY, appletConfig.apiKey),
  authDomain: pickEnvOrApplet(env.VITE_FIREBASE_AUTH_DOMAIN, appletConfig.authDomain),
  projectId: pickEnvOrApplet(env.VITE_FIREBASE_PROJECT_ID, appletConfig.projectId),
  storageBucket: pickEnvOrApplet(env.VITE_FIREBASE_STORAGE_BUCKET, appletConfig.storageBucket),
  messagingSenderId: pickEnvOrApplet(
    env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appletConfig.messagingSenderId
  ),
  appId: pickEnvOrApplet(env.VITE_FIREBASE_APP_ID, appletConfig.appId),
  firestoreDatabaseId: (appletConfig.firestoreDatabaseId || '').trim() || undefined,
};

function hasRealValue(value: string): boolean {
  return Boolean(
    value &&
      !value.startsWith('MY_') &&
      !value.includes('your-') &&
      !value.includes('YOUR_') &&
      value !== 'remixed-project-id'
  );
}

export const isFirebaseConfigured: boolean =
  hasRealValue(firebaseConfig.apiKey) &&
  hasRealValue(firebaseConfig.authDomain) &&
  hasRealValue(firebaseConfig.projectId) &&
  hasRealValue(firebaseConfig.appId);

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let firestoreDb: Firestore | null = null;

if (isFirebaseConfigured) {
  try {
    firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    firebaseAuth = getAuth(firebaseApp);
    firestoreDb = firebaseConfig.firestoreDatabaseId
      ? getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId)
      : getFirestore(firebaseApp);
  } catch (err) {
    console.warn('Không thể khởi tạo Firebase SDK:', err);
    firebaseApp = null;
    firebaseAuth = null;
    firestoreDb = null;
  }
}

export const app = firebaseApp;
export const auth = firebaseAuth;
export const db = firestoreDb;
export const googleProvider = new GoogleAuthProvider();
export const isFirebaseReady = Boolean(firebaseApp && firebaseAuth && firestoreDb);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!firestoreDb) return;
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
