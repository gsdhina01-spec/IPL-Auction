import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Smile,
  Search,
  Gavel,
  ChevronDown,
} from 'lucide-react';
import { FranchiseLogo } from '../FranchiseLogo';
import { sendChatMessage } from '../../lib/database';
import { AuctionRoom, ChatMessage, FranchiseId } from '../../types/auction';

interface LiveRoomChatProps {
  room: AuctionRoom;
  username: string;
  myTeamId: FranchiseId | null;
}

interface GifPreset {
  id: string;
  label: string;
  url: string;
}

const CRICKET_GIF_PRESETS: GifPreset[] = [
  {
    id: 'sixer',
    label: '🏏 Sixer Boom',
    url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif',
  },
  {
    id: 'steal',
    label: '🕵️ Absolute Steal',
    url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif',
  },
  {
    id: 'cash',
    label: '💸 Purse Burn',
    url: 'https://media.giphy.com/media/LCdPNT81vlv3y/giphy.gif',
  },
  {
    id: 'shock',
    label: '😱 Bidding War',
    url: 'https://media.giphy.com/media/5VKbvrjxpVJCM/giphy.gif',
  },
  {
    id: 'trophy',
    label: '🏆 Cup Loading',
    url: 'https://media.giphy.com/media/26u4cqiYI30juCOGY/giphy.gif',
  },
  {
    id: 'cry',
    label: '💔 Outbid Again',
    url: 'https://media.giphy.com/media/ISOckXUybVfQ4/giphy.gif',
  },
];

const GIPHY_API_KEY = import.meta.env.VITE_GIPHY_API_KEY as string | undefined;

export const LiveRoomChat: React.FC<LiveRoomChatProps> = ({
  room,
  username,
  myTeamId,
}) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [gifQuery, setGifQuery] = useState('cricket celebration');
  const [giphyResults, setGiphyResults] = useState<GifPreset[]>([]);
  const [searchingGifs, setSearchingGifs] = useState(false);
  const [lastSeenCount, setLastSeenCount] = useState(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const messages = useMemo<ChatMessage[]>(() => {
    return Object.values(room.chat ?? {}).sort(
      (a, b) => a.timestamp - b.timestamp
    );
  }, [room.chat]);

  const unreadCount = open ? 0 : Math.max(0, messages.length - lastSeenCount);

  useEffect(() => {
    if (open) {
      setLastSeenCount(messages.length);
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    setText('');
    await sendChatMessage(room.code, {
      type: 'user',
      sender: username,
      teamId: myTeamId,
      text: clean,
    });
  };

  const handleSendGif = async (gif: GifPreset) => {
    setShowGifPicker(false);
    await sendChatMessage(room.code, {
      type: 'gif',
      sender: username,
      teamId: myTeamId,
      text: gif.label,
      gifUrl: gif.url,
      gifTitle: gif.label,
    });
  };

  const handleSearchGiphy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!GIPHY_API_KEY || !gifQuery.trim()) return;
    setSearchingGifs(true);
    try {
      const res = await fetch(
        `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(
          GIPHY_API_KEY
        )}&q=${encodeURIComponent(gifQuery.trim())}&limit=8&rating=pg`
      );
      const json = await res.json();
      const mapped: GifPreset[] = (json.data ?? []).map(
        (item: { id: string; title?: string; images?: { fixed_height_small?: { url?: string } } }) => ({
          id: item.id,
          label: item.title || 'GIF',
          url: item.images?.fixed_height_small?.url || '',
        })
      );
      setGiphyResults(mapped.filter((m) => Boolean(m.url)));
    } catch {
      setGiphyResults([]);
    } finally {
      setSearchingGifs(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="gold-glow flex items-center gap-2.5 rounded-full border border-amber-500/50 bg-[#131C31] px-4 py-3 text-sm font-bold text-white shadow-2xl transition hover:border-amber-400"
        >
          <MessageSquare className="h-5 w-5 text-amber-400" />
          <span className="font-broadcast tracking-wide">WAR ROOM CHAT</span>
          {unreadCount > 0 && (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-extrabold text-[#0B1120]">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      ) : (
        <div className="glass-card gold-glow flex h-[72vh] max-h-[480px] w-[calc(100vw-2rem)] sm:w-[390px] flex-col overflow-hidden rounded-2xl shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#1E293B] bg-[#0B1120]/90 px-4 py-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-amber-400" />
              <span className="font-broadcast text-lg font-bold text-white">
                LIVE ROOM CHAT
              </span>
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                SYNCED
              </span>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Minimize Chat"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {messages.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                No messages yet. Drop a cricket reaction GIF or banter!
              </div>
            ) : (
              messages.map((m) => {
                if (m.type === 'system') {
                  return (
                    <div
                      key={m.id}
                      className="flex items-center gap-2 rounded-xl border border-[#1E293B] bg-[#0B1120]/90 px-3 py-2 text-xs text-slate-200"
                    >
                      <Gavel className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span className="font-medium">{m.text}</span>
                    </div>
                  );
                }

                if (m.type === 'ai_note') {
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
                    >
                      <div className="mb-0.5 flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                        <Sparkles className="h-3 w-3" /> AI Auctioneer Short Note
                      </div>
                      <p className="leading-snug">{m.text}</p>
                    </div>
                  );
                }

                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#1E293B] bg-[#0B1120]/70 p-2.5 text-xs"
                  >
                    <div className="mb-1 flex items-center gap-1.5">
                      {m.teamId && <FranchiseLogo id={m.teamId} size={18} />}
                      {m.teamId && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          {m.teamId}
                        </span>
                      )}
                      <span className="font-bold text-white">{m.sender}</span>
                    </div>
                    {m.type === 'gif' && m.gifUrl ? (
                      <div className="mt-1 space-y-1">
                        <img
                          src={m.gifUrl}
                          alt={m.gifTitle || 'Reaction GIF'}
                          className="max-h-36 w-full rounded-lg object-cover border border-[#1E293B]"
                          loading="lazy"
                        />
                        {m.gifTitle && (
                          <div className="text-[10px] text-slate-400">
                            {m.gifTitle}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-slate-200 leading-snug">{m.text}</p>
                    )}
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* GIF Picker Drawer */}
          {showGifPicker && (
            <div className="border-t border-[#1E293B] bg-[#0B1120] p-3 space-y-2.5 max-h-56 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  1-Click Cricket Reactions
                </span>
                <button
                  onClick={() => setShowGifPicker(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {CRICKET_GIF_PRESETS.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => handleSendGif(g)}
                    className="rounded-lg border border-[#1E293B] bg-[#131C31] px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-200 hover:border-amber-500/50"
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {/* GIPHY Search */}
              <div className="pt-1 border-t border-[#1E293B]">
                {GIPHY_API_KEY ? (
                  <>
                    <form onSubmit={handleSearchGiphy} className="flex gap-1.5">
                      <input
                        type="text"
                        value={gifQuery}
                        onChange={(e) => setGifQuery(e.target.value)}
                        placeholder="Search GIPHY..."
                        className="w-full rounded-lg border border-[#1E293B] bg-[#131C31] px-2.5 py-1 text-xs text-white focus:border-amber-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={searchingGifs}
                        className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-bold text-[#0B1120]"
                      >
                        <Search className="h-3.5 w-3.5" />
                      </button>
                    </form>
                    {giphyResults.length > 0 && (
                      <div className="mt-2 grid grid-cols-4 gap-1.5">
                        {giphyResults.map((g) => (
                          <button
                            key={g.id}
                            onClick={() => handleSendGif(g)}
                            className="overflow-hidden rounded-md border border-[#1E293B] hover:border-amber-400"
                          >
                            <img
                              src={g.url}
                              alt={g.label}
                              className="h-14 w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-[10px] text-slate-500">
                    Set <code className="font-mono">VITE_GIPHY_API_KEY</code> for
                    live GIPHY search (using cricket presets above).
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={handleSendText}
            className="flex items-center gap-2 border-t border-[#1E293B] bg-[#0B1120] p-2.5"
          >
            <button
              type="button"
              onClick={() => setShowGifPicker((s) => !s)}
              className={`rounded-xl border p-2 transition ${
                showGifPicker
                  ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                  : 'border-[#1E293B] bg-[#131C31] text-slate-300 hover:text-amber-300'
              }`}
              title="Reaction GIFs"
            >
              <Smile className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                myTeamId ? `Chat as ${myTeamId}...` : 'Chat as Spectator...'
              }
              className="flex-1 rounded-xl border border-[#1E293B] bg-[#131C31] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-amber-500 p-2 text-[#0B1120] hover:bg-amber-400"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
