import React, { useEffect, useState } from 'react';
import { X, RotateCcw, Trash2, Save, Sliders, Palette, Type, Shield } from 'lucide-react';
import {
  DEFAULT_SITE_CONFIG,
  type AccentTheme,
  type MatchRecord,
  type PlayerProfile,
  type SiteConfig,
  type Tournament,
} from '../types';
import { ACCENT_THEMES } from '../utils/theme';
import {
  adminDeleteMatch,
  adminDeleteTournament,
  adminUpdatePlayerStats,
  resetSiteConfig,
  saveSiteConfig,
} from '../services/leagueService';

interface SiteCustomizerModalProps {
  open: boolean;
  onClose: () => void;
  config: SiteConfig;
  adminUid: string;
  players: PlayerProfile[];
  tournaments: Tournament[];
  matches: MatchRecord[];
}

type StudioTab = 'brand' | 'hero' | 'labels' | 'commissioner';

export const SiteCustomizerModal: React.FC<SiteCustomizerModalProps> = ({
  open,
  onClose,
  config,
  adminUid,
  players,
  tournaments,
  matches,
}) => {
  const [tab, setTab] = useState<StudioTab>('brand');
  const [draft, setDraft] = useState<SiteConfig>(config);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editElo, setEditElo] = useState('1200');
  const [editWins, setEditWins] = useState('0');
  const [editLosses, setEditLosses] = useState('0');
  const [editTitles, setEditTitles] = useState('0');

  useEffect(() => {
    if (open) {
      setDraft(config);
      setErrorMsg(null);
      setStatusMsg(null);
    }
  }, [open, config]);

  if (!open) return null;

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await saveSiteConfig(adminUid, draft);
      setStatusMsg('Website customization published live.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save site settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetConfig() {
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await resetSiteConfig(adminUid);
      setDraft(DEFAULT_SITE_CONFIG);
      setStatusMsg('Restored default site configuration.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset defaults.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSavePlayerStats(playerId: string) {
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await adminUpdatePlayerStats(playerId, {
        elo: Number(editElo),
        wins: Number(editWins),
        losses: Number(editLosses),
        tournamentsWon: Number(editTitles),
      });
      setEditingPlayerId(null);
      setStatusMsg('Competitor stats updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update competitor.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTournament(tournamentId: string) {
    setSaving(true);
    setErrorMsg(null);
    try {
      await adminDeleteTournament(tournamentId);
      setStatusMsg('Tournament removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete tournament.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteMatch(matchId: string) {
    setSaving(true);
    setErrorMsg(null);
    try {
      await adminDeleteMatch(matchId);
      setStatusMsg('Match removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete match.');
    } finally {
      setSaving(false);
    }
  }

  const themeTokens = ACCENT_THEMES[draft.accentTheme];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="site-customizer-title"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl border border-white/15 bg-[#12151B] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2
              id="site-customizer-title"
              className="font-display text-2xl font-bold text-white"
            >
              Site Customization &amp; Commissioner Studio
            </h2>
            <p className="text-xs text-gray-400">
              Hand-customize branding, theme colors, copy, images, and league records live.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close studio"
            className="p-2 text-gray-400 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Studio Section Tabs */}
        <div className="px-6 py-3 border-b border-white/10 flex flex-wrap items-center gap-2 bg-[#0D1015]">
          {(
            [
              { id: 'brand', label: 'Brand & Theme', icon: Palette },
              { id: 'hero', label: 'Hero & Media', icon: Type },
              { id: 'labels', label: 'Nav & Metrics', icon: Sliders },
              { id: 'commissioner', label: 'League Manager', icon: Shield },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active ? themeTokens.activeSegment : 'text-gray-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Feedback */}
        {(errorMsg || statusMsg) && (
          <div className="px-6 pt-4">
            {errorMsg && (
              <p className="text-xs text-red-200 bg-red-950/40 border border-red-500/40 rounded-lg px-3.5 py-2.5">
                {errorMsg}
              </p>
            )}
            {statusMsg && (
              <p className="text-xs text-emerald-200 bg-emerald-950/40 border border-emerald-500/40 rounded-lg px-3.5 py-2.5">
                {statusMsg}
              </p>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab !== 'commissioner' ? (
            <form id="site-config-form" onSubmit={handleSaveConfig} className="space-y-5">
              {tab === 'brand' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        League Wordmark (Header &amp; Footer)
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={24}
                        value={draft.brandName}
                        onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Full Promotion Name
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={64}
                        value={draft.brandFullName}
                        onChange={(e) => setDraft({ ...draft, brandFullName: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-2">
                      Primary Accent Theme
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(Object.keys(ACCENT_THEMES) as AccentTheme[]).map((key) => {
                        const selected = draft.accentTheme === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setDraft({ ...draft, accentTheme: key })}
                            className={`px-3.5 py-2.5 text-xs font-medium rounded-lg border text-left transition-colors ${
                              selected
                                ? 'bg-[#181C24] border-white text-white'
                                : 'bg-[#090B0E] border-white/15 text-gray-400 hover:text-white'
                            }`}
                          >
                            {ACCENT_THEMES[key].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Top Announcement Banner (leave blank to hide)
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={draft.announcementText}
                      onChange={(e) => setDraft({ ...draft, announcementText: e.target.value })}
                      placeholder="e.g. Season 1 PPV Signups Close Tonight at 8 PM EST"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Footer Tagline
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={draft.footerTagline}
                      onChange={(e) => setDraft({ ...draft, footerTagline: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                    />
                  </div>
                </>
              )}

              {tab === 'hero' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Hero Kicker Line
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={draft.heroKicker}
                      onChange={(e) => setDraft({ ...draft, heroKicker: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Main Hero Headline
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={120}
                      value={draft.heroTitle}
                      onChange={(e) => setDraft({ ...draft, heroTitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Hero Description Paragraph
                    </label>
                    <textarea
                      rows={3}
                      required
                      minLength={3}
                      maxLength={280}
                      value={draft.heroSubtitle}
                      onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Primary CTA (Signed In)
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={40}
                        value={draft.heroCtaSignedIn}
                        onChange={(e) => setDraft({ ...draft, heroCtaSignedIn: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Primary CTA (Guest)
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={40}
                        value={draft.heroCtaSignedOut}
                        onChange={(e) => setDraft({ ...draft, heroCtaSignedOut: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Arena Image Caption
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={draft.heroBannerCaption}
                        onChange={(e) => setDraft({ ...draft, heroBannerCaption: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Arena Image Headline
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={draft.heroBannerTitle}
                        onChange={(e) => setDraft({ ...draft, heroBannerTitle: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Hero Banner Image Path / URL
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={draft.heroImageUrl}
                      onChange={(e) => setDraft({ ...draft, heroImageUrl: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                    />
                  </div>
                </>
              )}

              {tab === 'labels' && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Tab 1 Label
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={24}
                        value={draft.navTournamentsLabel}
                        onChange={(e) =>
                          setDraft({ ...draft, navTournamentsLabel: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Tab 2 Label
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={24}
                        value={draft.navMatchesLabel}
                        onChange={(e) => setDraft({ ...draft, navMatchesLabel: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Tab 3 Label
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={24}
                        value={draft.navRankingsLabel}
                        onChange={(e) => setDraft({ ...draft, navRankingsLabel: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Tab 4 Label
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={24}
                        value={draft.navCareerLabel}
                        onChange={(e) => setDraft({ ...draft, navCareerLabel: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Stat Box 1
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={32}
                        value={draft.kpiRosterLabel}
                        onChange={(e) => setDraft({ ...draft, kpiRosterLabel: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Stat Box 2
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={32}
                        value={draft.kpiTournamentsLabel}
                        onChange={(e) =>
                          setDraft({ ...draft, kpiTournamentsLabel: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Stat Box 3
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={32}
                        value={draft.kpiMatchesLabel}
                        onChange={(e) => setDraft({ ...draft, kpiMatchesLabel: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-300 mb-1.5">
                        Stat Box 4
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={32}
                        value={draft.kpiTopEloLabel}
                        onChange={(e) => setDraft({ ...draft, kpiTopEloLabel: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white focus:outline-none focus:border-white/40"
                      />
                    </div>
                  </div>
                </>
              )}
            </form>
          ) : (
            <div className="space-y-8">
              {/* Roster Elo & Record Manager */}
              <div>
                <h3 className="font-display text-xl font-bold text-white mb-3">
                  Roster &amp; Standings Override
                </h3>
                {players.length === 0 ? (
                  <p className="text-xs text-gray-400">No competitors registered yet.</p>
                ) : (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg">
                    {players.map((p) => {
                      const isEditing = editingPlayerId === p.uid;
                      return (
                        <div key={p.uid} className="p-3.5 space-y-3">
                          <div className="flex items-center justify-between gap-4 text-sm">
                            <div>
                              <span className="font-medium text-white">{p.gamertag}</span>
                              <span className="ml-2 text-xs text-gray-400">
                                {p.elo} Elo · {p.wins}-{p.losses} · {p.tournamentsWon} Titles
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              {p.elo < 2500 && (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={async () => {
                                    setSaving(true);
                                    try {
                                      await adminUpdatePlayerStats(p.uid, {
                                        elo: 4000,
                                        wins: p.wins,
                                        losses: p.losses,
                                        tournamentsWon: p.tournamentsWon,
                                      });
                                      setStatusMsg(`${p.gamertag} promoted to God Rank (4000 Elo).`);
                                    } finally {
                                      setSaving(false);
                                    }
                                  }}
                                  className="text-xs font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap"
                                >
                                  Grant God Rank
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingPlayerId(null);
                                  } else {
                                    setEditingPlayerId(p.uid);
                                    setEditElo(String(p.elo));
                                    setEditWins(String(p.wins));
                                    setEditLosses(String(p.losses));
                                    setEditTitles(String(p.tournamentsWon));
                                  }
                                }}
                                className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
                              >
                                {isEditing ? 'Cancel' : 'Edit Stats'}
                              </button>
                            </div>
                          </div>

                          {isEditing && (
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                              <div>
                                <label className="block text-[11px] text-gray-400 mb-1">Elo</label>
                                <input
                                  type="number"
                                  min={100}
                                  max={4000}
                                  value={editElo}
                                  onChange={(e) => setEditElo(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#090B0E] border border-white/15 rounded text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-gray-400 mb-1">Wins</label>
                                <input
                                  type="number"
                                  min={0}
                                  value={editWins}
                                  onChange={(e) => setEditWins(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#090B0E] border border-white/15 rounded text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-gray-400 mb-1">Losses</label>
                                <input
                                  type="number"
                                  min={0}
                                  value={editLosses}
                                  onChange={(e) => setEditLosses(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#090B0E] border border-white/15 rounded text-white"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-gray-400 mb-1">Titles</label>
                                <input
                                  type="number"
                                  min={0}
                                  value={editTitles}
                                  onChange={(e) => setEditTitles(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#090B0E] border border-white/15 rounded text-white"
                                />
                              </div>
                              <div className="flex items-end">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleSavePlayerStats(p.uid)}
                                  className="w-full py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded transition-colors"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Tournament Cleanup */}
              <div>
                <h3 className="font-display text-xl font-bold text-white mb-3">
                  Manage Tournaments ({tournaments.length})
                </h3>
                {tournaments.length === 0 ? (
                  <p className="text-xs text-gray-400">No tournaments to manage.</p>
                ) : (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg">
                    {tournaments.map((t) => (
                      <div
                        key={t.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-4 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="text-white font-medium truncate">{t.title}</p>
                          <p className="text-xs text-gray-400">
                            {t.mode} · {t.status}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleDeleteTournament(t.id)}
                          aria-label={`Delete ${t.title}`}
                          className="p-1.5 text-red-400 hover:text-red-300 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Match Cleanup */}
              <div>
                <h3 className="font-display text-xl font-bold text-white mb-3">
                  Manage Match Card ({matches.length})
                </h3>
                {matches.length === 0 ? (
                  <p className="text-xs text-gray-400">No matches to manage.</p>
                ) : (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg">
                    {matches.slice(0, 15).map((m) => (
                      <div
                        key={m.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-4 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="text-white font-medium truncate">
                            {m.hostGamertag} vs {m.opponentGamertag || 'Open'}
                          </p>
                          <p className="text-xs text-gray-400">
                            {m.mode} · {m.status}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleDeleteMatch(m.id)}
                          aria-label="Delete bout"
                          className="p-1.5 text-red-400 hover:text-red-300 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {tab !== 'commissioner' && (
          <div className="px-6 py-4 border-t border-white/10 bg-[#0D1015] flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={saving}
              onClick={handleResetConfig}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-gray-300 hover:text-white border border-white/15 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-gray-300 hover:text-white"
              >
                Close
              </button>
              <button
                type="submit"
                form="site-config-form"
                disabled={saving}
                className={`inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap ${themeTokens.primaryBtn}`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Publish Changes'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
