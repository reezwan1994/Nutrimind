# Security Specification — NutriMind Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}`, `/users/{userId}/meals/{mealId}`, and `/users/{userId}/waterLogs/{logId}` can only be read or mutated by the authenticated user whose `request.auth.uid == userId`.
2. **Email Verification Gate**: All Firestore write operations (`create`, `update`, `delete`) require `request.auth.token.email_verified == true`.
3. **Master Gate**: Meals and WaterLogs cannot exist or be mutated without a valid existing parent `/users/{userId}` document whose `uid` matches `request.auth.uid`.
4. **Role & Identity Immutability**: Users can only register with `role == 'student'` and `uid == request.auth.uid`. Neither `uid`, `role`, nor `createdAt` may ever be mutated after creation.
5. **Temporal Integrity**: `createdAt` on creation and `updatedAt` on creation/update must equal `request.time`.
6. **Bounded Payloads**: All document IDs (`userId`, `mealId`, `logId`), string fields, and bounded arrays enforce explicit `minLength`/`maxLength` and regex patterns matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Profile Read (`get /users/other_uid`)**: Authenticated User A attempts to read User B's profile containing PII (`email`, `name`) -> `PERMISSION_DENIED`.
2. **User Directory Scraping (`list /users`)**: Authenticated user attempts to list all users -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/{uid}` -> `PERMISSION_DENIED`.
4. **UID Spoofing on Create**: User A attempts to create `/users/{uidA}` with payload `uid: "uidB"` -> `PERMISSION_DENIED`.
5. **Privilege Escalation / Self-Assigned Admin Role**: User A attempts to create or update `/users/{uidA}` with `role: "admin"` -> `PERMISSION_DENIED`.
6. **Shadow / Ghost Field Injection**: User A creates or updates `/users/{uidA}` with an extra undeclared field `{ isVerified: true, credits: 9999 }` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: User A creates a meal or profile with a backdated `createdAt` timestamp instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: User A updates `/users/{uidA}` attempting to change `createdAt` or `uid` -> `PERMISSION_DENIED`.
9. **ID Poisoning (Denial of Wallet)**: User A writes `/users/{uidA}/meals/bad$id!...1500chars` -> `PERMISSION_DENIED`.
10. **Orphaned Subcollection Write**: User A writes `/users/{uidA}/meals/meal_1` when parent `/users/{uidA}` does not exist -> `PERMISSION_DENIED`.
11. **Value / Type Poisoning**: User A updates `totalCalories` on a meal to a 1MB string or negative number, or `foods` array to > 40 items -> `PERMISSION_DENIED`.
12. **Cross-User Query Enumeration**: User A runs `list` on `/users/{uidB}/meals` -> `PERMISSION_DENIED`.

## 3. Red Team Audit & Conflict Report
- **Identity Spoofing**: Mitigated by `isOwner(userId)` + `incoming().uid == request.auth.uid` + `incoming().userId == request.auth.uid` + immutable `uid`/`userId` checks on update.
- **State Shortcutting / Shadow Fields**: Mitigated by `keys().hasAll(...) && keys().hasOnly(...)` inside `isValid[Entity]` and `affectedKeys().hasOnly(...)` inside action-based `update` branches.
- **Resource Poisoning**: Mitigated by `isValidId()` regex (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on every single-doc operation and explicit `.size()` bounds on every string and array field.
- **Value Poisoning**: Mitigated by calling `isValid[Entity]()` as the first guard inside `allow update` alongside strict numeric range checks.
