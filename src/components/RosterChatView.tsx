import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Send, Trash2, Users } from 'lucide-react';
import type {
  AccentTheme,
  ChatChannel,
  PlayerProfile,
  RosterMessage,
} from '../types';
import { getEloTier } from '../utils/elo';
import { ACCENT_THEMES } from '../utils/theme';
import {
  deleteRosterMessage,
  sendRosterMessage,
} from '../services/leagueService';

interface RosterChatViewProps {
  messages: RosterMessage[];
  players: PlayerProfile[];
  loading: boolean;
  myProfile: PlayerProfile | null;
  isAdmin: boolean;
  accentTheme: AccentTheme;
  onRequireAuth: () => void;
}

const CHANNELS: { id: ChatChannel; label: string; description: string }[] = [
  {
    id: 'locker-room',
    label: 'Locker Room',
    description: 'General league talk, bracket updates, and post-match reactions.',
  },
  {
    id: 'callouts',
    label: 'Match Callouts',
    description: 'Cut promos, call out top contenders, and schedule title shots.',
  },
  {
    id: 'tag-partners',
    label: 'Tag Partners',
    description: 'Find teammates for Tag Team 2v2 and multi-man stipulations.',
  },
];

function formatMessageTime(ts?: RosterMessage['createdAt']): string {
  if (!ts) return 'Sending...';
  try {
    return ts.toDate().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const RosterChatView: React.FC<RosterChatViewProps> = ({
  messages,
  players,
  loading,
  myProfile,
  isAdmin,
  accentTheme,
  onRequireAuth,
}) => {
  const [channel, setChannel] = useState<ChatChannel>('locker-room');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const theme = ACCENT_THEMES[accentTheme];

  const sortedRoster = useMemo(
    () => [...players].sort((a, b) => b.elo - a.elo),
    [players]
  );

  const channelMessages = useMemo(
    () => messages.filter((m) => m.channel === channel),
    [messages, channel]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [channelMessages.length, channel]);

  function handleMention(gamertag: string) {
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    setDraft((prev) => {
      const prefix = prev.trim().length > 0 ? `${prev.trimEnd()} ` : '';
      return `${prefix}@${gamertag} `.slice(0, 400);
    });
    inputRef.current?.focus();
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!myProfile) {
      onRequireAuth();
      return;
    }
    if (!draft.trim()) return;

    setSending(true);
    setErrorMsg(null);
    try {
      await sendRosterMessage(myProfile, channel, draft);
      setDraft('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(messageId: string) {
    setErrorMsg(null);
    try {
      await deleteRosterMessage(messageId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete message.');
    }
  }

  const activeChannelMeta = CHANNELS.find((c) => c.id === channel)!;

  return (
    <section className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-white">
            Roster Locker Room Chat
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Live roster messaging synced across all signed-in competitors. Click any wrestler on the roster to mention them.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#12151B] border border-white/10 rounded-lg self-start">
          {CHANNELS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setChannel(c.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                channel === c.id ? theme.activeSegment : 'text-gray-400 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-950/30 text-sm text-red-200 flex items-center justify-between gap-4">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs text-red-300 hover:text-white whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Roster Directory Column */}
        <aside className="lg:col-span-4 rounded-xl border border-white/10 bg-[#12151B] flex flex-col max-h-[560px]">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-gray-400" />
              <span>Active Roster</span>
            </h3>
            <span className="font-mono text-xs text-gray-400 tabular-nums">
              {sortedRoster.length} Competitors
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-white/10">
            {sortedRoster.length === 0 ? (
              <p className="p-5 text-xs text-gray-400">
                No competitors on the roster yet.
              </p>
            ) : (
              sortedRoster.map((p, idx) => {
                const isGod = p.elo >= 2500;
                return (
                  <button
                    key={p.uid}
                    type="button"
                    onClick={() => handleMention(p.gamertag)}
                    className="w-full text-left px-5 py-3 hover:bg-white/[0.03] transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        <span className="font-mono text-xs text-gray-500 mr-2 tabular-nums">
                          #{idx + 1}
                        </span>
                        {p.gamertag}
                      </p>
                      <p
                        className={`text-xs truncate ${
                          isGod ? 'text-amber-400 font-medium' : 'text-gray-400'
                        }`}
                      >
                        {getEloTier(p.elo)} · {p.platform}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-gray-300 tabular-nums shrink-0">
                      {p.elo}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Live Chat Feed Column */}
        <div className="lg:col-span-8 rounded-xl border border-white/10 bg-[#12151B] flex flex-col h-[560px]">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-xl font-bold text-white">
                #{activeChannelMeta.label}
              </h3>
              <p className="text-xs text-gray-400">{activeChannelMeta.description}</p>
            </div>
            <span className="font-mono text-xs text-gray-400 tabular-nums shrink-0">
              {channelMessages.length} Messages
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 rounded-lg bg-white/5 animate-pulse" />
                ))}
              </div>
            ) : channelMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2">
                <MessageSquare className="w-8 h-8 text-gray-500" />
                <p className="font-display text-xl font-bold text-white">
                  No Messages in {activeChannelMeta.label}
                </p>
                <p className="text-xs text-gray-400 max-w-sm">
                  Start the conversation—call out a contender, set up a Steel Cage match, or find a tag partner.
                </p>
              </div>
            ) : (
              channelMessages.map((msg) => {
                const isMine = myProfile?.uid === msg.uid;
                const canDelete = isMine || isAdmin;
                const isGod = msg.elo >= 2500;

                return (
                  <div
                    key={msg.id}
                    className={`py-2.5 px-3.5 rounded-lg border ${
                      isMine
                        ? 'bg-[#181C24] border-white/15'
                        : 'bg-[#0D1015] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs min-w-0">
                        <span className="font-semibold text-white truncate">
                          {msg.gamertag}
                        </span>
                        <span aria-hidden="true" className="text-gray-600">
                          ·
                        </span>
                        <span
                          className={
                            isGod ? 'text-amber-400 font-medium' : 'text-gray-400'
                          }
                        >
                          {getEloTier(msg.elo)}
                        </span>
                        <span aria-hidden="true" className="text-gray-600">
                          ·
                        </span>
                        <span className="text-gray-500">{msg.platform}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[11px] text-gray-500 tabular-nums">
                          {formatMessageTime(msg.createdAt)}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(msg.id)}
                            aria-label="Delete message"
                            className="p-1 text-gray-500 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm text-gray-200 leading-relaxed break-words">
                      {msg.text}
                    </p>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <div className="px-6 py-4 border-t border-white/10 bg-[#0D1015]">
            {myProfile ? (
              <form onSubmit={handleSend} className="flex items-center gap-3">
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={400}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message #${activeChannelMeta.label} as ${myProfile.gamertag}...`}
                  className={`flex-1 px-4 py-2.5 text-sm bg-[#090B0E] border border-white/15 rounded-lg text-white placeholder:text-gray-500 focus:outline-none ${theme.focusBorder}`}
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 ${theme.primaryBtn}`}
                >
                  <Send className="w-4 h-4" />
                  <span>{sending ? 'Sending...' : 'Send'}</span>
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs text-gray-400">
                  Sign in with Google to chat with the roster and issue live callouts.
                </p>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 ${theme.primaryBtn}`}
                >
                  Sign In to Chat
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
