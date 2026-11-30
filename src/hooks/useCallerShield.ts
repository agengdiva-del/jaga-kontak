import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  createVaultVerifier,
  decryptVaultText,
  deriveVaultKey,
  encryptVaultText,
  generateVaultSalt,
  verifyVaultKey,
} from '../lib/cryptoVault';
import {
  addOfflineCallLog,
  clearAllOfflineUserCache,
  deleteOfflineBlockedNumber,
  enqueueSyncAction,
  getMetaValue,
  getOfflineBlockedNumbers,
  getOfflineCallLogs,
  getOfflineDirectory,
  getOfflineSettings,
  getPendingSyncActions,
  removePendingSyncAction,
  replaceOfflineBlockedNumbers,
  replaceOfflineCallLogs,
  saveOfflineSettings,
  setMetaValue,
  upsertOfflineBlockedNumber,
  upsertOfflineDirectoryEntries,
} from '../lib/offlineDb';
import {
  detectCarrierAndRegion,
  normalizePhoneNumber,
} from '../lib/phoneUtils';
import {
  getPushPermissionState,
  PushPermissionState,
  requestPushPermission,
  sendPushNotification,
} from '../lib/pushNotifications';
import { DATABASE_UPDATE_RELEASES, SEED_CALLER_DIRECTORY } from '../lib/seedDirectory';
import {
  BlockedNumberRecord,
  CallAction,
  CallerCategory,
  CallerEntry,
  CallLogRecord,
  DatabaseUpdateMeta,
  UserSyncSettings,
} from '../types/caller';
import { useOnlineStatus } from './useOnlineStatus';

function clampStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function defaultSettings(user?: User | null): UserSyncSettings {
  const now = new Date().toISOString();
  return {
    uid: user?.uid || 'local-device',
    displayName: clampStr(user?.displayName || 'Pengguna Lokal', 120),
    email: clampStr(user?.email || 'local@device.offline', 160),
    autoBlockThreshold: 70,
    autoBlockCategories: ['penipuan', 'spam'],
    privacyHideMyNumber: true,
    privacyMaskLogs: false,
    pushIntervalMinutes: 60,
    vaultSalt: generateVaultSalt(),
    vaultVerifier: '',
    createdAt: now,
    updatedAt: now,
  };
}

function timestampToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export interface ScreeningResult {
  normalizedId: string;
  phoneNumber: string;
  callerName: string;
  category: CallerCategory;
  spamScore: number;
  reportCount: number;
  tags: string[];
  carrier: string;
  region: string;
  action: CallAction;
  reason: string;
  isVerified: boolean;
}

export function useCallerShield() {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [directory, setDirectory] = useState<CallerEntry[]>(SEED_CALLER_DIRECTORY);
  const [blockedNumbers, setBlockedNumbers] = useState<BlockedNumberRecord[]>([]);
  const [callLogs, setCallLogs] = useState<CallLogRecord[]>([]);
  const [settings, setSettings] = useState<UserSyncSettings>(() => defaultSettings(null));
  const [dbUpdates, setDbUpdates] = useState<DatabaseUpdateMeta[]>(DATABASE_UPDATE_RELEASES);
  const [lastDbCheckAt, setLastDbCheckAt] = useState<string | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [pushPermission, setPushPermission] = useState<PushPermissionState>(() => getPushPermissionState());
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const profileEnsuredRef = useRef<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const t = setTimeout(() => setStatusNotice(null), 4500);
    return () => clearTimeout(t);
  }, [statusNotice]);

  // Initial offline hydration + Firestore connection check
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [cachedDir, cachedBlocked, cachedLogs, cachedSettings, cachedCheck, queue] =
          await Promise.all([
            getOfflineDirectory(),
            getOfflineBlockedNumbers(),
            getOfflineCallLogs(),
            getOfflineSettings(),
            getMetaValue<string>('lastDbCheckAt'),
            getPendingSyncActions(),
          ]);

        if (!active) return;
        setDirectory(cachedDir);
        setBlockedNumbers(cachedBlocked);
        setCallLogs(cachedLogs);
        if (cachedSettings) setSettings(cachedSettings);
        if (cachedCheck) setLastDbCheckAt(cachedCheck);
        setPendingSyncCount(queue.length);
      } finally {
        if (active) setIsLoadingData(false);
      }
      testFirestoreConnection();
    })();

    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      profileEnsuredRef.current = null;
    });
    return () => unsub();
  }, []);

  // Ensure parent /users/{uid} exists before subcollection listeners/writes
  const ensureUserProfile = useCallback(
    async (currentUser: User, localSettings: UserSyncSettings) => {
      const userRef = doc(db, 'users', currentUser.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const payload = {
            uid: currentUser.uid,
            displayName: clampStr(currentUser.displayName || localSettings.displayName || 'Pengguna JagaKontak', 120),
            email: clampStr(currentUser.email || 'user@example.com', 160),
            autoBlockThreshold: Math.min(100, Math.max(10, Math.round(localSettings.autoBlockThreshold))),
            autoBlockCategories: localSettings.autoBlockCategories.slice(0, 10),
            privacyHideMyNumber: Boolean(localSettings.privacyHideMyNumber),
            privacyMaskLogs: Boolean(localSettings.privacyMaskLogs),
            pushIntervalMinutes: Math.min(1440, Math.max(5, Math.round(localSettings.pushIntervalMinutes))),
            vaultSalt: clampStr(localSettings.vaultSalt || generateVaultSalt(), 128),
            vaultVerifier: clampStr(localSettings.vaultVerifier || '', 512),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, payload);
        }
        profileEnsuredRef.current = currentUser.uid;
      } catch (err) {
        if (isOnline) {
          handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
        }
      }
    },
    [isOnline]
  );

  // Flush pending offline actions to Firestore when online & signed in
  const flushSyncQueue = useCallback(async (currentUser: User) => {
    const actions = await getPendingSyncActions();
    if (actions.length === 0) {
      setPendingSyncCount(0);
      return;
    }

    for (const item of actions) {
      try {
        if (item.type === 'upsertBlock') {
          const p = item.payload as unknown as BlockedNumberRecord;
          await setDoc(doc(db, 'users', currentUser.uid, 'blockedNumbers', p.id), {
            ownerId: currentUser.uid,
            phoneNumber: clampStr(p.phoneNumber, 24),
            label: clampStr(p.label, 120),
            reason: clampStr(p.reason, 60),
            encryptedNote: clampStr(p.encryptedNote || '', 2048),
            autoBlocked: Boolean(p.autoBlocked),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (item.type === 'deleteBlock') {
          const blockId = String(item.payload.id || '');
          if (blockId) {
            await deleteDoc(doc(db, 'users', currentUser.uid, 'blockedNumbers', blockId));
          }
        } else if (item.type === 'addCallLog') {
          const l = item.payload as unknown as CallLogRecord;
          await setDoc(doc(db, 'users', currentUser.uid, 'callLogs', l.id), {
            ownerId: currentUser.uid,
            phoneNumber: clampStr(l.phoneNumber, 24),
            callerName: clampStr(l.callerName, 120),
            action: l.action,
            spamScore: Math.min(100, Math.max(0, Math.round(l.spamScore))),
            encryptedNote: clampStr(l.encryptedNote || '', 2048),
            createdAt: serverTimestamp(),
          });
        } else if (item.type === 'upsertCaller') {
          const c = item.payload as unknown as CallerEntry;
          const ref = doc(db, 'callerDirectory', c.id);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              phoneNumber: clampStr(c.phoneNumber, 24),
              primaryName: clampStr(c.primaryName, 120),
              category: c.category,
              spamScore: Math.min(100, Math.max(0, Math.round(c.spamScore))),
              reportCount: Math.max(0, Math.round(c.reportCount)),
              tags: c.tags.slice(0, 10).map((t) => clampStr(t, 60)),
              carrier: clampStr(c.carrier, 60),
              region: clampStr(c.region, 80),
              isVerified: false,
              updatedBy: currentUser.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(ref, {
              primaryName: clampStr(c.primaryName, 120),
              category: c.category,
              spamScore: Math.min(100, Math.max(0, Math.round(c.spamScore))),
              reportCount: Math.max(0, Math.round(c.reportCount)),
              tags: c.tags.slice(0, 10).map((t) => clampStr(t, 60)),
              updatedBy: currentUser.uid,
              updatedAt: serverTimestamp(),
            });
          }
        }
        await removePendingSyncAction(item.id);
      } catch (err) {
        console.error('Gagal menyinkronkan antrean offline:', err);
        break;
      }
    }

    const remaining = await getPendingSyncActions();
    setPendingSyncCount(remaining.length);
  }, []);

  // Firestore real-time listeners when authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    let unsubUser: (() => void) | undefined;
    let unsubBlocked: (() => void) | undefined;
    let unsubLogs: (() => void) | undefined;
    let unsubDirectory: (() => void) | undefined;
    let unsubUpdates: (() => void) | undefined;
    let cancelled = false;

    (async () => {
      await ensureUserProfile(user, settings);
      if (cancelled) return;

      if (isOnline) {
        await flushSyncQueue(user);
      }

      const userPath = `users/${user.uid}`;
      unsubUser = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            const merged: UserSyncSettings = {
              uid: String(d.uid || user.uid),
              displayName: String(d.displayName || user.displayName || 'Pengguna'),
              email: String(d.email || user.email || ''),
              autoBlockThreshold: Number(d.autoBlockThreshold ?? 70),
              autoBlockCategories: Array.isArray(d.autoBlockCategories) ? d.autoBlockCategories : ['penipuan', 'spam'],
              privacyHideMyNumber: Boolean(d.privacyHideMyNumber ?? true),
              privacyMaskLogs: Boolean(d.privacyMaskLogs ?? false),
              pushIntervalMinutes: Number(d.pushIntervalMinutes ?? 60),
              vaultSalt: String(d.vaultSalt || settings.vaultSalt),
              vaultVerifier: String(d.vaultVerifier || ''),
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
            };
            setSettings(merged);
            saveOfflineSettings(merged);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, userPath)
      );

      const blockedPath = `users/${user.uid}/blockedNumbers`;
      unsubBlocked = onSnapshot(
        query(collection(db, blockedPath), where('ownerId', '==', user.uid)),
        (snap) => {
          const rows: BlockedNumberRecord[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: String(d.ownerId),
              phoneNumber: String(d.phoneNumber),
              label: String(d.label),
              reason: String(d.reason),
              encryptedNote: String(d.encryptedNote || ''),
              autoBlocked: Boolean(d.autoBlocked),
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
              pendingSync: false,
            };
          });
          rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          setBlockedNumbers(rows);
          replaceOfflineBlockedNumbers(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, blockedPath)
      );

      const logsPath = `users/${user.uid}/callLogs`;
      unsubLogs = onSnapshot(
        query(collection(db, logsPath), where('ownerId', '==', user.uid), limit(100)),
        (snap) => {
          const rows: CallLogRecord[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: String(d.ownerId),
              phoneNumber: String(d.phoneNumber),
              callerName: String(d.callerName),
              action: d.action as CallAction,
              spamScore: Number(d.spamScore ?? 0),
              encryptedNote: String(d.encryptedNote || ''),
              createdAt: timestampToIso(d.createdAt),
              pendingSync: false,
            };
          });
          rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setCallLogs(rows);
          replaceOfflineCallLogs(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, logsPath)
      );

      unsubDirectory = onSnapshot(
        query(collection(db, 'callerDirectory'), limit(100)),
        (snap) => {
          if (snap.empty) return;
          const cloudMap = new Map<string, CallerEntry>();
          for (const entry of SEED_CALLER_DIRECTORY) {
            cloudMap.set(entry.id, entry);
          }
          for (const docSnap of snap.docs) {
            const d = docSnap.data();
            cloudMap.set(docSnap.id, {
              id: docSnap.id,
              phoneNumber: String(d.phoneNumber),
              primaryName: String(d.primaryName),
              category: d.category as CallerCategory,
              spamScore: Number(d.spamScore ?? 0),
              reportCount: Number(d.reportCount ?? 0),
              tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
              carrier: String(d.carrier || 'Tidak Diketahui'),
              region: String(d.region || 'Indonesia'),
              isVerified: Boolean(d.isVerified),
              updatedBy: String(d.updatedBy || 'system'),
              createdAt: timestampToIso(d.createdAt),
              updatedAt: timestampToIso(d.updatedAt),
            });
          }
          const mergedList = Array.from(cloudMap.values());
          setDirectory(mergedList);
          upsertOfflineDirectoryEntries(mergedList);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'callerDirectory')
      );

      unsubUpdates = onSnapshot(
        query(collection(db, 'databaseUpdates'), limit(20)),
        (snap) => {
          if (snap.empty) return;
          const list: DatabaseUpdateMeta[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              version: String(d.version),
              summary: String(d.summary),
              newSpamCount: Number(d.newSpamCount ?? 0),
              publishedAt: timestampToIso(d.publishedAt),
            };
          });
          list.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
          setDbUpdates(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'databaseUpdates')
      );
    })();

    return () => {
      cancelled = true;
      unsubUser?.();
      unsubBlocked?.();
      unsubLogs?.();
      unsubDirectory?.();
      unsubUpdates?.();
    };
  }, [authReady, user, isOnline, ensureUserProfile, flushSyncQueue]);

  // Decrypt notes in memory whenever vaultKey is unlocked
  const decryptedBlockedNumbers = useMemo(() => {
    return blockedNumbers;
  }, [blockedNumbers]);

  const [unlockedNotesMap, setUnlockedNotesMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!vaultKey) {
      setUnlockedNotesMap({});
      return;
    }
    let active = true;
    (async () => {
      const nextMap: Record<string, string> = {};
      for (const b of blockedNumbers) {
        if (b.encryptedNote) {
          try {
            nextMap[`block:${b.id}`] = await decryptVaultText(b.encryptedNote, vaultKey);
          } catch {
            nextMap[`block:${b.id}`] = '[Kunci enkripsi berbeda]';
          }
        }
      }
      for (const l of callLogs) {
        if (l.encryptedNote) {
          try {
            nextMap[`log:${l.id}`] = await decryptVaultText(l.encryptedNote, vaultKey);
          } catch {
            nextMap[`log:${l.id}`] = '[Kunci enkripsi berbeda]';
          }
        }
      }
      if (active) setUnlockedNotesMap(nextMap);
    })();
    return () => {
      active = false;
    };
  }, [vaultKey, blockedNumbers, callLogs]);

  // Sign In / Sign Out
  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showNotice('Berhasil masuk. Sinkronisasi cloud multiperangkat aktif.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        showNotice(`Gagal masuk: ${msg}`);
      }
    } finally {
      setAuthBusy(false);
    }
  }, [showNotice]);

  const logout = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setVaultKey(null);
      await clearAllOfflineUserCache();
      setBlockedNumbers([]);
      setCallLogs([]);
      setSettings(defaultSettings(null));
      showNotice('Keluar dari akun. Cache pribadi perangkat dibersihkan.');
    } finally {
      setAuthBusy(false);
    }
  }, [showNotice]);

  // Update settings (syncs to Firestore + IndexedDB)
  const updateSettings = useCallback(
    async (patch: Partial<UserSyncSettings>) => {
      const updated: UserSyncSettings = {
        ...settings,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      setSettings(updated);
      await saveOfflineSettings(updated);

      if (user && isOnline) {
        const userRef = doc(db, 'users', user.uid);
        try {
          await updateDoc(userRef, {
            displayName: clampStr(updated.displayName, 120),
            autoBlockThreshold: Math.min(100, Math.max(10, Math.round(updated.autoBlockThreshold))),
            autoBlockCategories: updated.autoBlockCategories.slice(0, 10),
            privacyHideMyNumber: Boolean(updated.privacyHideMyNumber),
            privacyMaskLogs: Boolean(updated.privacyMaskLogs),
            pushIntervalMinutes: Math.min(1440, Math.max(5, Math.round(updated.pushIntervalMinutes))),
            vaultSalt: clampStr(updated.vaultSalt, 128),
            vaultVerifier: clampStr(updated.vaultVerifier, 512),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      }
    },
    [settings, user, isOnline]
  );

  // Configure or unlock AES-256-GCM encryption vault
  const unlockOrSetupVault = useCallback(
    async (passphrase: string): Promise<{ ok: boolean; error?: string }> => {
      if (passphrase.trim().length < 6) {
        return { ok: false, error: 'Kata sandi brankas minimal 6 karakter.' };
      }
      const salt = settings.vaultSalt || generateVaultSalt();
      const key = await deriveVaultKey(passphrase.trim(), salt);

      if (settings.vaultVerifier) {
        const valid = await verifyVaultKey(settings.vaultVerifier, key);
        if (!valid) {
          return { ok: false, error: 'Kata sandi brankas tidak cocok dengan kunci terenkripsi Anda.' };
        }
        setVaultKey(key);
        showNotice('Brankas enkripsi AES-256-GCM berhasil dibuka.');
        return { ok: true };
      } else {
        const verifier = await createVaultVerifier(key);
        await updateSettings({ vaultSalt: salt, vaultVerifier: verifier });
        setVaultKey(key);
        showNotice('Brankas enkripsi AES-256-GCM berhasil dibuat dan disinkronkan.');
        return { ok: true };
      }
    },
    [settings.vaultSalt, settings.vaultVerifier, updateSettings, showNotice]
  );

  const lockVault = useCallback(() => {
    setVaultKey(null);
    showNotice('Brankas enkripsi dikunci. Catatan pribadi disembunyikan.');
  }, [showNotice]);

  // Block a phone number (encrypts note if vault unlocked, persists offline + cloud)
  const blockNumber = useCallback(
    async (params: {
      phoneNumber: string;
      label: string;
      reason: string;
      note?: string;
      autoBlocked?: boolean;
    }) => {
      const normalized = normalizePhoneNumber(params.phoneNumber);
      if (!normalized || normalized.length < 5) {
        showNotice('Format nomor telepon tidak valid untuk diblokir.');
        return;
      }

      const now = new Date().toISOString();
      const encryptedNote =
        params.note && params.note.trim()
          ? vaultKey
            ? await encryptVaultText(params.note.trim(), vaultKey)
            : params.note.trim()
          : '';

      const record: BlockedNumberRecord = {
        id: normalized,
        ownerId: user?.uid || 'local-device',
        phoneNumber: clampStr(params.phoneNumber, 24),
        label: clampStr(params.label || 'Nomor Diblokir', 120),
        reason: clampStr(params.reason || 'spam', 60),
        encryptedNote: clampStr(encryptedNote, 2048),
        autoBlocked: Boolean(params.autoBlocked),
        createdAt: now,
        updatedAt: now,
        pendingSync: !(user && isOnline),
      };

      setBlockedNumbers((prev) => [record, ...prev.filter((b) => b.id !== record.id)]);
      await upsertOfflineBlockedNumber(record);

      if (user && isOnline) {
        const blockPath = `users/${user.uid}/blockedNumbers/${record.id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'blockedNumbers', record.id), {
            ownerId: user.uid,
            phoneNumber: record.phoneNumber,
            label: record.label,
            reason: record.reason,
            encryptedNote: record.encryptedNote,
            autoBlocked: record.autoBlocked,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, blockPath);
        }
      } else {
        await enqueueSyncAction({
          id: `block_${record.id}_${Date.now()}`,
          type: 'upsertBlock',
          payload: record as unknown as Record<string, unknown>,
          createdAt: now,
        });
        const q = await getPendingSyncActions();
        setPendingSyncCount(q.length);
      }

      showNotice(`${record.phoneNumber} ditambahkan ke daftar blokir.`);
    },
    [user, isOnline, vaultKey, showNotice]
  );

  // Unblock a number
  const unblockNumber = useCallback(
    async (blockId: string) => {
      setBlockedNumbers((prev) => prev.filter((b) => b.id !== blockId));
      await deleteOfflineBlockedNumber(blockId);

      if (user && isOnline) {
        const blockPath = `users/${user.uid}/blockedNumbers/${blockId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'blockedNumbers', blockId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, blockPath);
        }
      } else {
        await enqueueSyncAction({
          id: `unblock_${blockId}_${Date.now()}`,
          type: 'deleteBlock',
          payload: { id: blockId },
          createdAt: new Date().toISOString(),
        });
        const q = await getPendingSyncActions();
        setPendingSyncCount(q.length);
      }
      showNotice('Nomor dihapus dari daftar blokir.');
    },
    [user, isOnline, showNotice]
  );

  // Submit / add community tag & report to Caller Directory
  const submitCallerTag = useCallback(
    async (params: {
      phoneNumber: string;
      tag: string;
      category: CallerCategory;
    }) => {
      const normalized = normalizePhoneNumber(params.phoneNumber);
      if (!normalized || normalized.length < 6) {
        showNotice('Nomor minimal 6 digit untuk diberi tag.');
        return;
      }

      const existingEntry = directory.find((d) => d.id === normalized);
      const { carrier, region } = detectCarrierAndRegion(normalized);
      const cleanTag = clampStr(params.tag, 60);
      const isRiskCategory =
        params.category === 'penipuan' || params.category === 'spam' || params.category === 'telemarketing';

      const nextScore = existingEntry
        ? Math.min(
            100,
            Math.max(
              0,
              isRiskCategory ? Math.max(existingEntry.spamScore, params.category === 'penipuan' ? 88 : params.category === 'spam' ? 76 : 58) : Math.max(0, existingEntry.spamScore - 15)
            )
          )
        : params.category === 'penipuan'
        ? 88
        : params.category === 'spam'
        ? 76
        : params.category === 'telemarketing'
        ? 58
        : 5;

      const updatedTags = existingEntry
        ? Array.from(new Set([cleanTag, ...existingEntry.tags])).slice(0, 10)
        : [cleanTag];

      const now = new Date().toISOString();
      const updatedEntry: CallerEntry = {
        id: normalized,
        phoneNumber: existingEntry?.phoneNumber || `+${normalized}`,
        primaryName: existingEntry?.primaryName || cleanTag,
        category: params.category,
        spamScore: nextScore,
        reportCount: (existingEntry?.reportCount ?? 0) + (isRiskCategory ? 1 : 0),
        tags: updatedTags,
        carrier: existingEntry?.carrier || carrier,
        region: existingEntry?.region || region,
        isVerified: existingEntry?.isVerified ?? false,
        updatedBy: user?.uid || 'local-device',
        createdAt: existingEntry?.createdAt || now,
        updatedAt: now,
      };

      setDirectory((prev) => {
        const filtered = prev.filter((item) => item.id !== updatedEntry.id);
        return [updatedEntry, ...filtered];
      });
      await upsertOfflineDirectoryEntries([updatedEntry]);

      if (user && isOnline) {
        const dirPath = `callerDirectory/${updatedEntry.id}`;
        try {
          const ref = doc(db, 'callerDirectory', updatedEntry.id);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              phoneNumber: clampStr(updatedEntry.phoneNumber, 24),
              primaryName: clampStr(updatedEntry.primaryName, 120),
              category: updatedEntry.category,
              spamScore: updatedEntry.spamScore,
              reportCount: updatedEntry.reportCount,
              tags: updatedEntry.tags,
              carrier: clampStr(updatedEntry.carrier, 60),
              region: clampStr(updatedEntry.region, 80),
              isVerified: false,
              updatedBy: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(ref, {
              primaryName: clampStr(updatedEntry.primaryName, 120),
              category: updatedEntry.category,
              spamScore: updatedEntry.spamScore,
              reportCount: updatedEntry.reportCount,
              tags: updatedEntry.tags,
              updatedBy: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, dirPath);
        }
      } else {
        await enqueueSyncAction({
          id: `caller_${updatedEntry.id}_${Date.now()}`,
          type: 'upsertCaller',
          payload: updatedEntry as unknown as Record<string, unknown>,
          createdAt: now,
        });
        const q = await getPendingSyncActions();
        setPendingSyncCount(q.length);
      }

      showNotice(`Tag "${cleanTag}" berhasil disimpan untuk ${updatedEntry.phoneNumber}.`);
    },
    [directory, user, isOnline, showNotice]
  );

  // Real-time lookup by number or name/tag
  const searchDirectory = useCallback(
    (rawQuery: string): CallerEntry[] => {
      const q = rawQuery.trim().toLowerCase();
      if (!q) return directory.slice(0, 12);

      const normalizedQuery = normalizePhoneNumber(rawQuery);
      return directory.filter((entry) => {
        if (normalizedQuery && entry.id.includes(normalizedQuery)) return true;
        if (entry.primaryName.toLowerCase().includes(q)) return true;
        if (entry.tags.some((t) => t.toLowerCase().includes(q))) return true;
        if (entry.carrier.toLowerCase().includes(q)) return true;
        return false;
      });
    },
    [directory]
  );

  // Identify & Screen an incoming call in real time (supports online & offline)
  const screenIncomingCall = useCallback(
    async (rawPhone: string, privateNote?: string): Promise<ScreeningResult | null> => {
      const normalized = normalizePhoneNumber(rawPhone);
      if (!normalized || normalized.length < 5) {
        showNotice('Masukkan minimal 5 digit nomor telepon untuk pengujian.');
        return null;
      }

      const personalBlock = blockedNumbers.find((b) => b.id === normalized);
      const dirEntry = directory.find((d) => d.id === normalized);
      const { carrier, region } = detectCarrierAndRegion(normalized);

      const callerName =
        personalBlock?.label ||
        dirEntry?.primaryName ||
        'Nomor Tidak Dikenal';
      const category: CallerCategory = dirEntry?.category || (personalBlock ? 'spam' : 'aman');
      const spamScore = personalBlock ? Math.max(90, dirEntry?.spamScore ?? 90) : dirEntry?.spamScore ?? 12;
      const reportCount = dirEntry?.reportCount ?? 0;
      const tags = dirEntry?.tags || (personalBlock ? ['Daftar Blokir Pribadi'] : ['Belum Ada Tag Komunitas']);
      const formattedPhone = dirEntry?.phoneNumber || `+${normalized}`;

      let action: CallAction = 'allowed';
      let reason = 'Nomor tidak terindikasi spam dan lolos penyaringan.';

      if (personalBlock) {
        action = 'blocked';
        reason = 'Diblokir otomatis karena terdaftar di Daftar Blokir Pribadi Anda.';
      } else if (
        spamScore >= settings.autoBlockThreshold ||
        settings.autoBlockCategories.includes(category)
      ) {
        action = 'blocked';
        reason = `Diblokir otomatis oleh perisai spam (skor risiko ${spamScore}/100 · kategori ${category}).`;
      } else if (spamScore >= 40 || category === 'telemarketing') {
        action = 'warned';
        reason = `Peringatan penelepon berpotensi mengganggu (skor risiko ${spamScore}/100).`;
      }

      const now = new Date().toISOString();
      const logId = `log_${normalized}_${Date.now()}`;
      const encryptedNote =
        privateNote && privateNote.trim()
          ? vaultKey
            ? await encryptVaultText(privateNote.trim(), vaultKey)
            : privateNote.trim()
          : '';

      const logRecord: CallLogRecord = {
        id: logId,
        ownerId: user?.uid || 'local-device',
        phoneNumber: clampStr(formattedPhone, 24),
        callerName: clampStr(callerName, 120),
        action,
        spamScore,
        encryptedNote: clampStr(encryptedNote, 2048),
        createdAt: now,
        pendingSync: !(user && isOnline),
      };

      setCallLogs((prev) => [logRecord, ...prev]);
      await addOfflineCallLog(logRecord);

      if (user && isOnline) {
        const logPath = `users/${user.uid}/callLogs/${logId}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'callLogs', logId), {
            ownerId: user.uid,
            phoneNumber: logRecord.phoneNumber,
            callerName: logRecord.callerName,
            action: logRecord.action,
            spamScore: logRecord.spamScore,
            encryptedNote: logRecord.encryptedNote,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, logPath);
        }
      } else {
        await enqueueSyncAction({
          id: logId,
          type: 'addCallLog',
          payload: logRecord as unknown as Record<string, unknown>,
          createdAt: now,
        });
        const q = await getPendingSyncActions();
        setPendingSyncCount(q.length);
      }

      if (action === 'blocked') {
        await sendPushNotification(
          'Panggilan Spam Diblokir Otomatis',
          `${callerName} (${formattedPhone}) dihentikan sebelum berdering.`,
          `blocked-${normalized}`
        );
      }

      return {
        normalizedId: normalized,
        phoneNumber: formattedPhone,
        callerName,
        category,
        spamScore,
        reportCount,
        tags,
        carrier: dirEntry?.carrier || carrier,
        region: dirEntry?.region || region,
        action,
        reason,
        isVerified: dirEntry?.isVerified ?? false,
      };
    },
    [blockedNumbers, directory, settings, user, isOnline, vaultKey, showNotice]
  );

  // Request push permission & check periodic database updates
  const enablePushNotifications = useCallback(async () => {
    const res = await requestPushPermission();
    setPushPermission(res);
    if (res === 'granted') {
      await sendPushNotification(
        'Notifikasi JagaKontak Aktif',
        'Anda akan menerima pemberitahuan pembaruan basis data spam dan pemblokiran otomatis.',
        'jagakontak-push-enabled'
      );
      showNotice('Notifikasi push pembaruan database diaktifkan.');
    } else if (res === 'denied') {
      showNotice('Izin notifikasi ditolak di browser. Aktifkan lewat pengaturan situs browser.');
    }
  }, [showNotice]);

  const checkForDatabaseUpdates = useCallback(
    async (silent = false) => {
      const now = new Date().toISOString();
      setLastDbCheckAt(now);
      await setMetaValue('lastDbCheckAt', now);
      await upsertOfflineDirectoryEntries(directory);

      const latest = dbUpdates[0];
      if (!silent) {
        if (latest) {
          await sendPushNotification(
            `Basis Data Spam Diperbarui (${latest.version})`,
            `${latest.newSpamCount.toLocaleString('id-ID')} tanda tangan nomor baru disinkronkan ke cache offline.`,
            `db-update-${latest.version}`
          );
          showNotice(`Basis data diperbarui (${latest.version}) & disimpan untuk mode offline.`);
        } else {
          showNotice('Basis data spam Anda sudah versi terbaru.');
        }
      }
    },
    [directory, dbUpdates, showNotice]
  );

  // Periodic background database update interval
  useEffect(() => {
    const intervalMs = Math.max(5, settings.pushIntervalMinutes) * 60 * 1000;
    const timer = setInterval(() => {
      if (isOnline) {
        checkForDatabaseUpdates(true);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [settings.pushIntervalMinutes, isOnline, checkForDatabaseUpdates]);

  return {
    user,
    authReady,
    authBusy,
    isOnline,
    isLoadingData,
    directory,
    blockedNumbers: decryptedBlockedNumbers,
    callLogs,
    settings,
    dbUpdates,
    lastDbCheckAt,
    pendingSyncCount,
    vaultUnlocked: Boolean(vaultKey),
    hasVaultConfigured: Boolean(settings.vaultVerifier),
    unlockedNotesMap,
    pushPermission,
    statusNotice,
    signInWithGoogle,
    logout,
    updateSettings,
    unlockOrSetupVault,
    lockVault,
    blockNumber,
    unblockNumber,
    submitCallerTag,
    searchDirectory,
    screenIncomingCall,
    enablePushNotifications,
    checkForDatabaseUpdates,
    showNotice,
  };
}
