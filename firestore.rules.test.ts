// Reference security test matrix for firestore.rules (Dirty Dozen verification)
export interface SecurityTestCase {
  name: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const dirtyDozenCases: SecurityTestCase[] = [
  {
    name: '1. Unauthenticated banner create',
    operation: 'create',
    path: '/banners/banner-1',
    auth: null,
    payload: { title: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified email create',
    operation: 'create',
    path: '/banners/banner-2',
    auth: { uid: 'user1', email: 'test@example.com', email_verified: false },
    payload: { title: 'Test', authorId: 'user1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Spoofed authorId',
    operation: 'create',
    path: '/banners/banner-3',
    auth: { uid: 'user1', email: 'test@example.com', email_verified: true },
    payload: { title: 'Test', authorId: 'victim_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Shadow field injection',
    operation: 'create',
    path: '/banners/banner-4',
    auth: { uid: 'user1', email: 'test@example.com', email_verified: true },
    payload: { title: 'Test', authorId: 'user1', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Oversized title > 120 chars',
    operation: 'create',
    path: '/banners/banner-5',
    auth: { uid: 'user1', email: 'test@example.com', email_verified: true },
    payload: { title: 'A'.repeat(121), authorId: 'user1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Forged createdAt timestamp',
    operation: 'create',
    path: '/banners/banner-6',
    auth: { uid: 'user1', email: 'test@example.com', email_verified: true },
    payload: { title: 'Test', authorId: 'user1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Invalid deleteAtMs mismatch',
    operation: 'create',
    path: '/banners/banner-7',
    auth: { uid: 'user1', email: 'test@example.com', email_verified: true },
    payload: { title: 'Test', authorId: 'user1', expiresAtMs: 1000, deleteAtMs: 2000 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Invalid path ID',
    operation: 'get',
    path: '/banners/' + 'x'.repeat(150),
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Mutating immutable authorId',
    operation: 'update',
    path: '/banners/banner-9',
    auth: { uid: 'user1', email: 'test@example.com', email_verified: true },
    payload: { authorId: 'other_user' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Non-owner deleting active banner',
    operation: 'delete',
    path: '/banners/banner-10',
    auth: { uid: 'attacker', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Self-escalation into /admins',
    operation: 'create',
    path: '/admins/attacker',
    auth: { uid: 'attacker', email: 'a@example.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Spoofing admin email unverified',
    operation: 'delete',
    path: '/banners/banner-12',
    auth: { uid: 'spoof', email: 'ayazyat4@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
];
