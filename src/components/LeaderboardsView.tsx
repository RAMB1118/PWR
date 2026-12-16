import React, { useMemo, useState } from 'react';
import { Search, Award } from 'lucide-react';
import type { PlayerPlatform, PlayerProfile, PlayerRegion, Tournament } from '../types';
import { formatDiff, formatWinPct, getEloTier } from '../utils/elo';

interface LeaderboardsViewProps {
  players: PlayerProfile[];
  tournaments: Tournament[];
  loading: boolean;
  myUid?: string;
}

type SortKey = 'elo' | 'wins' | 'falls';

export const LeaderboardsView: React.FC<LeaderboardsViewProps> = ({
  players,
  tournaments,
  loading,
  myUid,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | PlayerPlatform>('all');
  const [regionFilter, setRegionFilter] = useState<'all' | PlayerRegion>('all');
  const [sortBy, setSortBy] = useState<SortKey>('elo');

  const championshipCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of tournaments) {
      if (t.status === 'completed' && t.championId) {
        map[t.championId] = (map[t.championId] || 0) + 1;
      }
    }
    return map;
  }, [tournaments]);

  const sortedPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return players
      .filter((p) => {
        if (platformFilter !== 'all' && p.platform !== platformFilter) return false;
        if (regionFilter !== 'all' && p.region !== regionFilter) return false;
        if (
          q &&
          !p.gamertag.toLowerCase().includes(q) &&
          !p.buildArchetype.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'wins') {
          if (b.wins !== a.wins) return b.wins - a.wins;
          return b.elo - a.elo;
        }
        if (sortBy === 'falls') {
          return b.pointsFor - a.pointsFor;
        }
        return b.elo - a.elo;
      });
  }, [players, searchQuery, platformFilter, regionFilter, sortBy]);

  const topThree = sortedPlayers.slice(0, 3);

  return (
    <section className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-white">
            WWE 2K Power Rankings
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Official division standings ranked by verified Elo rating, match record, and championship titles.
          </p>
        </div>

        {/* Search + Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search superstar or style..."
              className="pl-9 pr-3 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white placeholder:text-gray-500 focus:outline-none focus:border-red-500 w-56"
            />
          </div>

          <select
            aria-label="Filter by platform"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | PlayerPlatform)}
            className="px-3 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
          >
            <option value="all">All Platforms</option>
            <option value="PS5">PS5</option>
            <option value="Xbox Series X">Xbox Series X</option>
            <option value="PC">PC</option>
          </select>

          <select
            aria-label="Filter by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value as 'all' | PlayerRegion)}
            className="px-3 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
          >
            <option value="all">All Regions</option>
            <option value="NA-East">NA-East</option>
            <option value="NA-West">NA-West</option>
            <option value="EU">EU</option>
            <option value="APAC">APAC</option>
          </select>

          <div className="flex items-center gap-1 p-1 bg-[#12151B] border border-white/10 rounded-lg">
            {(
              [
                { id: 'elo', label: 'Elo' },
                { id: 'wins', label: 'Wins' },
                { id: 'falls', label: 'Falls' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  sortBy === opt.id
                    ? 'bg-red-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top 3 Podium Strip */}
      {!loading && topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {topThree.map((p, idx) => {
            const totalGames = p.wins + p.losses;
            const titles = Math.max(p.tournamentsWon, championshipCounts[p.uid] || 0);
            return (
              <div
                key={p.id}
                className="rounded-xl border border-white/10 bg-[#12151B] p-5 flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-amber-400">
                    {idx === 0 ? 'World Champion · #1' : `Contender #${idx + 1}`} · {getEloTier(p.elo)}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-white truncate">
                    {p.gamertag}
                  </h3>
                  <p className="text-xs text-gray-400 truncate mt-0.5">
                    {p.buildArchetype} · {p.platform}
                  </p>
                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-4 text-xs text-gray-300 font-mono tabular-nums">
                    <span>
                      {p.wins}W-{p.losses}L
                    </span>
                    <span>{formatWinPct(p.wins, p.losses)} PCT</span>
                    <span>{formatDiff(p.pointsFor, p.pointsAgainst, totalGames)} FALLS</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-3xl font-semibold text-white tabular-nums">
                    {p.elo}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Elo Rating</p>
                  {titles > 0 && (
                    <p className="mt-3 inline-flex items-center gap-1 text-xs text-amber-400 font-mono tabular-nums">
                      <Award className="w-3.5 h-3.5" />
                      <span>{titles}x Title</span>
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Standings Table */}
      <div className="rounded-xl border border-white/10 bg-[#12151B] overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 rounded bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : sortedPlayers.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-400">
            No ranked competitors match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-xs text-gray-400 font-medium">
                  <th className="py-3.5 px-5 w-16">Rank</th>
                  <th className="py-3.5 px-4">Competitor</th>
                  <th className="py-3.5 px-4">Class &amp; Region</th>
                  <th className="py-3.5 px-4">Platform</th>
                  <th className="py-3.5 px-4 text-right">W - L</th>
                  <th className="py-3.5 px-4 text-right">Win %</th>
                  <th className="py-3.5 px-4 text-right">Falls</th>
                  <th className="py-3.5 px-4 text-right">Diff</th>
                  <th className="py-3.5 px-4 text-right">Streak</th>
                  <th className="py-3.5 px-5 text-right">Elo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm">
                {sortedPlayers.map((p, idx) => {
                  const games = p.wins + p.losses;
                  const isMe = myUid === p.uid;
                  const streakText =
                    p.streak > 0 ? `W${p.streak}` : p.streak < 0 ? `L${Math.abs(p.streak)}` : '—';

                  return (
                    <tr
                      key={p.id}
                      className={`h-11 transition-colors ${
                        isMe ? 'bg-red-950/20' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="py-3 px-5 font-mono text-xs text-gray-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-white">
                          {p.gamertag}
                          {isMe && (
                            <span className="ml-2 text-xs text-amber-400 font-normal">
                              (You)
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-xs ${
                            p.elo >= 2500 ? 'text-amber-400 font-semibold' : 'text-gray-500'
                          }`}
                        >
                          {getEloTier(p.elo)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-300">
                        <div>{p.buildArchetype}</div>
                        <div className="text-gray-500">{p.region}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-300">{p.platform}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-gray-200">
                        {p.wins}-{p.losses}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-gray-300">
                        {formatWinPct(p.wins, p.losses)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-gray-300">
                        {p.pointsFor}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-gray-300">
                        {formatDiff(p.pointsFor, p.pointsAgainst, games)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums text-xs ${
                          p.streak > 0
                            ? 'text-emerald-400'
                            : p.streak < 0
                            ? 'text-red-400'
                            : 'text-gray-500'
                        }`}
                      >
                        {streakText}
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-semibold tabular-nums text-white">
                        {p.elo}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
