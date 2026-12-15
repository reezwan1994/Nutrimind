/**
 * Security Rules Specification Verification Suite (Dirty Dozen Test Matrix)
 * Targets @firebase/rules-unit-testing against firestore.rules.
 */
import assert from 'node:assert/strict';

export interface DirtyDozenScenario {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Cross-user PII profile read',
    operation: 'get',
    path: '/users/student_bob',
    auth: { uid: 'student_alice', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Blanket users collection list scraping',
    operation: 'list',
    path: '/users',
    auth: { uid: 'student_alice', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified email profile create',
    operation: 'create',
    path: '/users/student_alice',
    auth: { uid: 'student_alice', email_verified: false },
    payload: { uid: 'student_alice', name: 'Alice', email: 'alice@campus.edu', role: 'student' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'UID spoofing in user document',
    operation: 'create',
    path: '/users/student_alice',
    auth: { uid: 'student_alice', email_verified: true },
    payload: { uid: 'student_bob', name: 'Alice', email: 'alice@campus.edu', role: 'student' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Privilege escalation via role=admin',
    operation: 'create',
    path: '/users/student_alice',
    auth: { uid: 'student_alice', email_verified: true },
    payload: { uid: 'student_alice', name: 'Alice', email: 'alice@campus.edu', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow ghost field injection on update',
    operation: 'update',
    path: '/users/student_alice',
    auth: { uid: 'student_alice', email_verified: true },
    payload: { name: 'Alice Updated', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/users/student_alice',
    auth: { uid: 'student_alice', email_verified: true },
    payload: { uid: 'student_alice', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable createdAt mutation on update',
    operation: 'update',
    path: '/users/student_alice',
    auth: { uid: 'student_alice', email_verified: true },
    payload: { createdAt: '2021-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Document ID poisoning with invalid characters and oversized length',
    operation: 'create',
    path: `/users/student_alice/meals/${'x$!'.repeat(80)}`,
    auth: { uid: 'student_alice', email_verified: true },
    payload: { id: 'bad', userId: 'student_alice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned meal creation without parent user doc',
    operation: 'create',
    path: '/users/student_orphan/meals/meal_001',
    auth: { uid: 'student_orphan', email_verified: true },
    payload: { id: 'meal_001', userId: 'student_orphan', totalCalories: 500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value/type poisoning on meal totalCalories and foods array',
    operation: 'update',
    path: '/users/student_alice/meals/meal_001',
    auth: { uid: 'student_alice', email_verified: true },
    payload: { totalCalories: -500, foods: new Array(45).fill('spam') },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-user subcollection list enumeration',
    operation: 'list',
    path: '/users/student_bob/meals',
    auth: { uid: 'student_alice', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];

assert.equal(DIRTY_DOZEN_PAYLOADS.length, 12);
