import React, { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Award, Check, Crown, Plus, Shield, Swords, Trash2, Trophy, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AccentTheme,
  Championship,
  ChampionshipDivision,
  GameMode,
  MatchRecord,
  MatchStipulation,
  PlatformChoice,
  PlayerProfile,
  TitleChallenge,
} from '../types';
import {
  acceptTitleChallenge,
  adminAssignChampionshipHolder,
  adminBookVacantTitleBout,
  adminDeleteChampionship,
  claimChampionshipBelt,
  createChampionship,
  declineTitleChallenge,
  formatTimestamp,
  issueTitleChallenge,
  seedDefaultChampionships,
  withdrawTitleChallenge,
} from '../services/leagueService';
import { ACCENT_THEMES } from '../utils/theme';

interface ChampionshipsViewProps {
  championships: Championship[];
  matches: MatchRecord[];
  players: PlayerProfile[];
  playersById: Record<string, PlayerProfile>;
  loading: boolean;
  myProfile: PlayerProfile | null;
  isAdmin: boolean;
  accentTheme: AccentTheme;
  onRequireAuth: () => void;
  onGoToMatches: () => void;
}

const DIVISIONS: ChampionshipDivision[] = ['World', 'Mid-Card', 'Hardcore', 'Tag Team'];
const MODES: GameMode[] = [
  '1v1 Singles',
  'Extreme Rules',
  'Steel Cage',
  'Hell in a Cell',
  'Ladder Match',
  'Tag Team 2v2',
];
const STIPULATIONS: MatchStipulation[] = [
  'Standard 1-Fall',
  '2-out-of-3 Falls',
  'Iron Man 15m',
  'No DQ',
];
const PLATFORMS: PlatformChoice[] = ['Crossplay', 'PS5', 'Xbox Series X'];

export const ChampionshipsView: React.FC<ChampionshipsViewProps> = ({
  championships,
  matches,
  players,
  playersById,
  loading,
  myProfile,
  isAdmin,
  accentTheme,
  onRequireAuth,
  onGoToMatches,
}) => {
  const theme = ACCENT_THEMES[accentTheme];

  const [selectedTitleId, setSelectedTitleId] = useState<string | null>(null);
  const [challenges, setChallenges] = useState<TitleChallenge[]>([]);
  const [loadingChallenges, setLoadingChallenges] = useState(false);
  const [beltImgError, setBeltImgError] = useState(false);

  const [promoNote, setPromoNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Admin vacant bout pairing selection
  const [vacantPairIds, setVacantPairIds] = useState<string[]>([]);

  // Admin assign holder & delete confirmation
  const [assignHolderUid, setAssignHolderUid] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Admin Create Championship modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDivision, setNewDivision] = useState<ChampionshipDivision>('World');
  const [newMode, setNewMode] = useState<GameMode>('1v1 Singles');
  const [newStip, setNewStip] = useState<MatchStipulation>('Standard 1-Fall');
  const [newPlatform, setNewPlatform] = useState<PlatformChoice>('Crossplay');
  const [newMinElo, setNewMinElo] = useState<number>(1200);
  const [newHolderUid, setNewHolderUid] = useState<string>('');

  const selectedTitle = useMemo(() => {
    if (championships.length === 0) return null;
    return championships.find((c) => c.id === selectedTitleId) || championships[0];
  }, [championships, selectedTitleId]);

  useEffect(() => {
    setVacantPairIds([]);
    setConfirmDeleteId(null);
    setAssignHolderUid(selectedTitle?.holderId || '');
  }, [selectedTitle?.id, selectedTitle?.holderId]);

  useEffect(() => {
    if (!selectedTitle) {
      setChallenges([]);
      return;
    }
    setLoadingChallenges(true);
    const path = `championships/${selectedTitle.id}/challenges`;
    const q = query(collection(db, path), where('visibility', '==', 'public'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TitleChallenge, 'id'>),
          }))
          .sort((a, b) => {
            const aTime = a.createdAt?.toMillis() || 0;
            const bTime = b.createdAt?.toMillis() || 0;
            return bTime - aTime;
          });
        setChallenges(list);
        setLoadingChallenges(false);
      },
      (error) => {
        setLoadingChallenges(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [selectedTitle?.id]);

  const matchesById = useMemo(() => {
    const map: Record<string, MatchRecord> = {};
    for (const m of matches) {
      map[m.id] = m;
    }
    return map;
  }, [matches]);

  const pendingChallenges = useMemo(
    () => challenges.filter((c) => c.status === 'pending'),
    [challenges]
  );

  const activeAcceptedChallenges = useMemo(
    () => challenges.filter((c) => c.status === 'accepted'),
    [challenges]
  );

  const activeTitleMatch = useMemo(() => {
    for (const ch of activeAcceptedChallenges) {
      if (ch.matchId && matchesById[ch.matchId]) {
        return matchesById[ch.matchId];
      }
    }
    return null;
  }, [activeAcceptedChallenges, matchesById]);

  const isCurrentHolder = Boolean(
    myProfile && selectedTitle && selectedTitle.holderId === myProfile.uid
  );

  const myPendingChallenge = useMemo(
    () =>
      myProfile
        ? pendingChallenges.find((c) => c.challengerId === myProfile.uid) || null
        : null,
    [pendingChallenges, myProfile]
  );

  const myAcceptedChallenge = useMemo(
    () =>
      myProfile
        ? activeAcceptedChallenges.find((c) => c.challengerId === myProfile.uid) || null
        : null,
    [activeAcceptedChallenges, myProfile]
  );

  const meetsMinElo = Boolean(
    myProfile && selectedTitle && myProfile.elo >= selectedTitle.minElo
  );

  async function handleSeedBelts() {
    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await seedDefaultChampionships(players);
      setActionNotice('Starter PWR Championships loaded.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load starter titles.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateChampionship(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const holder = newHolderUid ? playersById[newHolderUid] || null : null;
      const id = await createChampionship({
        name: newName,
        division: newDivision,
        mode: newMode,
        stipulation: newStip,
        platform: newPlatform,
        minElo: newMinElo,
        holder,
      });
      setSelectedTitleId(id);
      setNewName('');
      setNewHolderUid('');
      setShowCreateModal(false);
      setActionNotice('Championship belt added to the league.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to create championship.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleIssueChallenge(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTitle) return;
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await issueTitleChallenge(selectedTitle, myProfile, promoNote);
      setPromoNote('');
      setActionNotice(`Title challenge issued for ${selectedTitle.name}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to issue title challenge.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWithdraw(challengeId: string) {
    if (!selectedTitle) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await withdrawTitleChallenge(selectedTitle.id, challengeId);
      setActionNotice('Challenge withdrawn.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to withdraw challenge.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAcceptDefense(challenge: TitleChallenge) {
    if (!selectedTitle || !myProfile) return;
    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await acceptTitleChallenge(selectedTitle, challenge, myProfile);
      setActionNotice(
        `Title defense booked against ${challenge.challengerGamertag}. Report the finish in Match Card.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to accept title defense.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecline(challengeId: string) {
    if (!selectedTitle) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await declineTitleChallenge(selectedTitle.id, challengeId);
      setActionNotice('Challenge declined.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to decline challenge.');
    } finally {
      setSubmitting(false);
    }
  }

  function toggleVacantPair(challengeId: string) {
    setVacantPairIds((prev) => {
      if (prev.includes(challengeId)) return prev.filter((id) => id !== challengeId);
      if (prev.length >= 2) return [prev[1], challengeId];
      return [...prev, challengeId];
    });
  }

  async function handleBookVacantBout() {
    if (!selectedTitle || vacantPairIds.length !== 2) return;
    const chA = pendingChallenges.find((c) => c.id === vacantPairIds[0]);
    const chB = pendingChallenges.find((c) => c.id === vacantPairIds[1]);
    if (!chA || !chB) return;

    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await adminBookVacantTitleBout(selectedTitle, chA, chB);
      setVacantPairIds([]);
      setActionNotice(
        `Vacant title bout booked: ${chA.challengerGamertag} vs ${chB.challengerGamertag}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to book vacant bout.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClaimBelt(match: MatchRecord) {
    if (!selectedTitle || !match.winnerId) return;
    const winnerTag =
      match.winnerId === match.hostId
        ? match.hostGamertag
        : match.opponentGamertag || playersById[match.winnerId]?.gamertag || 'Champion';
    const linkedIds = activeAcceptedChallenges
      .filter((c) => c.matchId === match.id)
      .map((c) => c.id);

    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await claimChampionshipBelt(selectedTitle, match, winnerTag, linkedIds);
      setActionNotice(`${winnerTag} officially claims ${selectedTitle.name}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to claim championship.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAssignHolder() {
    if (!selectedTitle) return;
    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const target = assignHolderUid ? playersById[assignHolderUid] || null : null;
      await adminAssignChampionshipHolder(selectedTitle.id, target);
      setActionNotice(
        target
          ? `${target.gamertag} crowned as ${selectedTitle.name} holder.`
          : `${selectedTitle.name} declared vacant.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update titleholder.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteBelt(titleId: string) {
    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await adminDeleteChampionship(titleId);
      setConfirmDeleteId(null);
      if (selectedTitleId === titleId) setSelectedTitleId(null);
      setActionNotice('Championship removed.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete championship.');
    } finally {
      setSubmitting(false);
    }
  }

  const holderProfile = selectedTitle?.holderId
    ? playersById[selectedTitle.holderId] || null
    : null;

  return (
    <section id="championships" className="border-b border-white/10">
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-white tracking-tight">
              Championships & Title Challenges
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Inspect active titleholders, check Elo requirements, and issue direct championship challenges.
            </p>
          </div>
          {isAdmin && (
            <div className="flex items-center gap-3 shrink-0">
              {championships.length === 0 && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSeedBelts}
                  className="px-4 py-2 text-sm font-medium text-white border border-white/15 hover:border-white/30 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  Load Starter Belts
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap ${theme.primaryBtn}`}
              >
                <Plus className="w-4 h-4" />
                <span>New Championship</span>
              </button>
            </div>
          )}
        </div>

        {actionError && (
          <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-950/30 text-sm text-red-200 flex items-center justify-between gap-4">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-xs text-red-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {actionNotice && (
          <div className="p-3.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 text-sm text-emerald-200 flex items-center justify-between gap-4">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-xs text-emerald-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-xl border border-white/10 bg-[#12151B] animate-pulse"
                />
              ))}
            </div>
            <div className="lg:col-span-5 h-96 rounded-xl border border-white/10 bg-[#12151B] animate-pulse" />
          </div>
        ) : championships.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#12151B] p-8 text-center space-y-3">
            <Trophy className="w-8 h-8 text-amber-400 mx-auto" />
            <h3 className="text-lg font-semibold text-white">No Championships Active Yet</h3>
            <p className="text-sm text-gray-400 max-w-md mx-auto">
              Championship belts appear here once the league commissioner introduces titles for the season.
            </p>
            {isAdmin && (
              <div className="pt-2 flex justify-center gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSeedBelts}
                  className={`px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors ${theme.primaryBtn}`}
                >
                  Load 4 PWR Starter Belts
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Championship Belts Showcase Grid */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {championships.map((belt) => {
                const isSelected = selectedTitle?.id === belt.id;
                const beltHolder = belt.holderId ? playersById[belt.holderId] : null;
                const isMine = Boolean(myProfile && belt.holderId === myProfile.uid);
                const holderIsGod = Boolean(beltHolder && beltHolder.elo >= 2500);

                return (
                  <button
                    key={belt.id}
                    type="button"
                    onClick={() => setSelectedTitleId(belt.id)}
                    className={`text-left rounded-xl border p-5 bg-[#12151B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${
                      isSelected
                        ? theme.cardSelectedBorder
                        : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-xs font-medium uppercase tracking-wider text-amber-400">
                        {belt.division} Division
                      </span>
                      <span className="text-xs font-mono text-gray-400 tabular-nums">
                        {belt.minElo}+ Elo
                      </span>
                    </div>

                    <h3 className="mt-2 font-display text-xl font-bold text-white leading-snug">
                      {belt.name}
                    </h3>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wider text-gray-500">
                          Current Champion
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-white truncate flex items-center gap-1.5">
                          <Crown
                            className={`w-3.5 h-3.5 shrink-0 ${
                              belt.holderGamertag ? 'text-amber-400' : 'text-gray-500'
                            }`}
                          />
                          <span className="truncate">
                            {belt.holderGamertag || 'Vacant'}
                          </span>
                          {holderIsGod && (
                            <span className="text-[11px] font-medium text-amber-300 shrink-0">
                              · God Rank
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[11px] uppercase tracking-wider text-gray-500">
                          Defenses
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                          {belt.defenses}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-gray-400">
                      <span>
                        {belt.mode} · {belt.stipulation}
                      </span>
                      <span className={isMine ? 'text-amber-400 font-medium' : theme.highlightText}>
                        {isMine ? 'Your Title' : 'View & Challenge'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Selected Title Inspection & Challenge Queue */}
            {selectedTitle && (
              <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#12151B] overflow-hidden">
                {/* Belt Visual Header */}
                <div className="relative h-36 bg-[#0E1117] border-b border-white/10 overflow-hidden">
                  {!beltImgError ? (
                    <img
                      src="/src/assets/images/wwe_championship_belt_1797402371144.jpg"
                      alt={`${selectedTitle.name} championship gold belt`}
                      referrerPolicy="no-referrer"
                      onError={() => setBeltImgError(true)}
                      className="w-full h-full object-cover opacity-55"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#181C24] to-[#090B0E]">
                      <Trophy className="w-12 h-12 text-amber-500/70" />
                    </div>
                  )}
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#12151B] via-[#12151B]/50 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute bottom-3 left-5 right-5 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-amber-400">
                        {selectedTitle.division} Championship · {selectedTitle.platform}
                      </p>
                      <h3 className="font-display text-2xl font-bold text-white truncate">
                        {selectedTitle.name}
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  {/* Reign Details */}
                  <div className="grid grid-cols-3 gap-3 pb-4 border-b border-white/10">
                    <div>
                      <p className="text-[11px] text-gray-500">Titleholder</p>
                      <p className="mt-0.5 text-sm font-semibold text-white truncate">
                        {selectedTitle.holderGamertag || 'Vacant'}
                      </p>
                      {holderProfile && (
                        <p className="text-[11px] font-mono text-gray-400 tabular-nums">
                          {holderProfile.elo} Elo
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-500">Defenses</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                        {selectedTitle.defenses}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-500">Rules</p>
                      <p className="mt-0.5 text-xs font-medium text-gray-200">
                        {selectedTitle.mode}
                      </p>
                      <p className="text-[11px] text-gray-400">{selectedTitle.stipulation}</p>
                    </div>
                  </div>

                  {/* Active Title Match Banner */}
                  {activeTitleMatch && (
                    <div className="p-4 rounded-lg border border-amber-500/30 bg-[#090B0E] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <Swords className="w-3.5 h-3.5" />
                          <span>Official Title Match</span>
                        </span>
                        <span className="text-xs text-gray-300 capitalize">
                          {activeTitleMatch.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-white">
                        {activeTitleMatch.hostGamertag} vs{' '}
                        {activeTitleMatch.opponentGamertag || 'Challenger'}
                      </p>
                      {activeTitleMatch.status === 'completed' ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <span className="text-xs text-emerald-300">
                            Winner:{' '}
                            {activeTitleMatch.winnerId === activeTitleMatch.hostId
                              ? activeTitleMatch.hostGamertag
                              : activeTitleMatch.opponentGamertag}
                          </span>
                          {(isAdmin ||
                            (myProfile && activeTitleMatch.winnerId === myProfile.uid)) && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleClaimBelt(activeTitleMatch)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors ${theme.primaryBtn}`}
                            >
                              <Award className="w-3.5 h-3.5" />
                              <span>
                                {selectedTitle.holderId === activeTitleMatch.winnerId
                                  ? 'Record Title Defense'
                                  : 'Claim Championship Belt'}
                              </span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs text-gray-400">
                            Play the bout and report/confirm the finish on Match Card.
                          </span>
                          <button
                            type="button"
                            onClick={onGoToMatches}
                            className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
                          >
                            Go to Match Card
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Issue Championship Challenge Form */}
                  {!isCurrentHolder && !myPendingChallenge && !myAcceptedChallenge && (
                    <form onSubmit={handleIssueChallenge} className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="title-promo-input"
                          className="text-xs font-semibold text-gray-200"
                        >
                          Challenge for This Belt
                        </label>
                        <span className="text-xs font-mono text-gray-400 tabular-nums">
                          Min {selectedTitle.minElo} Elo
                        </span>
                      </div>
                      <input
                        id="title-promo-input"
                        type="text"
                        maxLength={160}
                        value={promoNote}
                        onChange={(e) => setPromoNote(e.target.value)}
                        placeholder={
                          selectedTitle.holderGamertag
                            ? `Call out ${selectedTitle.holderGamertag} for a title shot...`
                            : 'Stake your claim for the vacant title...'
                        }
                        className={`w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white placeholder-gray-500 focus:outline-none ${theme.focusBorder}`}
                      />
                      {myProfile && !meetsMinElo && (
                        <p className="text-xs text-amber-400">
                          Your current Elo ({myProfile.elo}) is below the {selectedTitle.minElo} Elo contender threshold.
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={
                          submitting ||
                          (Boolean(myProfile) && !meetsMinElo) ||
                          (Boolean(myProfile) && promoNote.trim().length < 2)
                        }
                        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 ${theme.primaryBtn}`}
                      >
                        <Swords className="w-4 h-4" />
                        <span>
                          {myProfile
                            ? selectedTitle.holderId
                              ? 'Issue Title Challenge'
                              : 'Enter Vacant Title Contention'
                            : 'Sign In to Challenge'}
                        </span>
                      </button>
                    </form>
                  )}

                  {isCurrentHolder && (
                    <div className="p-3 rounded-lg border border-white/10 bg-[#090B0E] text-xs text-gray-300 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        You are the reigning champion. Accept any contender below to book your next title defense.
                      </span>
                    </div>
                  )}

                  {/* Contender Challenge Queue */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Contender Queue ({challenges.length})
                      </h4>
                      {isAdmin &&
                        !selectedTitle.holderId &&
                        pendingChallenges.length >= 2 && (
                          <button
                            type="button"
                            disabled={submitting || vacantPairIds.length !== 2}
                            onClick={handleBookVacantBout}
                            className={`px-3 py-1 text-xs font-semibold text-white rounded-lg transition-colors disabled:opacity-40 ${theme.primaryBtn}`}
                          >
                            Book Vacant Bout ({vacantPairIds.length}/2)
                          </button>
                        )}
                    </div>

                    {loadingChallenges ? (
                      <div className="py-4 text-xs text-gray-500">Loading challenges...</div>
                    ) : challenges.length === 0 ? (
                      <div className="py-4 text-xs text-gray-500 border border-white/10 rounded-lg px-3.5 bg-[#090B0E]">
                        No active challenges yet. Step up and cut the first promo above.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/10 border border-white/10 rounded-lg bg-[#090B0E] max-h-72 overflow-y-auto">
                        {challenges.map((ch) => {
                          const isMine = myProfile?.uid === ch.challengerId;
                          const isPicked = vacantPairIds.includes(ch.id);

                          return (
                            <div key={ch.id} className="p-3.5 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0 flex items-center gap-2">
                                  {isAdmin &&
                                    !selectedTitle.holderId &&
                                    ch.status === 'pending' && (
                                      <button
                                        type="button"
                                        onClick={() => toggleVacantPair(ch.id)}
                                        aria-label={`Select ${ch.challengerGamertag} for vacant title bout`}
                                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                          isPicked
                                            ? 'bg-amber-500 border-amber-400 text-black'
                                            : 'border-white/25 text-transparent'
                                        }`}
                                      >
                                        <Check className="w-3 h-3" />
                                      </button>
                                    )}
                                  <span className="text-sm font-semibold text-white truncate">
                                    {ch.challengerGamertag}
                                  </span>
                                  <span className="text-xs font-mono text-gray-400 tabular-nums shrink-0">
                                    {ch.challengerElo} Elo
                                  </span>
                                </div>
                                <span
                                  className={`text-xs font-medium capitalize shrink-0 ${
                                    ch.status === 'accepted'
                                      ? 'text-amber-400'
                                      : ch.status === 'completed'
                                      ? 'text-emerald-400'
                                      : ch.status === 'declined'
                                      ? 'text-gray-500'
                                      : 'text-gray-300'
                                  }`}
                                >
                                  {ch.status}
                                </span>
                              </div>

                              <p className="text-xs text-gray-300 leading-relaxed">
                                “{ch.promoNote}”
                              </p>

                              <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-[11px] text-gray-500">
                                  {formatTimestamp(ch.createdAt)}
                                </span>
                                <div className="flex items-center gap-2">
                                  {ch.status === 'pending' && isMine && (
                                    <button
                                      type="button"
                                      disabled={submitting}
                                      onClick={() => handleWithdraw(ch.id)}
                                      className="text-xs text-gray-400 hover:text-red-300 transition-colors"
                                    >
                                      Withdraw
                                    </button>
                                  )}
                                  {ch.status === 'pending' &&
                                    isCurrentHolder &&
                                    selectedTitle.holderId && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={submitting}
                                          onClick={() => handleDecline(ch.id)}
                                          className="px-2.5 py-1 text-xs text-gray-300 border border-white/15 hover:border-white/30 rounded-md transition-colors"
                                        >
                                          Decline
                                        </button>
                                        <button
                                          type="button"
                                          disabled={submitting}
                                          onClick={() => handleAcceptDefense(ch)}
                                          className={`px-2.5 py-1 text-xs font-semibold text-white rounded-md transition-colors ${theme.primaryBtn}`}
                                        >
                                          Accept Defense
                                        </button>
                                      </>
                                    )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Commissioner Belt Controls */}
                  {isAdmin && (
                    <div className="pt-4 border-t border-white/10 space-y-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                        Commissioner Controls
                      </p>
                      <div className="flex items-center gap-2">
                        <select
                          aria-label="Assign championship holder"
                          value={assignHolderUid}
                          onChange={(e) => setAssignHolderUid(e.target.value)}
                          className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none"
                        >
                          <option value="">Vacant (No Holder)</option>
                          {players.map((p) => (
                            <option key={p.uid} value={p.uid}>
                              {p.gamertag} ({p.elo} Elo)
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleAssignHolder}
                          className="px-3 py-2 text-xs font-medium text-white border border-white/20 hover:border-white/40 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Set Holder
                        </button>
                      </div>
                      <div className="flex justify-end">
                        {confirmDeleteId === selectedTitle.id ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-red-300">Remove this belt?</span>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-gray-400 hover:text-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleDeleteBelt(selectedTitle.id)}
                              className="px-2.5 py-1 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-md"
                            >
                              Confirm Delete
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedTitle.id)}
                            className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Championship</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Championship Modal (Commissioner) */}
      {showCreateModal && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-championship-heading"
        >
          <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#12151B] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3
                id="create-championship-heading"
                className="font-display text-2xl font-bold text-white"
              >
                Create Championship Belt
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-gray-400 hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateChampionship} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Championship Name
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={64}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. PWR Undisputed Universal Title"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Division
                  </label>
                  <select
                    value={newDivision}
                    onChange={(e) => setNewDivision(e.target.value as ChampionshipDivision)}
                    className="w-full px-3 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white"
                  >
                    {DIVISIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Minimum Elo
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={4000}
                    value={newMinElo}
                    onChange={(e) => setNewMinElo(Number(e.target.value) || 1000)}
                    className="w-full px-3 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Match Mode
                  </label>
                  <select
                    value={newMode}
                    onChange={(e) => setNewMode(e.target.value as GameMode)}
                    className="w-full px-2.5 py-2 text-xs bg-[#090B0E] border border-white/15 rounded-lg text-white"
                  >
                    {MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Stipulation
                  </label>
                  <select
                    value={newStip}
                    onChange={(e) => setNewStip(e.target.value as MatchStipulation)}
                    className="w-full px-2.5 py-2 text-xs bg-[#090B0E] border border-white/15 rounded-lg text-white"
                  >
                    {STIPULATIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Platform
                  </label>
                  <select
                    value={newPlatform}
                    onChange={(e) => setNewPlatform(e.target.value as PlatformChoice)}
                    className="w-full px-2.5 py-2 text-xs bg-[#090B0E] border border-white/15 rounded-lg text-white"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Inaugural Champion (Optional)
                </label>
                <select
                  value={newHolderUid}
                  onChange={(e) => setNewHolderUid(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white"
                >
                  <option value="">Start Vacant</option>
                  {players.map((p) => (
                    <option key={p.uid} value={p.uid}>
                      {p.gamertag} ({p.elo} Elo)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm text-gray-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-5 py-2 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 ${theme.primaryBtn}`}
                >
                  Create Belt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
