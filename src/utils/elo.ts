export function calculateEloDelta(winnerElo: number, loserElo: number, kFactor = 32): number {
  const expectedWinner = 1 / (1 + Math.pow(10, (loserElo - winnerElo) / 400));
  const delta = Math.round(kFactor * (1 - expectedWinner));
  return Math.max(8, Math.min(48, delta));
}

export function getEloTier(elo: number): string {
  if (elo >= 2500) return 'God Rank';
  if (elo >= 1600) return 'Main Eventer';
  if (elo >= 1450) return 'World Contender';
  if (elo >= 1300) return 'Mid-Card Champion';
  if (elo >= 1150) return 'Roster Regular';
  return 'NXT Prospect';
}

export function formatWinPct(wins: number, losses: number): string {
  const total = wins + losses;
  if (total === 0) return '.000';
  const pct = wins / total;
  if (pct === 1) return '1.000';
  return pct.toFixed(3).replace(/^0/, '');
}

export function formatDiff(pointsFor: number, pointsAgainst: number, games: number): string {
  if (games === 0) return '0.0';
  const diff = (pointsFor - pointsAgainst) / games;
  return diff >= 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1);
}
