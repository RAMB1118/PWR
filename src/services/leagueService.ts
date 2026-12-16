import {
  collection,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ADMIN_EMAIL,
  DEFAULT_SITE_CONFIG,
  type GameMode,
  type MatchRecord,
  type MatchStipulation,
  type PlatformChoice,
  type PlayerPlatform,
  type PlayerProfile,
  type PlayerRegion,
  type SiteConfig,
  type Tournament,
  type TournamentParticipant,
} from '../types';
import { calculateEloDelta } from '../utils/elo';

const GAMERTAG_REGEX = /^[a-zA-Z0-9_\- ]+$/;

export function sanitizeGamertag(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 24);
  if (cleaned.length >= 2) return cleaned;
  return 'Superstar2K';
}

export function validateGamertag(tag: string): string | null {
  const trimmed = tag.trim();
  if (trimmed.length < 2 || trimmed.length > 24) {
    return 'Gamertag must be between 2 and 24 characters.';
  }
  if (!GAMERTAG_REGEX.test(trimmed)) {
    return 'Gamertag can only use letters, numbers, spaces, hyphens, and underscores.';
  }
  return null;
}

export function isUserAdmin(user: User | null): boolean {
  if (!user) return false;
  return user.email === ADMIN_EMAIL && user.emailVerified;
}

export async function ensurePlayerAccount(user: User): Promise<PlayerProfile> {
  const playerRef = doc(db, 'players', user.uid);
  const privateRef = doc(db, 'userPrivate', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(playerRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `players/${user.uid}`);
  }

  if (existingSnap.exists()) {
    try {
      const privSnap = await getDoc(privateRef);
      if (!privSnap.exists()) {
        await setDoc(privateRef, {
          uid: user.uid,
          email: (user.email || 'competitor@ringside2k.gg').slice(0, 254),
          notifyMatches: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `userPrivate/${user.uid}`);
    }

    const existingData = existingSnap.data() as Omit<PlayerProfile, 'id'>;
    if (isUserAdmin(user) && existingData.elo < 2500) {
      try {
        await updateDoc(playerRef, {
          elo: 4000,
          updatedAt: serverTimestamp(),
        });
        return { id: existingSnap.id, ...existingData, elo: 4000 };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `players/${user.uid}`);
      }
    }

    return { id: existingSnap.id, ...existingData };
  }

  const admin = isUserAdmin(user);
  const defaultTag = sanitizeGamertag(user.displayName || user.email?.split('@')[0] || 'Superstar2K');
  const startingElo = admin ? 4000 : 1200;
  const startingBuild = admin ? 'God Rank · 99 OVR' : 'Striker · 92 OVR';

  const batch = writeBatch(db);
  batch.set(playerRef, {
    uid: user.uid,
    gamertag: defaultTag,
    platform: 'PS5' as PlayerPlatform,
    buildArchetype: startingBuild,
    region: 'NA-East' as PlayerRegion,
    elo: startingElo,
    wins: 0,
    losses: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    streak: 0,
    tournamentsWon: 0,
    visibility: 'public',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(privateRef, {
    uid: user.uid,
    email: (user.email || 'competitor@ringside2k.gg').slice(0, 254),
    notifyMatches: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `players/${user.uid}`);
  }

  return {
    id: user.uid,
    uid: user.uid,
    gamertag: defaultTag,
    platform: 'PS5',
    buildArchetype: startingBuild,
    region: 'NA-East',
    elo: startingElo,
    wins: 0,
    losses: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    streak: 0,
    tournamentsWon: 0,
    visibility: 'public',
  };
}

export async function updatePlayerProfile(
  uid: string,
  input: {
    gamertag: string;
    platform: PlayerPlatform;
    buildArchetype: string;
    region: PlayerRegion;
  }
): Promise<void> {
  const err = validateGamertag(input.gamertag);
  if (err) throw new Error(err);

  const build = input.buildArchetype.trim().slice(0, 40);
  if (build.length < 2) throw new Error('Wrestling style / Superstar must be at least 2 characters.');

  try {
    await updateDoc(doc(db, 'players', uid), {
      gamertag: input.gamertag.trim(),
      platform: input.platform,
      buildArchetype: build,
      region: input.region,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${uid}`);
  }
}

export async function createTournament(
  organizer: PlayerProfile,
  input: {
    title: string;
    mode: GameMode;
    platform: PlatformChoice;
    maxPlayers: 4 | 8 | 16;
    prizeLabel: string;
    entryLabel: string;
    startsAtLabel: string;
    rulesSummary: string;
  }
): Promise<string> {
  const id = `trn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'tournaments', id);

  try {
    await setDoc(ref, {
      organizerId: organizer.uid,
      organizerGamertag: organizer.gamertag,
      title: input.title.trim().slice(0, 64),
      mode: input.mode,
      platform: input.platform,
      format: 'Single Elimination',
      maxPlayers: input.maxPlayers,
      participantCount: 0,
      prizeLabel: input.prizeLabel.trim().slice(0, 40),
      entryLabel: input.entryLabel.trim().slice(0, 32),
      startsAtLabel: input.startsAtLabel.trim().slice(0, 40),
      rulesSummary: input.rulesSummary.trim().slice(0, 300),
      status: 'registration',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tournaments/${id}`);
  }
}

export async function joinTournament(
  tournament: Tournament,
  player: PlayerProfile
): Promise<void> {
  if (tournament.status !== 'registration') {
    throw new Error('Registration is closed for this tournament.');
  }
  if (tournament.participantCount >= tournament.maxPlayers) {
    throw new Error('This tournament bracket is already full.');
  }

  const tournamentRef = doc(db, 'tournaments', tournament.id);
  const participantRef = doc(db, 'tournaments', tournament.id, 'participants', player.uid);

  const batch = writeBatch(db);
  batch.set(participantRef, {
    uid: player.uid,
    tournamentId: tournament.id,
    gamertag: player.gamertag,
    platform: player.platform,
    eloAtJoin: player.elo,
    seed: tournament.participantCount + 1,
    visibility: 'public',
    joinedAt: serverTimestamp(),
  });
  batch.update(tournamentRef, {
    participantCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `tournaments/${tournament.id}/participants/${player.uid}`
    );
  }
}

export async function startTournamentBracket(
  tournament: Tournament,
  participants: TournamentParticipant[]
): Promise<void> {
  if (participants.length < 2) {
    throw new Error('At least 2 registered superstars are required to generate the bracket.');
  }

  const sorted = [...participants].sort((a, b) => b.eloAtJoin - a.eloAtJoin);
  const batch = writeBatch(db);

  batch.update(doc(db, 'tournaments', tournament.id), {
    status: 'in_progress',
    updatedAt: serverTimestamp(),
  });

  const pairCount = Math.floor(sorted.length / 2);
  const roundLabel =
    sorted.length <= 2 ? 'Main Event Finals' : sorted.length <= 4 ? 'Semifinals' : 'Quarterfinals';

  for (let i = 0; i < pairCount; i++) {
    const host = sorted[i];
    const opp = sorted[sorted.length - 1 - i];
    const matchId = `m_${tournament.id}_r1_${i + 1}_${Date.now().toString(36)}`;
    batch.set(doc(db, 'matches', matchId), {
      hostId: host.uid,
      hostGamertag: host.gamertag,
      opponentId: opp.uid,
      opponentGamertag: opp.gamertag,
      tournamentId: tournament.id,
      tournamentTitle: tournament.title,
      roundLabel,
      bracketSlot: i + 1,
      mode: tournament.mode,
      platform: tournament.platform,
      quarterLength: tournament.mode === 'Extreme Rules' ? 'No DQ' : 'Standard 1-Fall',
      hostScore: 0,
      opponentScore: 0,
      status: 'in_progress',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tournaments/${tournament.id}`);
  }
}

export async function completeTournament(
  tournamentId: string,
  championId: string,
  championGamertag: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'tournaments', tournamentId), {
      status: 'completed',
      championId,
      championGamertag,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tournaments/${tournamentId}`);
  }
}

export async function createOpenMatch(
  host: PlayerProfile,
  input: {
    mode: GameMode;
    platform: PlatformChoice;
    quarterLength: MatchStipulation;
  }
): Promise<string> {
  const id = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'matches', id), {
      hostId: host.uid,
      hostGamertag: host.gamertag,
      roundLabel: 'Ranked Bout',
      mode: input.mode,
      platform: input.platform,
      quarterLength: input.quarterLength,
      hostScore: 0,
      opponentScore: 0,
      status: 'open',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `matches/${id}`);
  }
}

export async function joinOpenMatch(match: MatchRecord, player: PlayerProfile): Promise<void> {
  if (match.hostId === player.uid) {
    throw new Error('You cannot accept your own open challenge.');
  }
  try {
    await updateDoc(doc(db, 'matches', match.id), {
      opponentId: player.uid,
      opponentGamertag: player.gamertag,
      status: 'in_progress',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${match.id}`);
  }
}

export async function cancelOpenMatch(matchId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'matches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `matches/${matchId}`);
  }
}

export async function reportMatchScore(
  match: MatchRecord,
  reporterUid: string,
  hostScore: number,
  opponentScore: number
): Promise<void> {
  if (!match.opponentId) {
    throw new Error('An opponent must join before reporting a match finish.');
  }
  if (hostScore === opponentScore) {
    throw new Error('Draws are not permitted. Enter the winning falls count (e.g. 1-0 or 2-1).');
  }
  if (hostScore < 0 || hostScore > 50 || opponentScore < 0 || opponentScore > 50) {
    throw new Error('Falls count must be between 0 and 50.');
  }

  const winnerId = hostScore > opponentScore ? match.hostId : match.opponentId;

  try {
    await updateDoc(doc(db, 'matches', match.id), {
      hostScore,
      opponentScore,
      reportedBy: reporterUid,
      winnerId,
      status: 'pending_confirm',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${match.id}`);
  }
}

export async function confirmMatchScore(
  match: MatchRecord,
  hostPlayer: PlayerProfile | undefined,
  opponentPlayer: PlayerProfile | undefined
): Promise<void> {
  if (!match.opponentId || !match.winnerId) {
    throw new Error('Match lacks verified competitors.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'matches', match.id), {
    status: 'completed',
    updatedAt: serverTimestamp(),
  });

  if (hostPlayer && opponentPlayer) {
    const hostWon = match.winnerId === hostPlayer.uid;
    const winnerElo = hostWon ? hostPlayer.elo : opponentPlayer.elo;
    const loserElo = hostWon ? opponentPlayer.elo : hostPlayer.elo;
    const delta = calculateEloDelta(winnerElo, loserElo);

    const newHostElo = Math.max(100, hostPlayer.elo + (hostWon ? delta : -delta));
    const newOppElo = Math.max(100, opponentPlayer.elo + (hostWon ? -delta : delta));

    const hostStreak = hostWon
      ? hostPlayer.streak >= 0
        ? hostPlayer.streak + 1
        : 1
      : hostPlayer.streak <= 0
      ? hostPlayer.streak - 1
      : -1;

    const oppStreak = !hostWon
      ? opponentPlayer.streak >= 0
        ? opponentPlayer.streak + 1
        : 1
      : opponentPlayer.streak <= 0
      ? opponentPlayer.streak - 1
      : -1;

    batch.update(doc(db, 'players', hostPlayer.uid), {
      elo: newHostElo,
      wins: hostPlayer.wins + (hostWon ? 1 : 0),
      losses: hostPlayer.losses + (hostWon ? 0 : 1),
      pointsFor: hostPlayer.pointsFor + match.hostScore,
      pointsAgainst: hostPlayer.pointsAgainst + match.opponentScore,
      streak: hostStreak,
      lastMatchId: match.id,
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'players', opponentPlayer.uid), {
      elo: newOppElo,
      wins: opponentPlayer.wins + (hostWon ? 0 : 1),
      losses: opponentPlayer.losses + (hostWon ? 1 : 0),
      pointsFor: opponentPlayer.pointsFor + match.opponentScore,
      pointsAgainst: opponentPlayer.pointsAgainst + match.hostScore,
      streak: oppStreak,
      lastMatchId: match.id,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `matches/${match.id}`);
  }
}

export async function disputeMatchScore(matchId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      status: 'disputed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function adminResolveMatch(
  match: MatchRecord,
  hostScore: number,
  opponentScore: number,
  hostPlayer: PlayerProfile | undefined,
  opponentPlayer: PlayerProfile | undefined
): Promise<void> {
  if (!match.opponentId) throw new Error('Opponent missing.');
  if (hostScore === opponentScore) throw new Error('Falls cannot tie.');

  const winnerId = hostScore > opponentScore ? match.hostId : match.opponentId;
  const batch = writeBatch(db);
  batch.update(doc(db, 'matches', match.id), {
    hostScore,
    opponentScore,
    winnerId,
    status: 'completed',
    updatedAt: serverTimestamp(),
  });

  if (hostPlayer && opponentPlayer) {
    const hostWon = winnerId === hostPlayer.uid;
    const delta = calculateEloDelta(
      hostWon ? hostPlayer.elo : opponentPlayer.elo,
      hostWon ? opponentPlayer.elo : hostPlayer.elo
    );
    batch.update(doc(db, 'players', hostPlayer.uid), {
      elo: Math.max(100, hostPlayer.elo + (hostWon ? delta : -delta)),
      wins: hostPlayer.wins + (hostWon ? 1 : 0),
      losses: hostPlayer.losses + (hostWon ? 0 : 1),
      pointsFor: hostPlayer.pointsFor + hostScore,
      pointsAgainst: hostPlayer.pointsAgainst + opponentScore,
      streak: hostWon ? Math.max(1, hostPlayer.streak + 1) : Math.min(-1, hostPlayer.streak - 1),
      lastMatchId: match.id,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'players', opponentPlayer.uid), {
      elo: Math.max(100, opponentPlayer.elo + (hostWon ? -delta : delta)),
      wins: opponentPlayer.wins + (hostWon ? 0 : 1),
      losses: opponentPlayer.losses + (hostWon ? 1 : 0),
      pointsFor: opponentPlayer.pointsFor + opponentScore,
      pointsAgainst: opponentPlayer.pointsAgainst + hostScore,
      streak: !hostWon ? Math.max(1, opponentPlayer.streak + 1) : Math.min(-1, opponentPlayer.streak - 1),
      lastMatchId: match.id,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `matches/${match.id}`);
  }
}

export async function seedDemoLeague(user: User, myProfile: PlayerProfile): Promise<boolean> {
  const sentinelRef = doc(db, 'leagueMeta', 'seed_wwe_v1');
  try {
    const sentinel = await getDoc(sentinelRef);
    if (sentinel.exists()) return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'leagueMeta/seed_wwe_v1');
  }

  const admin = isUserAdmin(user);
  const batch = writeBatch(db);
  batch.set(sentinelRef, {
    seededBy: user.uid,
    seededAt: serverTimestamp(),
  });

  if (admin) {
    const demoPlayers = [
      {
        uid: 'wwe_seed_apex',
        gamertag: 'ApexPhenom99',
        platform: 'PS5',
        buildArchetype: 'Striker · 95 OVR',
        region: 'NA-East',
        elo: 1654,
        wins: 27,
        losses: 5,
        pointsFor: 34,
        pointsAgainst: 9,
        streak: 6,
        tournamentsWon: 3,
      },
      {
        uid: 'wwe_seed_general',
        gamertag: 'RingGeneral_DC',
        platform: 'Xbox Series X',
        buildArchetype: 'Technician · 93 OVR',
        region: 'NA-East',
        elo: 1590,
        wins: 22,
        losses: 8,
        pointsFor: 28,
        pointsAgainst: 13,
        streak: 3,
        tournamentsWon: 2,
      },
      {
        uid: 'wwe_seed_skyking',
        gamertag: 'SkyKing_Lucha',
        platform: 'PS5',
        buildArchetype: 'High Flyer · 91 OVR',
        region: 'NA-West',
        elo: 1515,
        wins: 18,
        losses: 9,
        pointsFor: 23,
        pointsAgainst: 15,
        streak: -1,
        tournamentsWon: 1,
      },
      {
        uid: 'wwe_seed_titan',
        gamertag: 'IronTitan_UK',
        platform: 'PC',
        buildArchetype: 'Powerhouse · 90 OVR',
        region: 'EU',
        elo: 1452,
        wins: 14,
        losses: 10,
        pointsFor: 19,
        pointsAgainst: 16,
        streak: 2,
        tournamentsWon: 0,
      },
    ];

    for (const p of demoPlayers) {
      batch.set(doc(db, 'players', p.uid), {
        ...p,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'tournaments', 'trn_kotr_championship'), {
      organizerId: user.uid,
      organizerGamertag: myProfile.gamertag,
      title: 'King of the Ring World Championship',
      mode: '1v1 Singles',
      platform: 'Crossplay',
      format: 'Single Elimination',
      maxPlayers: 8,
      participantCount: 4,
      prizeLabel: 'World Heavyweight Belt',
      entryLabel: 'Free Entry',
      startsAtLabel: 'Tonight · 8:00 PM EST',
      rulesSummary: 'Legend difficulty · Pinfall or Submission only · No Paybacks · Custom CAWs up to 95 OVR.',
      status: 'in_progress',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'tournaments', 'trn_ladder_classic'), {
      organizerId: user.uid,
      organizerGamertag: myProfile.gamertag,
      title: 'Sunday Night Ladder Classic',
      mode: 'Ladder Match',
      platform: 'Crossplay',
      format: 'Single Elimination',
      maxPlayers: 8,
      participantCount: 0,
      prizeLabel: 'MITB Championship Contract',
      entryLabel: 'Free Entry',
      startsAtLabel: 'Sun · 7:00 PM EST',
      rulesSummary: 'Legend difficulty · Briefcase retrieval · Weapons allowed · No ring-out cheese.',
      status: 'registration',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'matches', 'm_wwe_semi_1'), {
      hostId: 'wwe_seed_apex',
      hostGamertag: 'ApexPhenom99',
      opponentId: 'wwe_seed_titan',
      opponentGamertag: 'IronTitan_UK',
      tournamentId: 'trn_kotr_championship',
      tournamentTitle: 'King of the Ring World Championship',
      roundLabel: 'Semifinals',
      bracketSlot: 1,
      mode: '1v1 Singles',
      platform: 'Crossplay',
      quarterLength: 'Standard 1-Fall',
      hostScore: 1,
      opponentScore: 0,
      reportedBy: 'wwe_seed_apex',
      winnerId: 'wwe_seed_apex',
      status: 'completed',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'matches', 'm_wwe_semi_2'), {
      hostId: 'wwe_seed_general',
      hostGamertag: 'RingGeneral_DC',
      opponentId: 'wwe_seed_skyking',
      opponentGamertag: 'SkyKing_Lucha',
      tournamentId: 'trn_kotr_championship',
      tournamentTitle: 'King of the Ring World Championship',
      roundLabel: 'Semifinals',
      bracketSlot: 2,
      mode: '1v1 Singles',
      platform: 'Crossplay',
      quarterLength: 'Standard 1-Fall',
      hostScore: 0,
      opponentScore: 0,
      status: 'in_progress',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'matches', 'm_wwe_open_cage'), {
      hostId: 'wwe_seed_skyking',
      hostGamertag: 'SkyKing_Lucha',
      roundLabel: 'Ranked Steel Cage',
      mode: 'Steel Cage',
      platform: 'Crossplay',
      quarterLength: 'Standard 1-Fall',
      hostScore: 0,
      opponentScore: 0,
      status: 'open',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(db, 'tournaments', `trn_wwe_open_${Date.now()}`), {
      organizerId: user.uid,
      organizerGamertag: myProfile.gamertag,
      title: 'Friday Night Ranked Singles Cup',
      mode: '1v1 Singles',
      platform: 'Crossplay',
      format: 'Single Elimination',
      maxPlayers: 8,
      participantCount: 0,
      prizeLabel: 'Intercontinental Title Shot',
      entryLabel: 'Free Entry',
      startsAtLabel: 'Tonight · 9:00 PM EST',
      rulesSummary: 'Legend difficulty · Pinfall or Submission · Single elimination.',
      status: 'registration',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'matches', `m_wwe_open_${Date.now()}`), {
      hostId: user.uid,
      hostGamertag: myProfile.gamertag,
      roundLabel: 'Ranked Bout',
      mode: '1v1 Singles',
      platform: 'Crossplay',
      quarterLength: 'Standard 1-Fall',
      hostScore: 0,
      opponentScore: 0,
      status: 'open',
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'leagueMeta/seed_wwe_v1');
  }
}

export function formatTimestamp(ts?: Timestamp): string {
  if (!ts) return 'Just now';
  try {
    return ts.toDate().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Just now';
  }
}

export async function saveSiteConfig(adminUid: string, draft: SiteConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'siteConfig', 'main'), {
      brandName: draft.brandName.trim().slice(0, 24) || DEFAULT_SITE_CONFIG.brandName,
      brandFullName: draft.brandFullName.trim().slice(0, 64) || DEFAULT_SITE_CONFIG.brandFullName,
      accentTheme: draft.accentTheme,
      announcementText: draft.announcementText.trim().slice(0, 160),
      heroKicker: draft.heroKicker.trim().slice(0, 100) || DEFAULT_SITE_CONFIG.heroKicker,
      heroTitle: draft.heroTitle.trim().slice(0, 120) || DEFAULT_SITE_CONFIG.heroTitle,
      heroSubtitle: draft.heroSubtitle.trim().slice(0, 280) || DEFAULT_SITE_CONFIG.heroSubtitle,
      heroCtaSignedIn: draft.heroCtaSignedIn.trim().slice(0, 40) || DEFAULT_SITE_CONFIG.heroCtaSignedIn,
      heroCtaSignedOut: draft.heroCtaSignedOut.trim().slice(0, 40) || DEFAULT_SITE_CONFIG.heroCtaSignedOut,
      heroBannerCaption: draft.heroBannerCaption.trim().slice(0, 80) || DEFAULT_SITE_CONFIG.heroBannerCaption,
      heroBannerTitle: draft.heroBannerTitle.trim().slice(0, 80) || DEFAULT_SITE_CONFIG.heroBannerTitle,
      heroImageUrl: draft.heroImageUrl.trim().slice(0, 500),
      navTournamentsLabel: draft.navTournamentsLabel.trim().slice(0, 24) || DEFAULT_SITE_CONFIG.navTournamentsLabel,
      navMatchesLabel: draft.navMatchesLabel.trim().slice(0, 24) || DEFAULT_SITE_CONFIG.navMatchesLabel,
      navRankingsLabel: draft.navRankingsLabel.trim().slice(0, 24) || DEFAULT_SITE_CONFIG.navRankingsLabel,
      navCareerLabel: draft.navCareerLabel.trim().slice(0, 24) || DEFAULT_SITE_CONFIG.navCareerLabel,
      kpiRosterLabel: draft.kpiRosterLabel.trim().slice(0, 32) || DEFAULT_SITE_CONFIG.kpiRosterLabel,
      kpiTournamentsLabel: draft.kpiTournamentsLabel.trim().slice(0, 32) || DEFAULT_SITE_CONFIG.kpiTournamentsLabel,
      kpiMatchesLabel: draft.kpiMatchesLabel.trim().slice(0, 32) || DEFAULT_SITE_CONFIG.kpiMatchesLabel,
      kpiTopEloLabel: draft.kpiTopEloLabel.trim().slice(0, 32) || DEFAULT_SITE_CONFIG.kpiTopEloLabel,
      footerTagline: draft.footerTagline.trim().slice(0, 120) || DEFAULT_SITE_CONFIG.footerTagline,
      visibility: 'public',
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteConfig/main');
  }
}

export async function resetSiteConfig(adminUid: string): Promise<void> {
  await saveSiteConfig(adminUid, DEFAULT_SITE_CONFIG);
}

export async function adminUpdatePlayerStats(
  playerId: string,
  stats: { elo: number; wins: number; losses: number; tournamentsWon: number }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'players', playerId), {
      elo: Math.max(100, Math.min(4000, Math.round(stats.elo))),
      wins: Math.max(0, Math.round(stats.wins)),
      losses: Math.max(0, Math.round(stats.losses)),
      tournamentsWon: Math.max(0, Math.round(stats.tournamentsWon)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${playerId}`);
  }
}

export async function adminDeleteTournament(tournamentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tournaments', tournamentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tournaments/${tournamentId}`);
  }
}

export async function adminDeleteMatch(matchId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'matches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `matches/${matchId}`);
  }
}

