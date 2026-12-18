import React, { useState } from 'react';
import { Gamepad2, Plus, Check, AlertTriangle, X } from 'lucide-react';
import type {
  GameMode,
  MatchRecord,
  MatchStatus,
  MatchStipulation,
  PlatformChoice,
  PlayerProfile,
} from '../types';
import {
  adminResolveMatch,
  cancelOpenMatch,
  confirmMatchScore,
  createOpenMatch,
  disputeMatchScore,
  formatTimestamp,
  joinOpenMatch,
  reportMatchScore,
} from '../services/leagueService';

interface MatchesViewProps {
  matches: MatchRecord[];
  playersById: Record<string, PlayerProfile>;
  loading: boolean;
  myProfile: PlayerProfile | null;
  isAdmin: boolean;
  onRequireAuth: () => void;
  showCreateModal: boolean;
  onSetShowCreateModal: (open: boolean) => void;
}

const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  open: 'Open Challenge',
  in_progress: 'In Progress',
  pending_confirm: 'Awaiting Confirmation',
  completed: 'Verified Finish',
  disputed: 'Disputed',
  cancelled: 'Cancelled',
};

export const MatchesView: React.FC<MatchesViewProps> = ({
  matches,
  playersById,
  loading,
  myProfile,
  isAdmin,
  onRequireAuth,
  showCreateModal,
  onSetShowCreateModal,
}) => {
  const [filter, setFilter] = useState<'all' | 'open' | 'in_progress' | 'pending_confirm' | 'completed'>('all');
  const [reportingMatchId, setReportingMatchId] = useState<string | null>(null);
  const [hostScoreInput, setHostScoreInput] = useState('1');
  const [oppScoreInput, setOppScoreInput] = useState('0');
  const [bannerImgErr, setBannerImgErr] = useState(false);

  const [mode, setMode] = useState<GameMode>('1v1 Singles');
  const [platform, setPlatform] = useState<PlatformChoice>('Crossplay');
  const [stipulation, setStipulation] = useState<MatchStipulation>('Standard 1-Fall');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const visibleMatches = matches.filter((m) => {
    if (m.status === 'cancelled') return false;
    if (filter === 'all') return true;
    return m.status === filter;
  });

  async function handleCreateMatch(e: React.FormEvent) {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await createOpenMatch(myProfile, { mode, platform, quarterLength: stipulation });
      onSetShowCreateModal(false);
      setNoticeMsg('Open challenge posted to the match card.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to post challenge.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinMatch(match: MatchRecord) {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await joinOpenMatch(match, myProfile);
      setNoticeMsg(`Accepted bout vs ${match.hostGamertag}. Match is live.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to accept challenge.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReportScore(e: React.FormEvent, match: MatchRecord) {
    e.preventDefault();
    if (!myProfile) return;
    const h = Number(hostScoreInput);
    const o = Number(oppScoreInput);
    if (!Number.isInteger(h) || !Number.isInteger(o)) {
      setErrorMsg('Enter whole-number falls count.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await reportMatchScore(match, myProfile.uid, h, o);
      setReportingMatchId(null);
      setNoticeMsg('Match finish submitted. Awaiting opponent confirmation to update Elo.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit match finish.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirm(match: MatchRecord) {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const hostP = playersById[match.hostId];
      const oppP = match.opponentId ? playersById[match.opponentId] : undefined;
      await confirmMatchScore(match, hostP, oppP);
      setNoticeMsg('Bout finalized and power rankings updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to confirm finish.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDispute(matchId: string) {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await disputeMatchScore(matchId);
      setNoticeMsg('Bout flagged as disputed for commissioner review.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to dispute bout.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminResolve(e: React.FormEvent, match: MatchRecord) {
    e.preventDefault();
    const h = Number(hostScoreInput);
    const o = Number(oppScoreInput);
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const hostP = playersById[match.hostId];
      const oppP = match.opponentId ? playersById[match.opponentId] : undefined;
      await adminResolveMatch(match, h, o, hostP, oppP);
      setReportingMatchId(null);
      setNoticeMsg('Commissioner ruling applied and Elo updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resolve dispute.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(matchId: string) {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await cancelOpenMatch(matchId);
      setNoticeMsg('Open challenge withdrawn.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to withdraw challenge.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      {/* Match Lobby Feature Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden border border-white/10 bg-[#12151B]">
        <div className="lg:col-span-4 min-h-[180px] relative bg-[#0D1015]">
          {!bannerImgErr ? (
            <img
              src="/src/assets/images/wwe_match_controller_1797402371987.jpg"
              alt="Matte black controller resting on wrestling ring canvas near ropes"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6">
              <Gamepad2 className="w-10 h-10 text-red-500" />
            </div>
          )}
        </div>
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                Match Card &amp; Finish Verification
              </h2>
              <p className="text-sm text-gray-300 mt-1 max-w-2xl">
                Answer open challenges across Singles, Steel Cage, Hell in a Cell, or Ladder stipulations. Report falls (1-0 or 2-1) and have your opponent confirm to update Elo rankings.
              </p>
            </div>
            <button
              type="button"
              onClick={() => (myProfile ? onSetShowCreateModal(true) : onRequireAuth())}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Issue Challenge</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#090B0E] border border-white/10 rounded-lg self-start">
            {(
              [
                { id: 'all', label: 'All Bouts' },
                { id: 'open', label: 'Open Challenges' },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'pending_confirm', label: 'Needs Confirm' },
                { id: 'completed', label: 'Completed' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-red-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-lg border border-red-500/40 bg-red-950/30 text-sm text-red-200 flex items-center justify-between gap-4">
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
        <div className="p-4 rounded-lg border border-emerald-500/40 bg-emerald-950/30 text-sm text-emerald-200 flex items-center justify-between gap-4">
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

      {/* Match Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-44 rounded-xl bg-[#12151B] border border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : visibleMatches.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#12151B] p-10 text-center space-y-4">
          <Gamepad2 className="w-10 h-10 text-red-500 mx-auto" />
          <h3 className="font-display text-2xl font-bold text-white">
            No Bouts in This Queue
          </h3>
          <p className="text-sm text-gray-400 max-w-md mx-auto">
            Issue an open WWE 2K challenge so league contenders can step up and compete for Elo points.
          </p>
          <button
            type="button"
            onClick={() => (myProfile ? onSetShowCreateModal(true) : onRequireAuth())}
            className="px-4 py-2.5 text-sm font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors whitespace-nowrap"
          >
            Issue Ranked Challenge
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleMatches.map((m) => {
            const isHost = myProfile?.uid === m.hostId;
            const isOpponent = myProfile?.uid === m.opponentId;
            const isParticipant = isHost || isOpponent;
            const isReporting = reportingMatchId === m.id;
            const canConfirm =
              m.status === 'pending_confirm' && isParticipant && m.reportedBy !== myProfile?.uid;

            return (
              <div
                key={m.id}
                className="rounded-xl border border-white/10 bg-[#12151B] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 text-xs text-gray-400">
                    <span className="truncate">
                      {m.tournamentTitle
                        ? `${m.tournamentTitle} · `
                        : m.showTitle
                        ? `${m.showTitle}${m.scheduledAtLabel ? ` (${m.scheduledAtLabel})` : ''} · `
                        : ''}
                      {m.roundLabel} · {m.mode} · {m.platform} · {m.quarterLength}
                    </span>
                    <span
                      className={`font-semibold shrink-0 whitespace-nowrap ${
                        m.status === 'open'
                          ? 'text-emerald-400'
                          : m.status === 'in_progress'
                          ? 'text-amber-400'
                          : m.status === 'pending_confirm'
                          ? 'text-amber-300'
                          : m.status === 'disputed'
                          ? 'text-red-400'
                          : 'text-gray-300'
                      }`}
                    >
                      {MATCH_STATUS_LABELS[m.status]}
                    </span>
                  </div>

                  {/* Matchup Line */}
                  <div className="mt-4 grid grid-cols-3 items-center gap-2 py-3 border-y border-white/10">
                    <div className="min-w-0">
                      <p className="text-xs text-gray-400">Corner 1</p>
                      <p
                        className={`font-display text-xl font-bold truncate ${
                          m.winnerId === m.hostId ? 'text-amber-400' : 'text-white'
                        }`}
                      >
                        {m.hostGamertag}
                      </p>
                    </div>

                    <div className="text-center font-mono text-2xl font-semibold text-white tabular-nums">
                      {m.status === 'open'
                        ? 'VS'
                        : `${m.hostScore} - ${m.opponentScore}`}
                    </div>

                    <div className="min-w-0 text-right">
                      <p className="text-xs text-gray-400">Corner 2</p>
                      <p
                        className={`font-display text-xl font-bold truncate ${
                          m.winnerId && m.winnerId === m.opponentId
                            ? 'text-amber-400'
                            : 'text-white'
                        }`}
                      >
                        {m.opponentGamertag || 'Open Slot'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Inline Result Reporting Form */}
                {isReporting ? (
                  <form
                    onSubmit={(e) =>
                      m.status === 'disputed' && isAdmin
                        ? handleAdminResolve(e, m)
                        : handleReportScore(e, m)
                    }
                    className="space-y-3 pt-1"
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-gray-400 mb-1">
                          {m.hostGamertag} Falls
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          required
                          value={hostScoreInput}
                          onChange={(e) => setHostScoreInput(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-400 mb-1">
                          {m.opponentGamertag || 'Opponent'} Falls
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          required
                          value={oppScoreInput}
                          onChange={(e) => setOppScoreInput(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReportingMatchId(null)}
                        className="px-3 py-1.5 text-xs text-gray-300 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors"
                      >
                        {m.status === 'disputed' && isAdmin ? 'Apply Ruling' : 'Submit Finish'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-gray-500">
                      Booked {formatTimestamp(m.createdAt)}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {m.status === 'open' && !isHost && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleJoinMatch(m)}
                          className="px-3.5 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors whitespace-nowrap"
                        >
                          Accept Challenge
                        </button>
                      )}

                      {m.status === 'open' && isHost && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleCancel(m.id)}
                          className="px-3 py-1.5 text-xs font-medium text-gray-300 hover:text-white border border-white/15 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Withdraw Open Slot
                        </button>
                      )}

                      {m.status === 'in_progress' && (isParticipant || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => {
                            setReportingMatchId(m.id);
                            setHostScoreInput(String(m.hostScore || 1));
                            setOppScoreInput(String(m.opponentScore || 0));
                          }}
                          className="px-3.5 py-1.5 text-xs font-semibold bg-white text-[#090B0E] hover:bg-gray-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Report Finish
                        </button>
                      )}

                      {canConfirm && (
                        <>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleConfirm(m)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Confirm Finish</span>
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleDispute(m.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-300 border border-red-500/40 hover:bg-red-950/40 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Dispute</span>
                          </button>
                        </>
                      )}

                      {m.status === 'pending_confirm' &&
                        isParticipant &&
                        m.reportedBy === myProfile?.uid && (
                          <span className="text-xs text-amber-400">
                            Waiting for opponent to confirm
                          </span>
                        )}

                      {m.status === 'disputed' && isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setReportingMatchId(m.id);
                            setHostScoreInput(String(m.hostScore));
                            setOppScoreInput(String(m.opponentScore));
                          }}
                          className="px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors whitespace-nowrap"
                        >
                          Resolve Dispute
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Post Match Challenge Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="post-match-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#12151B] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 id="post-match-title" className="font-display text-2xl font-bold text-white">
                Issue WWE 2K Challenge
              </h3>
              <button
                type="button"
                onClick={() => onSetShowCreateModal(false)}
                aria-label="Close dialog"
                className="p-1.5 text-gray-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMatch} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Match Type
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as GameMode)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                >
                  <option value="1v1 Singles">1v1 Singles</option>
                  <option value="Extreme Rules">Extreme Rules</option>
                  <option value="Steel Cage">Steel Cage</option>
                  <option value="Hell in a Cell">Hell in a Cell</option>
                  <option value="Ladder Match">Ladder Match</option>
                  <option value="Tag Team 2v2">Tag Team 2v2</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                    Stipulation
                  </label>
                  <select
                    value={stipulation}
                    onChange={(e) => setStipulation(e.target.value as MatchStipulation)}
                    className="w-full px-3 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-red-500"
                  >
                    <option value="Standard 1-Fall">Standard 1-Fall</option>
                    <option value="2-out-of-3 Falls">2-out-of-3 Falls</option>
                    <option value="Iron Man 15m">Iron Man 15m</option>
                    <option value="No DQ">No DQ</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onSetShowCreateModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded-lg transition-colors"
                >
                  {submitting ? 'Booking...' : 'Post Challenge'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
