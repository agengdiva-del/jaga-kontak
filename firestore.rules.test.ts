/**
 * Firestore Rules Adversarial Test Suite Specification ("Dirty Dozen" Payloads)
 * Maps each attack vector from security_spec.md to its expected PERMISSION_DENIED assertion.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read on User Profile',
    operation: 'get',
    path: 'users/userA',
    authUid: null,
    emailVerified: false,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant Read on Blocked Numbers',
    operation: 'get',
    path: 'users/userA/blockedNumbers/628123456789',
    authUid: 'userB',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    operation: 'create',
    path: 'users/userA/blockedNumbers/628123456789',
    authUid: 'userA',
    emailVerified: false,
    payload: {
      ownerId: 'userA',
      phoneNumber: '+628123456789',
      label: 'Spam Pinjol',
      reason: 'spam',
      encryptedNote: '',
      autoBlocked: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on User Profile',
    operation: 'create',
    path: 'users/userA',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      uid: 'userA',
      displayName: 'User A',
      email: 'a@example.com',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'OwnerId Spoofing on Blocked Number',
    operation: 'create',
    path: 'users/userA/blockedNumbers/628123456789',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userB',
      phoneNumber: '+628123456789',
      label: 'Spoofed',
      reason: 'spam',
      encryptedNote: '',
      autoBlocked: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Privilege Escalation on Caller Directory',
    operation: 'create',
    path: 'callerDirectory/628111222333',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      phoneNumber: '+628111222333',
      primaryName: 'Fake Verified Bank',
      category: 'bisnis',
      spamScore: 0,
      reportCount: 0,
      tags: ['Bank Resmi'],
      carrier: 'Telkomsel',
      region: 'Jakarta',
      isVerified: true,
      updatedBy: 'userA',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable Field Tampering on Blocked Number',
    operation: 'update',
    path: 'users/userA/blockedNumbers/628123456789',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userB',
      label: 'Modified',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-Forged Timestamp on Call Log',
    operation: 'create',
    path: 'users/userA/callLogs/log1',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userA',
      phoneNumber: '+628123456789',
      callerName: 'Unknown',
      action: 'blocked',
      spamScore: 90,
      encryptedNote: '',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Path ID Poisoning on Caller Directory',
    operation: 'create',
    path: 'callerDirectory/bad$id!@#',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      phoneNumber: '+628123',
      primaryName: 'Bad',
      category: 'spam',
      spamScore: 80,
      reportCount: 1,
      tags: ['Spam'],
      carrier: 'Unknown',
      region: 'Unknown',
      isVerified: false,
      updatedBy: 'userA',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value Poisoning exceeding 2048 bytes',
    operation: 'create',
    path: 'users/userA/blockedNumbers/628123456789',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userA',
      phoneNumber: '+628123456789',
      label: 'Overflow',
      reason: 'spam',
      encryptedNote: 'x'.repeat(3000),
      autoBlocked: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Blanket List Query Scraping',
    operation: 'list',
    path: 'users/userA/blockedNumbers',
    authUid: 'userB',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized Database Update Write',
    operation: 'create',
    path: 'databaseUpdates/v99',
    authUid: 'userA',
    emailVerified: true,
    payload: {
      version: 'v99',
      summary: 'Injected',
      newSpamCount: 999,
    },
    expected: 'PERMISSION_DENIED',
  },
];
