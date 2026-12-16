/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Evaluates all 12 adversarial payloads against the Eight Pillars invariants.
 */

export interface AdversarialPayloadCase {
  name: string;
  path: string;
  auth: { uid: string; token: { email_verified: boolean } };
  op: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: AdversarialPayloadCase[] = [
  {
    name: '01_unverified_email_match_create',
    path: '/matches/m_unverified',
    auth: { uid: 'u1', token: { email_verified: false } },
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02_player_identity_spoof',
    path: '/players/victim_uid',
    auth: { uid: 'attacker_uid', token: { email_verified: true } },
    op: 'create',
    payload: { uid: 'victim_uid', gamertag: 'Spoofer', elo: 1200, wins: 0, losses: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03_player_stat_inflation',
    path: '/players/attacker_uid',
    auth: { uid: 'attacker_uid', token: { email_verified: true } },
    op: 'create',
    payload: { uid: 'attacker_uid', gamertag: 'Cheater', elo: 3000, wins: 99, losses: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04_shadow_field_injection',
    path: '/players/attacker_uid',
    auth: { uid: 'attacker_uid', token: { email_verified: true } },
    op: 'update',
    payload: { gamertag: 'ValidTag', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05_pii_blanket_read',
    path: '/userPrivate/victim_uid',
    auth: { uid: 'attacker_uid', token: { email_verified: true } },
    op: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06_id_poisoning',
    path: '/matches/invalid$id!with@chars',
    auth: { uid: 'u1', token: { email_verified: true } },
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07_orphan_tournament_registration',
    path: '/tournaments/missing_tourney/participants/u1',
    auth: { uid: 'u1', token: { email_verified: true } },
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08_non_atomic_tournament_join',
    path: '/tournaments/t1/participants/u1',
    auth: { uid: 'u1', token: { email_verified: true } },
    op: 'create_without_parent_increment',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09_self_confirm_match_score',
    path: '/matches/m_active',
    auth: { uid: 'host_uid', token: { email_verified: true } },
    op: 'update',
    payload: {
      hostScore: 88,
      opponentScore: 60,
      reportedBy: 'host_uid',
      winnerId: 'host_uid',
      status: 'completed',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10_terminal_state_mutation',
    path: '/matches/m_completed',
    auth: { uid: 'host_uid', token: { email_verified: true } },
    op: 'update',
    payload: { hostScore: 999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11_replay_stat_farming',
    path: '/players/u1',
    auth: { uid: 'u1', token: { email_verified: true } },
    op: 'update',
    payload: { elo: 1400, wins: 2, lastMatchId: 'already_counted_match' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12_client_timestamp_forgery',
    path: '/tournaments/t_backdated',
    auth: { uid: 'u1', token: { email_verified: true } },
    op: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];

export function verifyDirtyDozenDefinitions(): boolean {
  return (
    DIRTY_DOZEN_PAYLOADS.length === 12 &&
    DIRTY_DOZEN_PAYLOADS.every((item) => item.expected === 'PERMISSION_DENIED')
  );
}
