import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  writeBatch,
  getDocs,
  getDocFromServer,
  enableNetwork
} from 'firebase/firestore';
import { db } from './firebase';
import firebaseConfig from '../../firebase-applet-config.json';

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

export interface FirestoreSyncErrorState {
  hasError: boolean;
  isQuotaExceeded: boolean;
  message: string;
  code?: string;
  lastFailedCollection?: string;
  lastFailedAt?: string;
  pendingCount: number;
}

export interface PendingCloudOp {
  key: string; // `${collectionName}::${id}`
  op: 'save' | 'delete';
  collectionName: string;
  id: string;
  item?: any;
  updatedAt: number;
}

export const FIRESTORE_QUOTA_UPGRADE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

const PENDING_OPS_STORAGE_KEY = 'swedsfree_pending_cloud_ops';
let pendingOpsMap: Map<string, PendingCloudOp> = new Map();
const statusListeners = new Set<(status: FirestoreSyncErrorState) => void>();

function loadPendingOpsFromStorage() {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(PENDING_OPS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      pendingOpsMap = new Map(parsed.map((op: PendingCloudOp) => [op.key, op]));
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistPendingOpsToStorage() {
  try {
    if (typeof localStorage === 'undefined') return;
    const list = Array.from(pendingOpsMap.values());
    if (list.length === 0) {
      localStorage.removeItem(PENDING_OPS_STORAGE_KEY);
      return;
    }
    try {
      localStorage.setItem(PENDING_OPS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // If localStorage is near capacity (e.g. large base64 docs), store compact metadata + keep full items in memory
      const compact = list.map((entry) => ({
        ...entry,
        item: entry.item ? { id: entry.item.id } : undefined
      }));
      try {
        localStorage.setItem(PENDING_OPS_STORAGE_KEY, JSON.stringify(compact));
      } catch {
        // Ignore if storage completely full
      }
    }
  } catch {
    // Ignore storage write errors
  }
}

loadPendingOpsFromStorage();

let syncStatusState: FirestoreSyncErrorState = {
  hasError: false,
  isQuotaExceeded: false,
  message: '',
  pendingCount: pendingOpsMap.size,
};

function notifyStatusListeners() {
  syncStatusState = {
    ...syncStatusState,
    pendingCount: pendingOpsMap.size,
  };
  const snapshot = { ...syncStatusState };
  statusListeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // Ignore listener errors
    }
  });
}

export function getFirestoreSyncStatus(): FirestoreSyncErrorState {
  return { ...syncStatusState, pendingCount: pendingOpsMap.size };
}

export function subscribeToFirestoreStatus(
  listener: (status: FirestoreSyncErrorState) => void
): () => void {
  statusListeners.add(listener);
  listener(getFirestoreSyncStatus());
  return () => {
    statusListeners.delete(listener);
  };
}

function isQuotaError(error: unknown): boolean {
  const code = (error as any)?.code ? String((error as any).code).toLowerCase() : '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource-exhausted') ||
    msg.includes('quota exceeded') ||
    msg.includes('quota limit exceeded')
  );
}

function queuePendingOp(op: 'save' | 'delete', collectionName: string, id: string, item?: any) {
  const key = `${collectionName}::${id}`;
  pendingOpsMap.set(key, {
    key,
    op,
    collectionName,
    id: String(id),
    item,
    updatedAt: Date.now(),
  });
  persistPendingOpsToStorage();
}

function clearPendingOp(collectionName: string, id: string) {
  const key = `${collectionName}::${id}`;
  if (pendingOpsMap.has(key)) {
    pendingOpsMap.delete(key);
    persistPendingOpsToStorage();
  }
}

function recordFirestoreSuccess() {
  if (syncStatusState.hasError || syncStatusState.isQuotaExceeded) {
    syncStatusState = {
      hasError: false,
      isQuotaExceeded: false,
      message: '',
      pendingCount: pendingOpsMap.size,
    };
  }
  notifyStatusListeners();
}

function recordFirestoreFailure(error: unknown, collectionName: string) {
  const quota = isQuotaError(error);
  const rawMsg = error instanceof Error ? error.message : String(error);
  const code = (error as any)?.code ? String((error as any).code) : undefined;
  const friendlyMsg = quota
    ? 'Firestore daily write quota exceeded. Changes are saved locally on this computer only and cannot sync to other computers until the quota resets tomorrow or the database plan is upgraded.'
    : `Cloud save failed (${collectionName}): ${rawMsg}`;

  syncStatusState = {
    hasError: true,
    isQuotaExceeded: quota,
    message: friendlyMsg,
    code,
    lastFailedCollection: collectionName,
    lastFailedAt: new Date().toLocaleTimeString(),
    pendingCount: pendingOpsMap.size,
  };
  notifyStatusListeners();
}

export function applyPendingOpsToCollection<T extends { id: string }>(
  collectionName: string,
  serverItems: T[]
): T[] {
  const itemsById = new Map<string, T>();
  (serverItems || []).forEach((item) => {
    if (item && item.id) {
      itemsById.set(String(item.id), item);
    }
  });

  pendingOpsMap.forEach((op) => {
    if (op.collectionName !== collectionName) return;
    if (op.op === 'delete') {
      itemsById.delete(op.id);
    } else if (op.op === 'save' && op.item && Object.keys(op.item).length > 1) {
      itemsById.set(op.id, op.item as T);
    }
  });

  return Array.from(itemsById.values());
}

export function isFirestoreAvailable(): boolean {
  try {
    return Boolean(db && typeof (db as any).app === 'object');
  } catch {
    return false;
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  let localUser: { id?: string; email?: string } | null = null;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('swedsfree_current_user') : null;
    if (raw) localUser = JSON.parse(raw);
  } catch {}

  const errMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errMessage,
    authInfo: {
      userId: localUser?.id || null,
      email: localUser?.email || null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  if (errMessage.toLowerCase().includes('missing or insufficient permissions')) {
    throw new Error(JSON.stringify(errInfo));
  }
  return errInfo;
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

let connectionCheckPromise: Promise<boolean> | null = null;

export async function testConnection(): Promise<boolean> {
  if (!isFirestoreAvailable() || isBrowserOffline()) {
    return false;
  }
  if (connectionCheckPromise) {
    return connectionCheckPromise;
  }

  connectionCheckPromise = (async () => {
    const attemptCheck = async () => {
      try {
        await enableNetwork(db);
      } catch {
        // Ignore if already enabled
      }
      await getDocFromServer(doc(db, 'test', 'connection'));
    };

    try {
      await attemptCheck();
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      const isTransientOffline =
        msg.includes('the client is offline') ||
        msg.includes('unavailable') ||
        msg.includes('could not reach cloud firestore');

      if (isTransientOffline && !isBrowserOffline()) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        try {
          await attemptCheck();
          return true;
        } catch (retryError) {
          const retryMsg = retryError instanceof Error ? retryError.message : String(retryError);
          if (retryMsg.toLowerCase().includes('the client is offline')) {
            console.error('Please check your Firebase configuration (the client is offline).');
          }
          if (isQuotaError(retryError)) {
            recordFirestoreFailure(retryError, 'test/connection');
          }
          return false;
        }
      }

      if (isQuotaError(error)) {
        recordFirestoreFailure(error, 'test/connection');
      }
      return false;
    } finally {
      connectionCheckPromise = null;
    }
  })();

  return connectionCheckPromise;
}

if (typeof window !== 'undefined') {
  testConnection();
}

// Helper to remove undefined fields which Firestore rejects
export function sanitizeForFirestore<T>(data: T): T {
  if (data === null || data === undefined) return data;
  if (Array.isArray(data)) {
    return data.map(sanitizeForFirestore) as unknown as T;
  }
  if (typeof data === 'object') {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        cleaned[key] = sanitizeForFirestore(value);
      }
    }
    return cleaned as T;
  }
  return data;
}

// Subscribe to a real-time Firestore collection
export function subscribeToCollection<T extends { id: string }>(
  collectionName: string,
  onData: (items: T[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirestoreAvailable()) {
    console.warn(`Firestore service not available for collection: ${collectionName}. Running in local storage mode.`);
    return () => {};
  }

  try {
    const colRef = collection(db, collectionName);
    return onSnapshot(
      colRef,
      (snapshot) => {
        const items: T[] = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() } as T);
        });
        if (!snapshot.metadata.fromCache && syncStatusState.hasError && !syncStatusState.isQuotaExceeded) {
          recordFirestoreSuccess();
        }
        const merged = applyPendingOpsToCollection<T>(collectionName, items);
        onData(merged);
      },
      (err) => {
        if (isQuotaError(err)) {
          recordFirestoreFailure(err, collectionName);
        }
        try {
          handleFirestoreError(err, OperationType.GET, collectionName);
        } catch (wrappedErr: any) {
          if (onError) onError(wrappedErr);
          return;
        }
        if (onError) onError(err);
      }
    );
  } catch (err: any) {
    handleFirestoreError(err, OperationType.GET, collectionName);
    if (onError) onError(err);
    return () => {};
  }
}

// Save or update a single document permanently
export async function saveDocument<T extends { id: string }>(
  collectionName: string,
  item: T
): Promise<boolean> {
  const docId = String(item.id);
  const cleanData = sanitizeForFirestore(item);

  if (!isFirestoreAvailable() || isBrowserOffline()) {
    queuePendingOp('save', collectionName, docId, cleanData);
    notifyStatusListeners();
    return false;
  }

  try {
    const docRef = doc(db, collectionName, docId);
    await setDoc(docRef, cleanData, { merge: true });
    clearPendingOp(collectionName, docId);
    recordFirestoreSuccess();
    return true;
  } catch (err) {
    queuePendingOp('save', collectionName, docId, cleanData);
    recordFirestoreFailure(err, collectionName);
    handleFirestoreError(err, OperationType.WRITE, `${collectionName}/${docId}`);
    return false;
  }
}

// Delete a single document permanently
export async function deleteDocument(
  collectionName: string,
  id: string
): Promise<boolean> {
  const docId = String(id);

  if (!isFirestoreAvailable() || isBrowserOffline()) {
    queuePendingOp('delete', collectionName, docId);
    notifyStatusListeners();
    return false;
  }

  try {
    const docRef = doc(db, collectionName, docId);
    await deleteDoc(docRef);
    clearPendingOp(collectionName, docId);
    recordFirestoreSuccess();
    return true;
  } catch (err) {
    queuePendingOp('delete', collectionName, docId);
    recordFirestoreFailure(err, collectionName);
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${docId}`);
    return false;
  }
}

// Retry uploading all queued pending cloud saves and deletes
export async function flushPendingCloudOps(): Promise<{
  flushed: number;
  failed: number;
  quotaExceeded: boolean;
  lastError?: string;
}> {
  const ops = Array.from(pendingOpsMap.values()).sort((a, b) => a.updatedAt - b.updatedAt);
  if (ops.length === 0) {
    recordFirestoreSuccess();
    return { flushed: 0, failed: 0, quotaExceeded: false };
  }

  if (!isFirestoreAvailable() || isBrowserOffline()) {
    return { flushed: 0, failed: ops.length, quotaExceeded: false, lastError: 'Offline or Firestore unavailable.' };
  }

  let flushed = 0;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    try {
      if (op.op === 'delete') {
        await deleteDoc(doc(db, op.collectionName, op.id));
      } else if (op.item) {
        await setDoc(doc(db, op.collectionName, op.id), sanitizeForFirestore(op.item), { merge: true });
      }
      clearPendingOp(op.collectionName, op.id);
      flushed++;
    } catch (err) {
      const quota = isQuotaError(err);
      recordFirestoreFailure(err, op.collectionName);
      return {
        flushed,
        failed: ops.length - i,
        quotaExceeded: quota,
        lastError: err instanceof Error ? err.message : String(err),
      };
    }
  }

  recordFirestoreSuccess();
  return { flushed, failed: 0, quotaExceeded: false };
}

// Seed or batch save multiple items to Firestore permanently (chunked to stay within batch limits)
export async function saveBatchDocuments<T extends { id: string }>(
  collectionName: string,
  items: T[]
): Promise<boolean> {
  if (!items || items.length === 0) return true;
  if (!isFirestoreAvailable() || isBrowserOffline()) {
    items.forEach((item) => queuePendingOp('save', collectionName, String(item.id), sanitizeForFirestore(item)));
    notifyStatusListeners();
    return false;
  }

  const CHUNK_SIZE = 100;
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE);
    try {
      const batch = writeBatch(db);
      chunk.forEach((item) => {
        const docRef = doc(db, collectionName, String(item.id));
        const cleanData = sanitizeForFirestore(item);
        batch.set(docRef, cleanData, { merge: true });
      });
      await batch.commit();
      chunk.forEach((item) => clearPendingOp(collectionName, String(item.id)));
    } catch (err) {
      if (isQuotaError(err)) {
        items.slice(i).forEach((item) => queuePendingOp('save', collectionName, String(item.id), sanitizeForFirestore(item)));
        recordFirestoreFailure(err, collectionName);
        handleFirestoreError(err, OperationType.WRITE, collectionName);
        return false;
      }
      // Fallback to sequential save for oversized batch payloads only
      for (const item of chunk) {
        const ok = await saveDocument(collectionName, item);
        if (!ok && syncStatusState.isQuotaExceeded) {
          return false;
        }
      }
    }
  }

  recordFirestoreSuccess();
  return true;
}

// Batch delete multiple documents from Firestore permanently
export async function deleteBatchDocuments(
  collectionName: string,
  ids: string[]
): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  if (!isFirestoreAvailable() || isBrowserOffline()) {
    ids.forEach((id) => queuePendingOp('delete', collectionName, String(id)));
    notifyStatusListeners();
    return false;
  }

  const CHUNK_SIZE = 100;
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const chunk = ids.slice(i, i + CHUNK_SIZE);
    try {
      const batch = writeBatch(db);
      chunk.forEach((id) => {
        const docRef = doc(db, collectionName, String(id));
        batch.delete(docRef);
      });
      await batch.commit();
      chunk.forEach((id) => clearPendingOp(collectionName, String(id)));
    } catch (err) {
      if (isQuotaError(err)) {
        ids.slice(i).forEach((id) => queuePendingOp('delete', collectionName, String(id)));
        recordFirestoreFailure(err, collectionName);
        handleFirestoreError(err, OperationType.DELETE, collectionName);
        return false;
      }
      for (const id of chunk) {
        await deleteDocument(collectionName, id);
      }
    }
  }

  recordFirestoreSuccess();
  return true;
}

// Clear all documents from a collection directly in Firestore
export async function clearEntireCollection(collectionName: string): Promise<void> {
  if (!isFirestoreAvailable()) return;
  try {
    const colRef = collection(db, collectionName);
    const snapshot = await getDocs(colRef);
    if (snapshot.empty) return;
    const ids: string[] = [];
    snapshot.forEach((docSnap) => {
      ids.push(docSnap.id);
    });
    await deleteBatchDocuments(collectionName, ids);
  } catch (err) {
    recordFirestoreFailure(err, collectionName);
    handleFirestoreError(err, OperationType.DELETE, collectionName);
  }
}

// Fetch all documents from a Firestore collection directly from server
export async function fetchCollectionFromFirestore<T extends { id: string }>(
  collectionName: string
): Promise<T[]> {
  if (!isFirestoreAvailable()) return [];
  try {
    const colRef = collection(db, collectionName);
    const snapshot = await getDocs(colRef);
    const items: T[] = [];
    snapshot.forEach((docSnap) => {
      items.push({ id: docSnap.id, ...docSnap.data() } as T);
    });
    return applyPendingOpsToCollection<T>(collectionName, items);
  } catch (err) {
    if (isQuotaError(err)) {
      recordFirestoreFailure(err, collectionName);
    }
    handleFirestoreError(err, OperationType.LIST, collectionName);
    return [];
  }
}
