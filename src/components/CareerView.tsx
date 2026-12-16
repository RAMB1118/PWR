import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { LogOut, UserCheck, Database, Sliders } from 'lucide-react';
import type { MatchRecord, PlayerPlatform, PlayerProfile, PlayerRegion } from '../types';
import { updatePlayerProfile } from '../services/leagueService';
import { formatDiff, formatWinPct, getEloTier } from '../utils/elo';

interface CareerViewProps {
  user: User | null;
  myProfile: PlayerProfile | null;
  matches: MatchRecord[];
  isAdmin: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSeedDemo: () => void;
  onOpenCustomizer: () => void;
  seeding: boolean;
  demoSeeded: boolean;
}

export const CareerView: React.FC<CareerViewProps> = ({
  user,
  myProfile,
  matches,
  isAdmin,
  onSignIn,
  onSignOut,
  onSeedDemo,
  onOpenCustomizer,
  seeding,
  demoSeeded,
}) => {
  const [gamertag, setGamertag] = useState(myProfile?.gamertag || '');
  const [platform, setPlatform] = useState<PlayerPlatform>(myProfile?.platform || 'PS5');
  const [buildArchetype, setBuildArchetype] = useState(
    myProfile?.buildArchetype || 'Striker · 92 OVR'
  );
  const [region, setRegion] = useState<PlayerRegion>(myProfile?.region || 'NA-East');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (myProfile) {
      setGamertag(myProfile.gamertag);
      setPlatform(myProfile.platform);
      setBuildArchetype(myProfile.buildArchetype);
      setRegion(myProfile.region);
    }
  }, [myProfile?.uid, myProfile?.gamertag, myProfile?.platform, myProfile?.buildArchetype, myProfile?.region]);

  if (!user || !myProfile) {
    return (
      <section className="max-w-3xl mx-auto px-6 py-16">
        <div className="rounded-xl border border-white/10 bg-[#12151B] p-10 text-center space-y-5">
          <UserCheck className="w-10 h-10 text-red-500 mx-auto" />
          <h2 className="font-display text-3xl font-bold text-white">
            Sign In to Build Your WWE 2K Superstar Card
          </h2>
          <p className="text-sm text-gray-400 max-w-md mx-auto">
            Connect with Google to customize your gamertag, wrestling style, and console platform, enter title tournaments, and track your Elo career record.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors whitespace-nowrap"
          >
            Sign In with Google
          </button>
        </div>
      </section>
    );
  }

  const myMatches = matches.filter(
    (m) => m.hostId === myProfile.uid || m.opponentId === myProfile.uid
  );
  const totalGames = myProfile.wins + myProfile.losses;

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!myProfile) return;
    setSaving(true);
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      await updatePlayerProfile(myProfile.uid, {
        gamertag,
        platform,
        buildArchetype,
        region,
      });
      setSavedMsg('Superstar profile updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-white">
            My Superstar &amp; Career Record
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            {getEloTier(myProfile.elo)} · {myProfile.platform} · {myProfile.region}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenCustomizer}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-white text-[#090B0E] hover:bg-gray-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Site Customizer Studio</span>
            </button>
          )}
          {!demoSeeded && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedDemo}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-white/15 hover:border-white/30 text-gray-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Seeding...' : isAdmin ? 'Seed WWE 2K Showcase' : 'Add Sample Event'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-white/15 hover:border-white/30 text-gray-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Career Stat Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 border border-white/10 bg-[#12151B] rounded-xl divide-y md:divide-y-0 md:divide-x divide-white/10">
        <div className="p-5">
          <p className="text-xs text-gray-400">Elo Rating</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
            {myProfile.elo}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-gray-400">Record</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {myProfile.wins}-{myProfile.losses}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-gray-400">Win Percentage</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatWinPct(myProfile.wins, myProfile.losses)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-gray-400">Falls Differential</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {formatDiff(myProfile.pointsFor, myProfile.pointsAgainst, totalGames)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-gray-400">Active Streak</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
            {myProfile.streak > 0
              ? `W${myProfile.streak}`
              : myProfile.streak < 0
              ? `L${Math.abs(myProfile.streak)}`
              : '0'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Edit Superstar Card */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 rounded-xl border border-white/10 bg-[#12151B] p-6 space-y-4"
        >
          <h3 className="font-display text-2xl font-bold text-white">
            Edit Superstar Card
          </h3>

          {errorMsg && (
            <p className="text-xs text-red-300 bg-red-950/30 border border-red-500/30 rounded-lg p-3">
              {errorMsg}
            </p>
          )}
          {savedMsg && (
            <p className="text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-500/30 rounded-lg p-3">
              {savedMsg}
            </p>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">
              2K Gamertag / PSN / Xbox ID
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={24}
              value={gamertag}
              onChange={(e) => setGamertag(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">
              Wrestling Class / Main Superstar
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={40}
              value={buildArchetype}
              onChange={(e) => setBuildArchetype(e.target.value)}
              placeholder="e.g. Striker · 92 OVR"
              className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Primary Platform
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as PlayerPlatform)}
                className="w-full px-3 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
              >
                <option value="PS5">PS5</option>
                <option value="Xbox Series X">Xbox Series X</option>
                <option value="PC">PC</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Server Region
              </label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as PlayerRegion)}
                className="w-full px-3 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
              >
                <option value="NA-East">NA-East</option>
                <option value="NA-West">NA-West</option>
                <option value="EU">EU</option>
                <option value="APAC">APAC</option>
              </select>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg transition-colors"
            >
              {saving ? 'Saving...' : 'Save Superstar Card'}
            </button>
          </div>
        </form>

        {/* Personal Match History */}
        <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#12151B] p-6 space-y-4">
          <h3 className="font-display text-2xl font-bold text-white">
            Your Bout History
          </h3>
          {myMatches.length === 0 ? (
            <p className="text-sm text-gray-400">
              You have not wrestled any ranked or tournament bouts yet. Open the Match Card tab to accept or issue a challenge.
            </p>
          ) : (
            <div className="divide-y divide-white/10 border border-white/10 rounded-lg">
              {myMatches.slice(0, 10).map((m) => {
                const isHost = m.hostId === myProfile.uid;
                const oppName = isHost ? m.opponentGamertag || 'Open' : m.hostGamertag;
                const myScore = isHost ? m.hostScore : m.opponentScore;
                const oppScore = isHost ? m.opponentScore : m.hostScore;
                const won = m.winnerId === myProfile.uid;

                return (
                  <div
                    key={m.id}
                    className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">
                        vs {oppName}
                      </p>
                      <p className="text-xs text-gray-400">
                        {m.mode} · {m.roundLabel}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      {m.status === 'completed' ? (
                        <span className={won ? 'text-emerald-400 font-semibold' : 'text-red-400'}>
                          {won ? 'W' : 'L'} {myScore}-{oppScore}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400 capitalize">
                          {m.status.replace('_', ' ')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
