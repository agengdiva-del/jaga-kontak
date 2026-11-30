export type CallerCategory =
  | 'aman'
  | 'bisnis'
  | 'kurir'
  | 'telemarketing'
  | 'spam'
  | 'penipuan';

export type CallAction = 'allowed' | 'warned' | 'blocked';

export interface CallerEntry {
  id: string;
  phoneNumber: string;
  primaryName: string;
  category: CallerCategory;
  spamScore: number;
  reportCount: number;
  tags: string[];
  carrier: string;
  region: string;
  isVerified: boolean;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface BlockedNumberRecord {
  id: string;
  ownerId: string;
  phoneNumber: string;
  label: string;
  reason: string;
  encryptedNote: string;
  decryptedNote?: string;
  autoBlocked: boolean;
  createdAt: string;
  updatedAt: string;
  pendingSync?: boolean;
}

export interface CallLogRecord {
  id: string;
  ownerId: string;
  phoneNumber: string;
  callerName: string;
  action: CallAction;
  spamScore: number;
  encryptedNote: string;
  decryptedNote?: string;
  createdAt: string;
  pendingSync?: boolean;
}

export interface UserSyncSettings {
  uid: string;
  displayName: string;
  email: string;
  autoBlockThreshold: number;
  autoBlockCategories: CallerCategory[];
  privacyHideMyNumber: boolean;
  privacyMaskLogs: boolean;
  pushIntervalMinutes: number;
  vaultSalt: string;
  vaultVerifier: string;
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseUpdateMeta {
  id: string;
  version: string;
  summary: string;
  newSpamCount: number;
  publishedAt: string;
}

export interface PendingSyncAction {
  id: string;
  type: 'upsertBlock' | 'deleteBlock' | 'addCallLog' | 'upsertCaller';
  payload: Record<string, unknown>;
  createdAt: string;
}
