import type { Timestamp } from 'firebase/firestore';

export type GameMode =
  | '1v1 Singles'
  | 'Extreme Rules'
  | 'Steel Cage'
  | 'Hell in a Cell'
  | 'Ladder Match'
  | 'Tag Team 2v2';
export type PlatformChoice = 'Crossplay' | 'PS5' | 'Xbox Series X';
export type PlayerPlatform = 'PS5' | 'Xbox Series X' | 'PC';
export type PlayerRegion = 'NA-East' | 'NA-West' | 'EU' | 'APAC';
export type MatchStipulation =
  | 'Standard 1-Fall'
  | '2-out-of-3 Falls'
  | 'Iron Man 15m'
  | 'No DQ';

export type TournamentStatus = 'registration' | 'in_progress' | 'completed';
export type MatchStatus =
  | 'open'
  | 'in_progress'
  | 'pending_confirm'
  | 'completed'
  | 'disputed'
  | 'cancelled';

export type AccentTheme = 'crimson' | 'gold' | 'cobalt' | 'emerald';

export interface SiteConfig {
  brandName: string;
  brandFullName: string;
  accentTheme: AccentTheme;
  announcementText: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaSignedIn: string;
  heroCtaSignedOut: string;
  heroBannerCaption: string;
  heroBannerTitle: string;
  heroImageUrl: string;
  navTournamentsLabel: string;
  navMatchesLabel: string;
  navRankingsLabel: string;
  navCareerLabel: string;
  kpiRosterLabel: string;
  kpiTournamentsLabel: string;
  kpiMatchesLabel: string;
  kpiTopEloLabel: string;
  footerTagline: string;
  visibility: 'public';
  updatedBy?: string;
  updatedAt?: Timestamp;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandName: 'PWR',
  brandFullName: 'Pro Wrestling Republic',
  accentTheme: 'crimson',
  announcementText: '',
  heroKicker: 'Online WWE 2K League · Championship Brackets & Power Rankings',
  heroTitle: 'Step Inside the Ring, Defend Titles, Top the Power Rankings',
  heroSubtitle:
    'Compete in single-elimination WWE 2K championship brackets, issue open Steel Cage and Extreme Rules challenges, and confirm match finishes to climb the live Elo rankings.',
  heroCtaSignedIn: 'Enter Title Bracket',
  heroCtaSignedOut: 'Sign In to Compete',
  heroBannerCaption: 'Season 1 Championship Circuit · PS5 / Xbox Series X / PC',
  heroBannerTitle: 'Verified Bouts & Championship Brackets',
  heroImageUrl: '/src/assets/images/hero_wwe_arena_1797402370959.jpg',
  navTournamentsLabel: 'Tournaments',
  navMatchesLabel: 'Match Card',
  navRankingsLabel: 'Rankings',
  navCareerLabel: 'My Superstar',
  kpiRosterLabel: 'Active Roster',
  kpiTournamentsLabel: 'Live Tournaments',
  kpiMatchesLabel: 'Verified Bouts',
  kpiTopEloLabel: 'World Champion Elo',
  footerTagline: 'Online WWE 2K Tournaments, Match Cards & Power Rankings',
  visibility: 'public',
};

export interface PlayerProfile {
  id: string;
  uid: string;
  gamertag: string;
  platform: PlayerPlatform;
  buildArchetype: string;
  region: PlayerRegion;
  elo: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  streak: number;
  tournamentsWon: number;
  lastMatchId?: string;
  visibility: 'public';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Tournament {
  id: string;
  organizerId: string;
  organizerGamertag: string;
  title: string;
  mode: GameMode;
  platform: PlatformChoice;
  format: 'Single Elimination';
  maxPlayers: 4 | 8 | 16;
  participantCount: number;
  prizeLabel: string;
  entryLabel: string;
  startsAtLabel: string;
  rulesSummary: string;
  status: TournamentStatus;
  championId?: string;
  championGamertag?: string;
  visibility: 'public';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TournamentParticipant {
  id: string;
  uid: string;
  tournamentId: string;
  gamertag: string;
  platform: PlayerPlatform;
  eloAtJoin: number;
  seed: number;
  visibility: 'public';
  joinedAt?: Timestamp;
}

export interface MatchRecord {
  id: string;
  hostId: string;
  hostGamertag: string;
  opponentId?: string;
  opponentGamertag?: string;
  tournamentId?: string;
  tournamentTitle?: string;
  roundLabel: string;
  bracketSlot?: number;
  mode: GameMode;
  platform: PlatformChoice;
  quarterLength: MatchStipulation;
  hostScore: number;
  opponentScore: number;
  reportedBy?: string;
  winnerId?: string;
  status: MatchStatus;
  visibility: 'public';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const ADMIN_EMAIL = 'cjonblock124@gmail.com';
