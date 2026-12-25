import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  EMPTY_PLAN,
  SCHEMA_LIMITS,
  type ResearchMode,
  type ResearchPlan,
  type ResearchReport,
  type ResearchSession,
  type ResearchSource,
  type ResearchStatus,
  type ResearchTool,
  type SessionTurn,
  type TurnKind,
  type TurnRole,
} from '../types';
import { clampPlan, dedupeSources, sanitizeTools, truncate } from '../utils/research';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function toMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}/private/profile`;
  try {
    const ref = doc(db, 'users', user.uid, 'private', 'profile');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: truncate(user.displayName || 'Researcher', 120),
        email: truncate(user.email || '', 254),
        photoURL: truncate(user.photoURL || '', 1000),
        defaultMode: 'standard',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: truncate(user.displayName || 'Researcher', 120),
        email: truncate(user.email || '', 254),
        photoURL: truncate(user.photoURL || '', 1000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mapSessionDoc(id: string, data: Record<string, unknown>): ResearchSession {
  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    title: typeof data.title === 'string' ? data.title : 'Untitled Research Brief',
    prompt: typeof data.prompt === 'string' ? data.prompt : '',
    status:
      data.status === 'planning' ||
      data.status === 'running' ||
      data.status === 'completed' ||
      data.status === 'failed'
        ? data.status
        : 'planning',
    mode: data.mode === 'deep' ? 'deep' : 'standard',
    collaborativePlanning: Boolean(data.collaborativePlanning),
    tools: sanitizeTools(data.tools),
    pinned: Boolean(data.pinned),
    plan: clampPlan((data.plan as ResearchPlan) || EMPTY_PLAN),
    stepCount: typeof data.stepCount === 'number' ? data.stepCount : 0,
    sourceCount: typeof data.sourceCount === 'number' ? data.sourceCount : 0,
    errorMessage: typeof data.errorMessage === 'string' ? data.errorMessage : '',
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

export function subscribeSessions(
  uid: string,
  onData: (sessions: ResearchSession[]) => void,
  onError: (err: Error) => void,
): () => void {
  const path = `users/${uid}/sessions`;
  const q = query(
    collection(db, 'users', uid, 'sessions'),
    where('ownerId', '==', uid),
    orderBy('updatedAt', 'desc'),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapSessionDoc(d.id, d.data() as Record<string, unknown>));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createSessionDoc(
  uid: string,
  input: {
    title: string;
    prompt: string;
    status: ResearchStatus;
    mode: ResearchMode;
    collaborativePlanning: boolean;
    tools: ResearchTool[];
    plan?: ResearchPlan;
  },
): Promise<string> {
  const path = `users/${uid}/sessions`;
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'sessions'), {
      ownerId: uid,
      title: truncate(input.title.trim() || 'Untitled Research Brief', SCHEMA_LIMITS.maxTitle),
      prompt: truncate(input.prompt.trim(), SCHEMA_LIMITS.maxPrompt),
      status: input.status,
      mode: input.mode,
      collaborativePlanning: input.collaborativePlanning,
      tools: sanitizeTools(input.tools),
      pinned: false,
      plan: clampPlan(input.plan || EMPTY_PLAN),
      stepCount: 0,
      sourceCount: 0,
      errorMessage: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSessionMeta(
  uid: string,
  sessionId: string,
  patch: { pinned?: boolean; title?: string },
): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof patch.pinned === 'boolean') payload.pinned = patch.pinned;
    if (typeof patch.title === 'string' && patch.title.trim()) {
      payload.title = truncate(patch.title.trim(), SCHEMA_LIMITS.maxTitle);
    }
    await updateDoc(doc(db, 'users', uid, 'sessions', sessionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSessionPlan(
  uid: string,
  sessionId: string,
  plan: ResearchPlan,
  status: ResearchStatus,
): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'sessions', sessionId), {
      plan: clampPlan(plan),
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSessionProgress(
  uid: string,
  sessionId: string,
  patch: {
    status: ResearchStatus;
    plan?: ResearchPlan;
    stepCount: number;
    sourceCount: number;
    errorMessage?: string;
    title?: string;
  },
): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    const payload: Record<string, unknown> = {
      status: patch.status,
      stepCount: Math.max(0, Math.min(500, Math.round(patch.stepCount))),
      sourceCount: Math.max(0, Math.min(200, Math.round(patch.sourceCount))),
      errorMessage: truncate(patch.errorMessage ?? '', SCHEMA_LIMITS.maxError),
      updatedAt: serverTimestamp(),
    };
    if (patch.plan) payload.plan = clampPlan(patch.plan);
    if (patch.title) payload.title = truncate(patch.title.trim(), SCHEMA_LIMITS.maxTitle);
    await updateDoc(doc(db, 'users', uid, 'sessions', sessionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveReportDoc(
  uid: string,
  sessionId: string,
  report: { markdown: string; summary: string; sources: ResearchSource[] },
): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}/artifacts/report`;
  try {
    const ref = doc(db, 'users', uid, 'sessions', sessionId, 'artifacts', 'report');
    const existing = await getDoc(ref);
    const cleaned = {
      markdown: truncate(report.markdown, SCHEMA_LIMITS.maxMarkdown),
      summary: truncate(report.summary, SCHEMA_LIMITS.maxSummary),
      sources: dedupeSources(report.sources),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, cleaned);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        sessionId,
        ...cleaned,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchReportDoc(
  uid: string,
  sessionId: string,
): Promise<ResearchReport | null> {
  const path = `users/${uid}/sessions/${sessionId}/artifacts/report`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'sessions', sessionId, 'artifacts', 'report'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      ownerId: uid,
      sessionId,
      markdown: typeof data.markdown === 'string' ? data.markdown : '',
      summary: typeof data.summary === 'string' ? data.summary : '',
      sources: Array.isArray(data.sources) ? dedupeSources(data.sources as ResearchSource[]) : [],
      createdAtMs: toMs(data.createdAt),
      updatedAtMs: toMs(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function appendTurnDoc(
  uid: string,
  sessionId: string,
  turn: { role: TurnRole; kind: TurnKind; content: string },
): Promise<string> {
  const path = `users/${uid}/sessions/${sessionId}/turns`;
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'sessions', sessionId, 'turns'), {
      ownerId: uid,
      sessionId,
      role: turn.role,
      kind: turn.kind,
      content: truncate(turn.content, SCHEMA_LIMITS.maxTurnContent),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchTurns(uid: string, sessionId: string): Promise<SessionTurn[]> {
  const path = `users/${uid}/sessions/${sessionId}/turns`;
  try {
    const q = query(
      collection(db, 'users', uid, 'sessions', sessionId, 'turns'),
      where('ownerId', '==', uid),
      where('sessionId', '==', sessionId),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        ownerId: typeof data.ownerId === 'string' ? data.ownerId : uid,
        sessionId: typeof data.sessionId === 'string' ? data.sessionId : sessionId,
        role: data.role === 'user' ? 'user' : 'assistant',
        kind:
          data.kind === 'plan' ||
          data.kind === 'refinement' ||
          data.kind === 'trace' ||
          data.kind === 'followup'
            ? data.kind
            : 'followup',
        content: typeof data.content === 'string' ? data.content : '',
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteSessionCascade(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    const turnsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'sessions', sessionId, 'turns'),
        where('ownerId', '==', uid),
        where('sessionId', '==', sessionId),
        limit(100),
      ),
    );
    const batch = writeBatch(db);
    for (const d of turnsSnap.docs) {
      batch.delete(d.ref);
    }
    const reportRef = doc(db, 'users', uid, 'sessions', sessionId, 'artifacts', 'report');
    batch.delete(reportRef);
    await batch.commit();
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
