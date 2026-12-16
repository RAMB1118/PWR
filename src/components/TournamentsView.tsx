import React, { useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { Trophy, Users, Plus, X, Play, Award } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  GameMode,
  MatchRecord,
  PlatformChoice,
  PlayerProfile,
  Tournament,
  TournamentParticipant,
} from '../types';
import {
  completeTournament,
  createTournament,
  joinTournament,
  startTournamentBracket,
} from '../services/leagueService';

interface TournamentsViewProps {
  tournaments: Tournament[];
  matches: MatchRecord[];
  loading: boolean;
  myProfile: PlayerProfile | null;
  isAdmin: boolean;
  onRequireAuth: () => void;
  onGoToMatches: () => void;
  onSeedDemo?: () => void;
  seeding?: boolean;
}

const STATUS_LABELS: Record<Tournament['status'], string> = {
  registration: 'Registration Open',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export const TournamentsView: React.FC<TournamentsViewProps> = ({
  tournaments,
  matches,
  loading,
  myProfile,
  isAdmin,
  onRequireAuth,
  onGoToMatches,
  onSeedDemo,
  seeding,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | Tournament['status']>('all');
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<TournamentParticipant[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [beltImgError, setBeltImgError] = useState(false);

  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<GameMode>('1v1 Singles');
  const [platform, setPlatform] = useState<PlatformChoice>('Crossplay');
  const [maxPlayers, setMaxPlayers] = useState<4 | 8 | 16>(8);
  const [prizeLabel, setPrizeLabel] = useState('World Championship Belt');
  const [entryLabel, setEntryLabel] = useState('Free Entry');
  const [startsAtLabel, setStartsAtLabel] = useState('Tonight · 9:00 PM EST');
  const [rulesSummary, setRulesSummary] = useState(
    'Legend difficulty · Pinfall or Submission only · Single elimination.'
  );

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const filtered = tournaments.filter((t) =>
    statusFilter === 'all' ? true : t.status === statusFilter
  );

  const selectedTournament =
    tournaments.find((t) => t.id === selectedTournamentId) || tournaments[0] || null;

  useEffect(() => {
    if (!selectedTournament) {
      setParticipants([]);
      return;
    }
    const path = `tournaments/${selectedTournament.id}/participants`;
    const q = query(collection(db, path), orderBy('seed', 'asc'), limit(32));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TournamentParticipant, 'id'>),
        }));
        setParticipants(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [selectedTournament?.id]);

  const tournamentMatches = selectedTournament
    ? matches.filter((m) => m.tournamentId === selectedTournament.id)
    : [];

  const isAlreadyJoined = Boolean(
    myProfile && participants.some((p) => p.uid === myProfile.uid)
  );

  const canManageSelected = Boolean(
    selectedTournament &&
      myProfile &&
      (selectedTournament.organizerId === myProfile.uid || isAdmin)
  );

  async function handleCreateTournament(e: React.FormEvent) {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (title.trim().length < 3) {
      setActionError('Tournament title must be at least 3 characters.');
      return;
    }
    setSubmitting(true);
    setActionError(null);
    try {
      const id = await createTournament(myProfile, {
        title,
        mode,
        platform,
        maxPlayers,
        prizeLabel,
        entryLabel,
        startsAtLabel,
        rulesSummary,
      });
      setSelectedTournamentId(id);
      setShowCreateModal(false);
      setTitle('');
      setActionNotice('WWE 2K tournament published to the circuit.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to create tournament.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin(tournament: Tournament) {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await joinTournament(tournament, myProfile);
      setActionNotice(`Entered ${tournament.title}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to register.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStartBracket(tournament: Tournament) {
    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await startTournamentBracket(tournament, participants);
      setActionNotice('Tournament bracket seeded and Round 1 bouts are live.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to start bracket.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCrownChampion(
    tournament: Tournament,
    championId: string,
    championGamertag: string
  ) {
    setSubmitting(true);
    setActionError(null);
    try {
      await completeTournament(tournament.id, championId, championGamertag);
      setActionNotice(`${championGamertag} crowned champion of ${tournament.title}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to crown champion.');
    } finally {
      setSubmitting(false);
    }
  }

  const completedTournamentMatches = tournamentMatches.filter(
    (m) => m.status === 'completed' && m.winnerId
  );

  return (
    <section className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      {/* Header + Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-white">
            WWE 2K Championship Tournaments
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Single-elimination brackets across 1v1 Singles, Steel Cage, Extreme Rules, Hell in a Cell, Ladder, and Tag Team 2v2.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#12151B] border border-white/10 rounded-lg">
            {(['all', 'registration', 'in_progress', 'completed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab
                    ? 'bg-red-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {tab === 'all' ? 'All Events' : STATUS_LABELS[tab]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => (myProfile ? setShowCreateModal(true) : onRequireAuth())}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white text-[#090B0E] hover:bg-gray-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Host Tournament</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-4 rounded-lg border border-red-500/40 bg-red-950/30 text-sm text-red-200 flex items-center justify-between gap-4">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs text-red-300 hover:text-white whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {actionNotice && (
        <div className="p-4 rounded-lg border border-emerald-500/40 bg-emerald-950/30 text-sm text-emerald-200 flex items-center justify-between gap-4">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-xs text-emerald-300 hover:text-white whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 rounded-xl bg-[#12151B] border border-white/10 animate-pulse"
              />
            ))}
          </div>
          <div className="lg:col-span-7 h-96 rounded-xl bg-[#12151B] border border-white/10 animate-pulse" />
        </div>
      ) : tournaments.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#12151B] p-10 text-center space-y-4">
          <Trophy className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="font-display text-2xl font-bold text-white">
            No Championship Brackets Scheduled Yet
          </h3>
          <p className="text-sm text-gray-400 max-w-md mx-auto">
            Book the first WWE 2K title tournament or load starter league events and roster contenders.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => (myProfile ? setShowCreateModal(true) : onRequireAuth())}
              className="px-4 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors whitespace-nowrap"
            >
              Host First Tournament
            </button>
            {onSeedDemo && (
              <button
                type="button"
                disabled={seeding}
                onClick={onSeedDemo}
                className="px-4 py-2.5 text-sm font-medium border border-white/15 hover:border-white/30 text-gray-200 rounded-lg transition-colors whitespace-nowrap"
              >
                {seeding ? 'Initializing...' : 'Load WWE 2K Starter League'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Tournament List */}
          <div className="lg:col-span-5 space-y-4">
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#12151B] p-6 text-sm text-gray-400">
                No tournaments match the selected status filter.
              </div>
            ) : (
              filtered.map((t) => {
                const isSelected = selectedTournament?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTournamentId(t.id)}
                    className={`w-full text-left p-5 rounded-xl border transition-colors ${
                      isSelected
                        ? 'bg-[#181C24] border-red-500/70'
                        : 'bg-[#12151B] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs text-gray-400">
                          {t.mode} · {t.platform} · {t.startsAtLabel}
                        </p>
                        <h3 className="mt-1 font-display text-xl font-bold text-white truncate">
                          {t.title}
                        </h3>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 whitespace-nowrap ${
                          t.status === 'registration'
                            ? 'text-emerald-400'
                            : t.status === 'in_progress'
                            ? 'text-amber-400'
                            : 'text-gray-400'
                        }`}
                      >
                        {STATUS_LABELS[t.status]}
                      </span>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-gray-400">
                      <span>
                        Title / Prize: <strong className="text-gray-200 font-medium">{t.prizeLabel}</strong>
                      </span>
                      <span className="font-mono tabular-nums text-gray-200">
                        {t.participantCount}/{t.maxPlayers} Superstars
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Selected Tournament Bracket & Roster Panel */}
          {selectedTournament && (
            <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#12151B] overflow-hidden">
              {/* Top Showcase Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-white/10">
                <div className="sm:col-span-4 bg-[#0D1015] min-h-[160px] relative">
                  {!beltImgError ? (
                    <img
                      src="/src/assets/images/wwe_championship_belt_1797402371144.jpg"
                      alt="Gold and black leather pro wrestling championship title belt"
                      referrerPolicy="no-referrer"
                      onError={() => setBeltImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6">
                      <Trophy className="w-10 h-10 text-amber-500" />
                    </div>
                  )}
                </div>
                <div className="sm:col-span-8 p-6 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs text-amber-400 font-medium">
                      {STATUS_LABELS[selectedTournament.status]} · {selectedTournament.mode} ·{' '}
                      {selectedTournament.entryLabel}
                    </p>
                    <h3 className="mt-1 font-display text-3xl font-bold text-white">
                      {selectedTournament.title}
                    </h3>
                    <p className="mt-2 text-sm text-gray-300 leading-relaxed">
                      {selectedTournament.rulesSummary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
                    <div className="text-xs text-gray-400">
                      Commissioner <span className="text-gray-200">{selectedTournament.organizerGamertag}</span>
                      <span className="mx-2" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-gray-200">
                        {selectedTournament.participantCount}/{selectedTournament.maxPlayers} Entered
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {selectedTournament.status === 'registration' && !isAlreadyJoined && (
                        <button
                          type="button"
                          disabled={
                            submitting ||
                            selectedTournament.participantCount >= selectedTournament.maxPlayers
                          }
                          onClick={() => handleJoin(selectedTournament)}
                          className="px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap"
                        >
                          {selectedTournament.participantCount >= selectedTournament.maxPlayers
                            ? 'Bracket Full'
                            : 'Enter Bracket'}
                        </button>
                      )}

                      {selectedTournament.status === 'registration' && isAlreadyJoined && (
                        <span className="text-xs font-medium text-emerald-400">
                          Entered Contender
                        </span>
                      )}

                      {selectedTournament.status === 'registration' &&
                        canManageSelected &&
                        selectedTournament.participantCount >= 2 && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleStartBracket(selectedTournament)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white text-[#090B0E] hover:bg-gray-200 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Start Bracket</span>
                          </button>
                        )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Champion Callout */}
              {selectedTournament.status === 'completed' && selectedTournament.championGamertag && (
                <div className="px-6 py-4 bg-[#181C24] border-b border-white/10 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Award className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                      <p className="text-xs text-gray-400">New Titleholder</p>
                      <p className="font-display text-xl font-bold text-white">
                        {selectedTournament.championGamertag}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-amber-400">
                    {selectedTournament.prizeLabel}
                  </span>
                </div>
              )}

              {/* Bracket Matchups */}
              <div className="p-6 space-y-6">
                <div>
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <h4 className="font-display text-xl font-bold text-white">
                      Tournament Card
                    </h4>
                    <button
                      type="button"
                      onClick={onGoToMatches}
                      className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
                    >
                      Report Finishes on Match Card
                    </button>
                  </div>

                  {tournamentMatches.length === 0 ? (
                    <p className="text-sm text-gray-400">
                      Bout pairings generate automatically once contenders register and the organizer starts the bracket.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {tournamentMatches.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-lg border border-white/10 bg-[#0D1015] p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between text-xs text-gray-400">
                            <span>{m.roundLabel}</span>
                            <span className="capitalize">
                              {m.status.replace('_', ' ')}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span
                                className={
                                  m.winnerId === m.hostId
                                    ? 'font-semibold text-white'
                                    : 'text-gray-300'
                                }
                              >
                                {m.hostGamertag}
                              </span>
                              <span className="font-mono tabular-nums text-white font-semibold">
                                {m.hostScore}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-sm">
                              <span
                                className={
                                  m.winnerId && m.winnerId === m.opponentId
                                    ? 'font-semibold text-white'
                                    : 'text-gray-300'
                                }
                              >
                                {m.opponentGamertag || 'TBD'}
                              </span>
                              <span className="font-mono tabular-nums text-white font-semibold">
                                {m.opponentScore}
                              </span>
                            </div>
                          </div>

                          {canManageSelected &&
                            selectedTournament.status === 'in_progress' &&
                            m.status === 'completed' &&
                            m.winnerId && (
                              <div className="pt-2 border-t border-white/10 flex justify-end">
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() =>
                                    handleCrownChampion(
                                      selectedTournament,
                                      m.winnerId!,
                                      m.winnerId === m.hostId
                                        ? m.hostGamertag
                                        : m.opponentGamertag || 'Champion'
                                    )
                                  }
                                  className="text-xs font-medium text-amber-400 hover:text-amber-300"
                                >
                                  Award Championship Belt
                                </button>
                              </div>
                            )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Registered Seeds Roster */}
                <div className="pt-6 border-t border-white/10">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-display text-xl font-bold text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-gray-400" />
                      <span>Bracket Contenders</span>
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-gray-400">
                      {participants.length} Entered
                    </span>
                  </div>

                  {participants.length === 0 ? (
                    <p className="text-sm text-gray-400">
                      Be the first competitor to claim a spot in this title bracket.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/10 border border-white/10 rounded-lg">
                      {participants.map((p) => (
                        <div
                          key={p.id}
                          className="px-4 py-2.5 flex items-center justify-between text-sm"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono text-xs text-gray-400 tabular-nums w-6">
                              #{p.seed}
                            </span>
                            <span className="font-medium text-white truncate">{p.gamertag}</span>
                            <span className="text-xs text-gray-400">{p.platform}</span>
                          </div>
                          <span className="font-mono text-xs text-amber-400 tabular-nums">
                            {p.eloAtJoin} Elo
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {canManageSelected &&
                  selectedTournament.status === 'in_progress' &&
                  completedTournamentMatches.length > 0 &&
                  !selectedTournament.championId && (
                    <p className="text-xs text-gray-400">
                      Once the final bout is verified on the Match Card, click Award Championship Belt on the deciding bout to crown the titleholder.
                    </p>
                  )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Host Tournament Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-tournament-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-white/10 bg-[#12151B] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 id="create-tournament-title" className="font-display text-2xl font-bold text-white">
                Host WWE 2K Tournament
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close dialog"
                className="p-1.5 text-gray-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTournament} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Event / Tournament Name
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={64}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. King of the Ring Championship"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Match Type
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as GameMode)}
                    className="w-full px-3 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                  >
                    <option value="1v1 Singles">1v1 Singles</option>
                    <option value="Extreme Rules">Extreme Rules</option>
                    <option value="Steel Cage">Steel Cage</option>
                    <option value="Hell in a Cell">Hell in a Cell</option>
                    <option value="Ladder Match">Ladder Match</option>
                    <option value="Tag Team 2v2">Tag Team 2v2</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Platform
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as PlatformChoice)}
                    className="w-full px-3 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                  >
                    <option value="Crossplay">Crossplay</option>
                    <option value="PS5">PS5</option>
                    <option value="Xbox Series X">Xbox Series X</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Bracket Size
                  </label>
                  <select
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value) as 4 | 8 | 16)}
                    className="w-full px-3 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                  >
                    <option value={4}>4 Contenders</option>
                    <option value={8}>8 Contenders</option>
                    <option value={16}>16 Contenders</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Title / Prize
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={prizeLabel}
                    onChange={(e) => setPrizeLabel(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Bell Time
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={startsAtLabel}
                    onChange={(e) => setStartsAtLabel(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  League Rules &amp; OVR Cap
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={300}
                  value={rulesSummary}
                  onChange={(e) => setRulesSummary(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg transition-colors"
                >
                  {submitting ? 'Publishing...' : 'Publish Tournament'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
