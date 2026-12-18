import React, { useMemo, useState } from 'react';
import { Calendar, Plus, Swords, Trash2, Trophy, X } from 'lucide-react';
import type {
  AccentTheme,
  BrandPromotion,
  Championship,
  GameMode,
  MatchRecord,
  MatchStatus,
  MatchStipulation,
  PlatformChoice,
  PlayerProfile,
} from '../types';
import {
  adminDeleteMatch,
  joinOpenMatch,
  scheduleMatchCard,
  type ScheduledBoutInput,
} from '../services/leagueService';
import { ACCENT_THEMES } from '../utils/theme';

interface MatchCardSchedulerViewProps {
  matches: MatchRecord[];
  players: PlayerProfile[];
  playersById: Record<string, PlayerProfile>;
  championships: Championship[];
  loading: boolean;
  myProfile: PlayerProfile | null;
  isAdmin: boolean;
  activeBrand: BrandPromotion;
  accentTheme: AccentTheme;
  onRequireAuth: () => void;
  onGoToMatches: () => void;
}

interface DraftBout {
  key: string;
  roundLabel: string;
  hostUid: string;
  opponentUid: string;
  mode: GameMode;
  stipulation: MatchStipulation;
  platform: PlatformChoice;
  championshipId: string;
}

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

const SLOT_LABELS = [
  'Main Event',
  'Co-Main Event',
  'Featured Bout',
  'Grudge Match',
  'No. 1 Contender Bout',
  'Opening Contest',
];

const STATUS_LABELS: Record<MatchStatus, string> = {
  open: 'Open Slot',
  in_progress: 'Scheduled',
  pending_confirm: 'Awaiting Confirm',
  completed: 'Finalized',
  disputed: 'Disputed',
  cancelled: 'Cancelled',
};

function makeEmptyBout(
  index: number,
  defaultHostUid: string
): DraftBout {
  return {
    key: `b_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    roundLabel: index === 0 ? 'Main Event' : index === 1 ? 'Co-Main Event' : `Bout ${index + 1}`,
    hostUid: defaultHostUid,
    opponentUid: '',
    mode: '1v1 Singles',
    stipulation: 'Standard 1-Fall',
    platform: 'Crossplay',
    championshipId: '',
  };
}

export const MatchCardSchedulerView: React.FC<MatchCardSchedulerViewProps> = ({
  matches,
  players,
  playersById,
  championships,
  loading,
  myProfile,
  isAdmin,
  activeBrand,
  accentTheme,
  onRequireAuth,
  onGoToMatches,
}) => {
  const theme = ACCENT_THEMES[accentTheme];

  const [showBuilder, setShowBuilder] = useState(false);
  const [showTitle, setShowTitle] = useState(
    activeBrand === 'sow' ? 'SOW Friday Night Showdown' : 'PWR Prime Match Card'
  );
  const [scheduledAtLabel, setScheduledAtLabel] = useState('Tonight · 8:30 PM EST');
  const [draftBouts, setDraftBouts] = useState<DraftBout[]>(() => [
    makeEmptyBout(0, myProfile?.uid || players[0]?.uid || ''),
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => b.elo - a.elo),
    [players]
  );

  const championshipsById = useMemo(() => {
    const map: Record<string, Championship> = {};
    for (const c of championships) {
      map[c.id] = c;
    }
    return map;
  }, [championships]);

  const groupedShowCards = useMemo(() => {
    const scheduled = matches.filter(
      (m) => Boolean(m.showTitle) && m.status !== 'cancelled'
    );
    const groups = new Map<
      string,
      {
        key: string;
        showTitle: string;
        scheduledAtLabel: string;
        latestMillis: number;
        bouts: MatchRecord[];
      }
    >();

    for (const m of scheduled) {
      const title = m.showTitle || 'Scheduled Card';
      const time = m.scheduledAtLabel || 'TBD';
      const key = `${title}__${time}`;
      const millis = m.createdAt?.toMillis() || 0;
      const existing = groups.get(key);
      if (existing) {
        existing.bouts.push(m);
        if (millis > existing.latestMillis) existing.latestMillis = millis;
      } else {
        groups.set(key, {
          key,
          showTitle: title,
          scheduledAtLabel: time,
          latestMillis: millis,
          bouts: [m],
        });
      }
    }

    const list = Array.from(groups.values()).sort(
      (a, b) => b.latestMillis - a.latestMillis
    );
    for (const g of list) {
      g.bouts.sort((a, b) => (a.bracketSlot || 99) - (b.bracketSlot || 99));
    }
    return list;
  }, [matches]);

  function openBuilderWithShow(presetTitle?: string, presetTime?: string) {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    const defaultHost = isAdmin ? sortedPlayers[0]?.uid || myProfile.uid : myProfile.uid;
    const defaultOpp =
      isAdmin && sortedPlayers.length > 1 ? sortedPlayers[1].uid : '';
    setShowTitle(
      presetTitle ||
        (activeBrand === 'sow' ? 'SOW Friday Night Showdown' : 'PWR Prime Match Card')
    );
    setScheduledAtLabel(presetTime || 'Tonight · 8:30 PM EST');
    setDraftBouts([
      {
        ...makeEmptyBout(0, defaultHost),
        opponentUid: defaultOpp,
      },
    ]);
    setErrorMsg(null);
    setShowBuilder(true);
  }

  function updateBout(key: string, patch: Partial<DraftBout>) {
    setDraftBouts((prev) =>
      prev.map((b) => (b.key === key ? { ...b, ...patch } : b))
    );
  }

  function addBoutRow() {
    if (draftBouts.length >= 16) return;
    const defaultHost = isAdmin
      ? sortedPlayers[0]?.uid || myProfile?.uid || ''
      : myProfile?.uid || '';
    setDraftBouts((prev) => [...prev, makeEmptyBout(prev.length, defaultHost)]);
  }

  function removeBoutRow(key: string) {
    if (draftBouts.length <= 1) return;
    setDraftBouts((prev) => prev.filter((b) => b.key !== key));
  }

  async function handlePublishCard(e: React.FormEvent) {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }

    setErrorMsg(null);
    setNoticeMsg(null);

    const payloadBouts: ScheduledBoutInput[] = [];
    for (let i = 0; i < draftBouts.length; i++) {
      const b = draftBouts[i];
      const host = isAdmin ? playersById[b.hostUid] : myProfile;
      if (!host) {
        setErrorMsg(`Bout ${i + 1}: Choose a valid superstar for Corner 1.`);
        return;
      }
      const opponent = isAdmin && b.opponentUid ? playersById[b.opponentUid] || null : null;
      if (opponent && opponent.uid === host.uid) {
        setErrorMsg(`Bout ${i + 1}: Corner 1 and Corner 2 cannot be the same superstar.`);
        return;
      }
      payloadBouts.push({
        roundLabel: b.roundLabel,
        host,
        opponent,
        mode: b.mode,
        platform: b.platform,
        stipulation: b.stipulation,
        championshipId: isAdmin && b.championshipId ? b.championshipId : undefined,
      });
    }

    setSubmitting(true);
    try {
      const count = await scheduleMatchCard({
        showTitle,
        scheduledAtLabel,
        bouts: payloadBouts,
      });
      setShowBuilder(false);
      setNoticeMsg(
        `Scheduled "${showTitle.trim()}" with ${count} ${count === 1 ? 'bout' : 'bouts'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to schedule match card.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAcceptOpenSlot(match: MatchRecord) {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await joinOpenMatch(match, myProfile);
      setNoticeMsg(`Booked into ${match.showTitle || 'Show Card'} vs ${match.hostGamertag}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to accept slot.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteBout(matchId: string) {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await adminDeleteMatch(matchId);
      setConfirmDeleteId(null);
      setNoticeMsg('Scheduled bout removed from card.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove bout.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="scheduled-cards" className="border-b border-white/10">
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-white tracking-tight">
              Show Match Cards &amp; Scheduler
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Schedule standalone matchups or full multi-match show cards directly—no tournament bracket required.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (showBuilder ? setShowBuilder(false) : openBuilderWithShow())}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 ${theme.primaryBtn}`}
          >
            {showBuilder ? <X className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
            <span>{showBuilder ? 'Close Scheduler' : 'Schedule Match Card'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-950/30 text-sm text-red-200 flex items-center justify-between gap-4">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs text-red-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {noticeMsg && (
          <div className="p-3.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 text-sm text-emerald-200 flex items-center justify-between gap-4">
            <span>{noticeMsg}</span>
            <button
              type="button"
              onClick={() => setNoticeMsg(null)}
              className="text-xs text-emerald-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Inline Match Card Builder Panel */}
        {showBuilder && (
          <form
            onSubmit={handlePublishCard}
            className="rounded-xl border border-white/15 bg-[#12151B] p-6 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Build Match Card
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  {isAdmin
                    ? 'As Commissioner, pair any two roster superstars or leave Corner 2 open, and stack up to 16 bouts on one card.'
                    : 'Schedule an open bout for your event card so a roster contender can accept the challenge.'}
                </p>
              </div>
              <button
                type="button"
                disabled={draftBouts.length >= 16}
                onClick={addBoutRow}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white border border-white/20 hover:border-white/40 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Match</span>
              </button>
            </div>

            {/* Event Name & Schedule Time */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Show / Event Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={64}
                  value={showTitle}
                  onChange={(e) => setShowTitle(e.target.value)}
                  placeholder="e.g. SOW Friday Night Showdown"
                  className={`w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none ${theme.focusBorder}`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Scheduled Date &amp; Time
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={48}
                  value={scheduledAtLabel}
                  onChange={(e) => setScheduledAtLabel(e.target.value)}
                  placeholder="e.g. Fri · 8:30 PM EST"
                  className={`w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none ${theme.focusBorder}`}
                />
              </div>
            </div>

            {/* Bouts Stack */}
            <div className="divide-y divide-white/10 border border-white/10 rounded-xl bg-[#090B0E]">
              {draftBouts.map((bout, idx) => (
                <div key={bout.key} className="p-4 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                      Bout #{idx + 1}
                    </span>
                    {draftBouts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeBoutRow(bout.key)}
                        className="text-xs text-gray-400 hover:text-red-300 transition-colors"
                      >
                        Remove Bout
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-400 mb-1">
                        Card Slot / Label
                      </label>
                      <input
                        type="text"
                        list={`slot-presets-${bout.key}`}
                        required
                        minLength={2}
                        maxLength={32}
                        value={bout.roundLabel}
                        onChange={(e) => updateBout(bout.key, { roundLabel: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white"
                      />
                      <datalist id={`slot-presets-${bout.key}`}>
                        {SLOT_LABELS.map((lbl) => (
                          <option key={lbl} value={lbl} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-gray-400 mb-1">
                        Corner 1
                      </label>
                      {isAdmin ? (
                        <select
                          value={bout.hostUid}
                          onChange={(e) => updateBout(bout.key, { hostUid: e.target.value })}
                          className="w-full px-3 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white"
                        >
                          {sortedPlayers.map((p) => (
                            <option key={p.uid} value={p.uid}>
                              {p.gamertag} ({p.elo} Elo)
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="px-3 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white">
                          {myProfile?.gamertag || 'Your Superstar'}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-gray-400 mb-1">
                        Corner 2
                      </label>
                      {isAdmin ? (
                        <select
                          value={bout.opponentUid}
                          onChange={(e) => updateBout(bout.key, { opponentUid: e.target.value })}
                          className="w-full px-3 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white"
                        >
                          <option value="">Open Slot (Anyone Can Accept)</option>
                          {sortedPlayers
                            .filter((p) => p.uid !== bout.hostUid)
                            .map((p) => (
                              <option key={p.uid} value={p.uid}>
                                {p.gamertag} ({p.elo} Elo)
                              </option>
                            ))}
                        </select>
                      ) : (
                        <div className="px-3 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-gray-400">
                          Open Slot (Roster Contender Accepts)
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-400 mb-1">
                        Match Type
                      </label>
                      <select
                        value={bout.mode}
                        onChange={(e) => updateBout(bout.key, { mode: e.target.value as GameMode })}
                        className="w-full px-2.5 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white"
                      >
                        {MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-gray-400 mb-1">
                        Stipulation
                      </label>
                      <select
                        value={bout.stipulation}
                        onChange={(e) =>
                          updateBout(bout.key, { stipulation: e.target.value as MatchStipulation })
                        }
                        className="w-full px-2.5 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white"
                      >
                        {STIPULATIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-gray-400 mb-1">
                        Platform
                      </label>
                      <select
                        value={bout.platform}
                        onChange={(e) =>
                          updateBout(bout.key, { platform: e.target.value as PlatformChoice })
                        }
                        className="w-full px-2.5 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white"
                      >
                        {PLATFORMS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    {isAdmin && (
                      <div>
                        <label className="block text-[11px] font-medium text-gray-400 mb-1">
                          Championship (Optional)
                        </label>
                        <select
                          value={bout.championshipId}
                          onChange={(e) =>
                            updateBout(bout.key, { championshipId: e.target.value })
                          }
                          className="w-full px-2.5 py-2 text-xs bg-[#12151B] border border-white/15 rounded-lg text-white"
                        >
                          <option value="">Non-Title Bout</option>
                          {championships.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="px-4 py-2 text-sm text-gray-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`px-5 py-2.5 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 ${theme.primaryBtn}`}
              >
                {submitting
                  ? 'Scheduling...'
                  : `Publish Match Card (${draftBouts.length} ${draftBouts.length === 1 ? 'Bout' : 'Bouts'})`}
              </button>
            </div>
          </form>
        )}

        {/* Scheduled Show Cards List */}
        {loading ? (
          <div className="h-40 rounded-xl border border-white/10 bg-[#12151B] animate-pulse" />
        ) : groupedShowCards.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#12151B] p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Swords className="w-8 h-8 text-amber-400 shrink-0" />
              <div>
                <h3 className="text-base font-semibold text-white">
                  No Scheduled Show Cards Yet
                </h3>
                <p className="text-sm text-gray-400">
                  Book a standalone match or build a multi-bout weekly show card without launching a tournament.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openBuilderWithShow()}
              className={`px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 ${theme.primaryBtn}`}
            >
              Create First Card
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {groupedShowCards.map((card) => (
              <div
                key={card.key}
                className="rounded-xl border border-white/10 bg-[#12151B] overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#0E1117]">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-white tracking-tight">
                      {card.showTitle}
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5 tabular-nums">
                      {card.scheduledAtLabel} · {card.bouts.length}{' '}
                      {card.bouts.length === 1 ? 'Bout' : 'Bouts'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openBuilderWithShow(card.showTitle, card.scheduledAtLabel)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white border border-white/15 hover:border-white/35 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Bout to Show</span>
                  </button>
                </div>

                <div className="divide-y divide-white/10">
                  {card.bouts.map((m) => {
                    const belt = m.championshipId
                      ? championshipsById[m.championshipId]
                      : null;
                    const isHost = myProfile?.uid === m.hostId;
                    const isOpponent = myProfile?.uid === m.opponentId;

                    return (
                      <div
                        key={m.id}
                        className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-amber-400">
                              {m.roundLabel}
                            </span>
                            <span className="text-gray-500">·</span>
                            <span className="text-gray-300">
                              {m.mode} · {m.quarterLength} · {m.platform}
                            </span>
                            {belt && (
                              <>
                                <span className="text-gray-500">·</span>
                                <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                                  <Trophy className="w-3 h-3" />
                                  <span>{belt.name}</span>
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span
                              className={`font-display text-xl font-bold ${
                                m.winnerId === m.hostId ? 'text-amber-400' : 'text-white'
                              }`}
                            >
                              {m.hostGamertag}
                            </span>
                            <span className="font-mono text-sm font-semibold text-gray-400 tabular-nums">
                              {m.status === 'completed' || m.status === 'pending_confirm'
                                ? `${m.hostScore} - ${m.opponentScore}`
                                : 'VS'}
                            </span>
                            <span
                              className={`font-display text-xl font-bold ${
                                m.winnerId && m.winnerId === m.opponentId
                                  ? 'text-amber-400'
                                  : m.opponentGamertag
                                  ? 'text-white'
                                  : 'text-gray-400'
                              }`}
                            >
                              {m.opponentGamertag || 'Open Slot'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          <span
                            className={`text-xs font-medium ${
                              m.status === 'open'
                                ? 'text-emerald-400'
                                : m.status === 'in_progress'
                                ? 'text-amber-400'
                                : m.status === 'completed'
                                ? 'text-gray-300'
                                : 'text-amber-300'
                            }`}
                          >
                            {STATUS_LABELS[m.status]}
                          </span>

                          {m.status === 'open' && !isHost && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleAcceptOpenSlot(m)}
                              className={`px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap ${theme.primaryBtn}`}
                            >
                              Accept Slot
                            </button>
                          )}

                          {(m.status === 'in_progress' || m.status === 'pending_confirm') &&
                            (isHost || isOpponent || isAdmin) && (
                              <button
                                type="button"
                                onClick={onGoToMatches}
                                className="px-3 py-1.5 text-xs font-semibold bg-white text-[#090B0E] hover:bg-gray-200 rounded-lg transition-colors whitespace-nowrap"
                              >
                                Report / Confirm Finish
                              </button>
                            )}

                          {isAdmin && (
                            confirmDeleteId === m.id ? (
                              <div className="flex items-center gap-2">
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
                                  onClick={() => handleDeleteBout(m.id)}
                                  className="px-2.5 py-1 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-md"
                                >
                                  Remove
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(m.id)}
                                aria-label="Remove scheduled bout"
                                className="p-1.5 text-gray-500 hover:text-red-400 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
