import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  increment,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  BOUNDS,
  type FocusSessionRecord,
  type QuadrantId,
  type SubtaskItem,
  type TaskDraft,
  type TaskItem,
  type TaskStatus,
  type UserPreferences,
  deriveQuadrant,
  getTodayDateKey,
} from './types/matrix';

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
  path: string | null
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

// Required startup connectivity check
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

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

// Sanitization helpers synchronized with firebase-blueprint.json
function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function sanitizeTags(tags: string[]): string[] {
  return tags
    .map((t) => t.trim().slice(0, BOUNDS.TAG_MAX_LEN))
    .filter((t) => t.length > 0)
    .slice(0, BOUNDS.TAGS_MAX_COUNT);
}

function sanitizeSubtasks(subtasks: SubtaskItem[]): SubtaskItem[] {
  return subtasks
    .filter((s) => s.title.trim().length > 0)
    .slice(0, BOUNDS.SUBTASKS_MAX_COUNT)
    .map((s) => ({
      id: (s.id || `sub_${Math.random().toString(36).slice(2, 10)}`).slice(0, 64),
      title: s.title.trim().slice(0, BOUNDS.SUBTASK_TITLE_MAX),
      done: Boolean(s.done),
    }));
}

function sanitizeDraft(draft: TaskDraft) {
  const importance = clampInt(draft.importance, 1, 10);
  const urgency = clampInt(draft.urgency, 1, 10);
  const quadrant: QuadrantId = deriveQuadrant(importance, urgency);
  return {
    title: draft.title.trim().slice(0, BOUNDS.TITLE_MAX) || 'Công việc mới',
    description: draft.description.trim().slice(0, BOUNDS.DESC_MAX),
    importance,
    urgency,
    quadrant,
    impact: clampInt(draft.impact, 1, 5),
    effort: clampInt(draft.effort, 1, 5),
    energyLevel: draft.energyLevel,
    category: draft.category,
    estimatedMinutes:
      draft.estimatedMinutes <= 0
        ? 0
        : clampInt(draft.estimatedMinutes, 5, BOUNDS.EST_MAX),
    dueDate: (draft.dueDate || '').trim().slice(0, BOUNDS.DUE_DATE_MAX),
    delegateTo: (draft.delegateTo || '').trim().slice(0, BOUNDS.DELEGATE_MAX),
    recurrence: draft.recurrence,
    tags: sanitizeTags(draft.tags || []),
    subtasks: sanitizeSubtasks(draft.subtasks || []),
  };
}

function tsToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

function mapTaskDoc(id: string, data: Record<string, unknown>): TaskItem {
  const importance = Number(data.importance ?? 5);
  const urgency = Number(data.urgency ?? 5);
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    importance,
    urgency,
    quadrant: (data.quadrant as QuadrantId) || deriveQuadrant(importance, urgency),
    impact: Number(data.impact ?? 3),
    effort: Number(data.effort ?? 3),
    energyLevel: (data.energyLevel as TaskItem['energyLevel']) || 'medium',
    category: (data.category as TaskItem['category']) || 'work',
    estimatedMinutes: Number(data.estimatedMinutes ?? 30),
    focusedMinutes: Number(data.focusedMinutes ?? 0),
    dueDate: String(data.dueDate ?? ''),
    delegateTo: String(data.delegateTo ?? ''),
    recurrence: (data.recurrence as TaskItem['recurrence']) || 'none',
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    subtasks: Array.isArray(data.subtasks)
      ? data.subtasks.map((s) => {
          const obj = s as Record<string, unknown>;
          return {
            id: String(obj.id ?? ''),
            title: String(obj.title ?? ''),
            done: Boolean(obj.done),
          };
        })
      : [],
    status: (data.status as TaskStatus) || 'active',
    completedAt: String(data.completedAt ?? ''),
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

// Preferences CRUD
export async function loadOrCreateUserPreferences(user: User): Promise<UserPreferences> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        ownerId: user.uid,
        displayName: String(d.displayName ?? user.displayName ?? 'Bạn'),
        theme: d.theme === 'dark' ? 'dark' : 'light',
        soundEnabled: d.soundEnabled !== false,
        dailyFocusGoalMinutes: clampInt(Number(d.dailyFocusGoalMinutes ?? 120), BOUNDS.GOAL_MIN, BOUNDS.GOAL_MAX),
        defaultPomodoroMinutes: clampInt(Number(d.defaultPomodoroMinutes ?? 25), BOUNDS.POMO_MIN, BOUNDS.POMO_MAX),
        sampleSeeded: Boolean(d.sampleSeeded),
      };
    }

    const defaults: UserPreferences = {
      ownerId: user.uid,
      displayName: (user.displayName || 'Bạn').trim().slice(0, 80),
      theme: 'light',
      soundEnabled: true,
      dailyFocusGoalMinutes: 120,
      defaultPomodoroMinutes: 25,
      sampleSeeded: false,
    };

    await setDoc(ref, {
      ...defaults,
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  patch: Partial<Omit<UserPreferences, 'ownerId'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const safePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.displayName !== undefined) safePatch.displayName = patch.displayName.trim().slice(0, 80);
    if (patch.theme !== undefined) safePatch.theme = patch.theme;
    if (patch.soundEnabled !== undefined) safePatch.soundEnabled = Boolean(patch.soundEnabled);
    if (patch.dailyFocusGoalMinutes !== undefined) {
      safePatch.dailyFocusGoalMinutes = clampInt(patch.dailyFocusGoalMinutes, BOUNDS.GOAL_MIN, BOUNDS.GOAL_MAX);
    }
    if (patch.defaultPomodoroMinutes !== undefined) {
      safePatch.defaultPomodoroMinutes = clampInt(patch.defaultPomodoroMinutes, BOUNDS.POMO_MIN, BOUNDS.POMO_MAX);
    }
    if (patch.sampleSeeded !== undefined) safePatch.sampleSeeded = Boolean(patch.sampleSeeded);
    await updateDoc(ref, safePatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Tasks live listener (bounded to 150 docs per user, strictly scoped to ownerId)
export function subscribeUserTasks(
  uid: string,
  onTasks: (tasks: TaskItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'tasks';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapTaskDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onTasks(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createTaskDoc(uid: string, draft: TaskDraft): Promise<string> {
  const clean = sanitizeDraft(draft);
  const newRef = doc(collection(db, 'tasks'));
  const path = `tasks/${newRef.id}`;
  try {
    await setDoc(newRef, {
      ownerId: uid,
      ...clean,
      focusedMinutes: 0,
      status: 'active',
      completedAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskFullDoc(taskId: string, draft: TaskDraft): Promise<void> {
  const clean = sanitizeDraft(draft);
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moveTaskCoordsDoc(
  taskId: string,
  importance: number,
  urgency: number
): Promise<void> {
  const imp = clampInt(importance, 1, 10);
  const urg = clampInt(urgency, 1, 10);
  const quadrant = deriveQuadrant(imp, urg);
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      importance: imp,
      urgency: urg,
      quadrant,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setTaskStatusDoc(
  taskId: string,
  status: TaskStatus,
  actualEstimatedMinutes?: number
): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    const patch: Record<string, unknown> = {
      status,
      completedAt: status === 'completed' ? new Date().toISOString().slice(0, 40) : '',
      updatedAt: serverTimestamp(),
    };
    if (
      status === 'completed' &&
      actualEstimatedMinutes !== undefined &&
      Number.isFinite(actualEstimatedMinutes) &&
      actualEstimatedMinutes >= 1
    ) {
      patch.estimatedMinutes = clampInt(actualEstimatedMinutes, 1, BOUNDS.EST_MAX);
    }
    await updateDoc(doc(db, 'tasks', taskId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskSubtasksDoc(taskId: string, subtasks: SubtaskItem[]): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      subtasks: sanitizeSubtasks(subtasks),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskDoc(taskId: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteTasksBatch(taskIds: string[]): Promise<void> {
  if (taskIds.length === 0) return;
  const path = 'tasks';
  try {
    const batch = writeBatch(db);
    taskIds.slice(0, 450).forEach((id) => {
      batch.delete(doc(db, 'tasks', id));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleTasksBatch(uid: string, drafts: TaskDraft[]): Promise<void> {
  const path = 'tasks';
  try {
    const batch = writeBatch(db);
    drafts.slice(0, 10).forEach((draft) => {
      const clean = sanitizeDraft(draft);
      const ref = doc(collection(db, 'tasks'));
      batch.set(ref, {
        ownerId: uid,
        ...clean,
        focusedMinutes: 0,
        status: 'active',
        completedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    batch.update(doc(db, 'users', uid), {
      sampleSeeded: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Focus Sessions CRUD
export async function logFocusSessionBatch(
  uid: string,
  task: TaskItem,
  durationMinutes: number
): Promise<void> {
  const duration = clampInt(durationMinutes, BOUNDS.SESSION_MIN, BOUNDS.SESSION_MAX);
  const path = 'focusSessions';
  try {
    const batch = writeBatch(db);
    const sessionRef = doc(collection(db, 'focusSessions'));
    batch.set(sessionRef, {
      ownerId: uid,
      taskId: task.id,
      taskTitle: task.title.slice(0, BOUNDS.TITLE_MAX),
      quadrant: task.quadrant,
      durationMinutes: duration,
      dateKey: getTodayDateKey(),
      completedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'tasks', task.id), {
      focusedMinutes: increment(duration),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadFocusSessions(uid: string): Promise<FocusSessionRecord[]> {
  const path = 'focusSessions';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          taskId: String(data.taskId ?? ''),
          taskTitle: String(data.taskTitle ?? ''),
          quadrant: (data.quadrant as QuadrantId) || 'Q2',
          durationMinutes: Number(data.durationMinutes ?? 0),
          dateKey: String(data.dateKey ?? getTodayDateKey()),
          completedAtMs: tsToMs(data.completedAt),
        };
      })
      .sort((a, b) => b.completedAtMs - a.completedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
