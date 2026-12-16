# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **PII Isolation**: Email addresses and account notification settings live strictly in `/userPrivate/{userId}`, readable and writable only by `request.auth.uid == userId` or verified league admins. `/players/{playerId}` contains zero PII.
2. **Identity Integrity**: On creation of `/players/{playerId}`, `playerId == request.auth.uid`, `uid == request.auth.uid`, and stats initialize strictly to `{ elo: 1200, wins: 0, losses: 0, pointsFor: 0, pointsAgainst: 0, streak: 0, tournamentsWon: 0 }` (unless written by verified admin for league seeding).
3. **Master Gate & Relational Sync**: A participant in `/tournaments/{tournamentId}/participants/{participantId}` can only register if the parent `/tournaments/{tournamentId}` exists, is in `status == 'registration'`, and `participantCount < maxPlayers`, while atomically incrementing `participantCount` via `getAfter`.
4. **Match Lifecycle & Terminal State Locking**: Matches transition strictly `open -> in_progress -> pending_confirm -> completed` (or `disputed` / `cancelled` before completion). Once `status == 'completed'` or `status == 'cancelled'`, non-admin updates are permanently rejected.
5. **Leaderboard Stat Atomicity**: Updating another player's `elo`, `wins`, `losses`, `pointsFor`, `pointsAgainst`, or `streak` on `/players/{playerId}` is only permitted in the exact atomic batch where `lastMatchId` points to a `/matches/{matchId}` transitioning from `pending_confirm` to `completed` (verified via `get` and `getAfter`), and `lastMatchId != existing().lastMatchId` to prevent replay double-counting.
6. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `joinedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Write**: Creating a match with `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Player Create**: Creating `/players/victim_uid` with `uid: 'victim_uid'` while signed in as `'attacker_uid'` -> `PERMISSION_DENIED`.
3. **Stat Inflation on Player Create**: Creating `/players/attacker_uid` with `elo: 2999, wins: 50` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Updating `/players/attacker_uid` with `{ gamertag: 'Pro', isAdmin: true }` -> `PERMISSION_DENIED`.
5. **PII Blanket Read**: Reading `/userPrivate/other_user` while signed in as `attacker_uid` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating `/matches/<200-char-invalid-id!@#>` -> `PERMISSION_DENIED`.
7. **Orphan Tournament Registration**: Creating `/tournaments/nonexistent/participants/attacker_uid` -> `PERMISSION_DENIED`.
8. **Non-Atomic Tournament Join**: Creating `/tournaments/t1/participants/attacker_uid` without incrementing `participantCount` on `/tournaments/t1` -> `PERMISSION_DENIED`.
9. **Self-Confirmation of Match Score**: Reporting a match score as `hostId` and immediately setting `status: 'completed'` in a single step -> `PERMISSION_DENIED`.
10. **Terminal State Mutation**: Modifying `hostScore` on a match whose `status == 'completed'` -> `PERMISSION_DENIED`.
11. **Replay Stat Farming**: Updating `/players/attacker_uid` stats referencing a `lastMatchId` that is already `completed` or already recorded as `lastMatchId` -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Creating a tournament with `createdAt` set to a backdated client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
