import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Trophy,
  PlusCircle,
  LogIn,
  Crown,
  Medal,
  Sparkles,
  Users,
  Timer,
  ArrowRightLeft,
  AlertTriangle,
  Globe,
  Lock,
  Radio,
  Eye,
} from 'lucide-react';
import { FRANCHISES } from '../data/franchises';
import { FranchiseLogo } from '../components/FranchiseLogo';
import { BestTeamModal } from '../components/BestTeamModal';
import {
  checkRoomExists,
  createRoom,
  subscribePublicRooms,
} from '../lib/database';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  AuctionMode,
  AuctionRoom,
  FranchiseId,
  RoomVisibility,
  UserProfile,
} from '../types/auction';

interface HomePageProps {
  username: string;
  onSaveUsername: (name: string) => void;
  profiles: UserProfile[];
}

const MODE_OPTIONS: {
  id: AuctionMode;
  title: string;
  desc: string;
  badge: string;
}[] = [
  {
    id: 'mega_fresh',
    title: 'Mega Auction 2027 Fresh',
    desc: '₹120 Cr equal purse, empty squads, full player pool.',
    badge: '₹120 Cr',
  },
  {
    id: 'mega_retention',
    title: 'Mega Auction 2027 Retention',
    desc: '90s Retention Stage (up to 6 at ₹18/14/11/18/14/4 Cr) + live pool.',
    badge: '90s Retain',
  },
  {
    id: 'mini_2027',
    title: 'Mini Auction 2027',
    desc: 'Actual IPL 2027 retained squads & exact remaining purses.',
    badge: '2027 Live',
  },
  {
    id: 'legends',
    title: 'All-Time Legends',
    desc: '₹120 Cr purse, prime-era IPL icons 2008–2026.',
    badge: '2008–2026',
  },
];

const MODE_LABELS: Record<AuctionMode, string> = {
  mega_fresh: 'Mega 2027 Fresh',
  mega_retention: 'Mega 2027 Retention',
  mini_2027: 'Mini Auction 2027',
  legends: 'All-Time Legends',
};

export const HomePage: React.FC<HomePageProps> = ({
  username,
  onSaveUsername,
  profiles,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteParam = (searchParams.get('join') || '').trim().toUpperCase();

  const [nameInput, setNameInput] = useState(username);
  const [joinCode, setJoinCode] = useState(inviteParam);
  const [mode, setMode] = useState<AuctionMode>('mega_retention');
  const [visibility, setVisibility] = useState<RoomVisibility>('public');
  const [bidTimerSec, setBidTimerSec] = useState(12);
  const [tradeTimerMin, setTradeTimerMin] = useState(3);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedProfile, setSelectedProfile] = useState<UserProfile | null>(
    null
  );
  const [publicRooms, setPublicRooms] = useState<AuctionRoom[]>([]);

  // Subscribe to real-time Live Public War Rooms
  useEffect(() => {
    const unsub = subscribePublicRooms(setPublicRooms);
    return () => unsub();
  }, []);

  // Auto-join if ?join=ROOMCODE is present and username is already saved
  useEffect(() => {
    if (inviteParam && inviteParam.length === 6 && username) {
      navigate(`/room/${inviteParam}`, { replace: true });
    }
  }, [inviteParam, username, navigate]);

  const ensureUsername = (): string | null => {
    const clean = nameInput.trim();
    if (clean.length < 2) {
      setError('Enter a Manager Username (at least 2 characters).');
      return null;
    }
    onSaveUsername(clean);
    return clean;
  };

  const handleCreateRoom = async () => {
    setError('');
    const user = ensureUsername();
    if (!user) return;
    if (!isFirebaseConfigured) {
      setError(
        'Firebase Realtime Database env vars (VITE_FIREBASE_*) are required for multiplayer rooms.'
      );
      return;
    }
    setLoading(true);
    try {
      const code = await createRoom(
        user,
        {
          mode,
          bidTimerSec,
          tradeTimerMin,
        },
        visibility
      );
      navigate(`/room/${code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinByCode = async (targetCode: string) => {
    setError('');
    const user = ensureUsername();
    if (!user) return;
    const code = targetCode.trim().toUpperCase();
    if (code.length !== 6) {
      setError('Room code must be 6 characters.');
      return;
    }
    if (!isFirebaseConfigured) {
      setError(
        'Firebase Realtime Database env vars (VITE_FIREBASE_*) are required to join rooms.'
      );
      return;
    }
    setLoading(true);
    try {
      const exists = await checkRoomExists(code);
      if (!exists) {
        setError(`Room #${code} was not found.`);
        return;
      }
      navigate(`/room/${code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join room');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleJoinByCode(joinCode);
  };

  // Dynamic Franchise Purse Preview metadata reacting to `mode`
  const pursePreviewMeta = useMemo(() => {
    switch (mode) {
      case 'mega_fresh':
        return {
          heading: 'IPL 2027 FRANCHISES & STARTING PURSES',
          subtitle:
            'Fresh Mega Auction • Equal ₹120.00 Cr purse & empty squads (0/25)',
        };
      case 'mega_retention':
        return {
          heading: 'IPL 2027 FRANCHISES & RETENTION CAP',
          subtitle:
            'Up to 6 retentions (₹18/14/11/18/14/4 Cr slabs) deducted from ₹120.00 Cr',
        };
      case 'mini_2027':
        return {
          heading: 'IPL 2027 FRANCHISES & POST-RETENTION PURSES',
          subtitle:
            'Official IPL 2027 Mini Auction remaining purses & open squad slots',
        };
      case 'legends':
        return {
          heading: 'ALL-TIME LEGENDS FRANCHISES & PURSES',
          subtitle:
            'Prime-era IPL icons pool • Equal ₹120.00 Cr purse & empty squads',
        };
    }
  }, [mode]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-8">
      {!isFirebaseConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-300">
              Firebase Environment Variables Not Configured
            </p>
            <p className="mt-0.5 text-xs text-amber-200/80">
              Add <code className="font-mono">VITE_FIREBASE_API_KEY</code>,{' '}
              <code className="font-mono">VITE_FIREBASE_DATABASE_URL</code>, and{' '}
              <code className="font-mono">VITE_FIREBASE_PROJECT_ID</code> (see{' '}
              <code className="font-mono">.env.example</code>) in Vercel Project
              Settings to enable live multiplayer rooms and the GC Hall of Fame.
            </p>
          </div>
        </div>
      )}

      {inviteParam && !username && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs sm:text-sm text-emerald-200">
          <Sparkles className="h-5 w-5 shrink-0 text-emerald-400" />
          <span>
            You were invited to Room <strong>#{inviteParam}</strong>! Enter your
            Manager Username below and tap <strong>Join</strong>.
          </span>
        </div>
      )}

      {/* Hero + Manager Identity + Room Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Create & Join */}
        <div className="lg:col-span-7 space-y-6">
          <div className="glass-card gold-glow rounded-2xl p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <Sparkles className="h-3.5 w-3.5" /> Live Multiplayer IPL 2027
              </span>
              <span className="text-xs text-slate-400">
                No password required • Instant War Room
              </span>
            </div>

            <h1 className="mt-3 font-broadcast text-3xl font-bold tracking-wide text-white sm:text-4xl">
              ENTER THE <span className="text-amber-400">AUCTION WAR</span> ROOM
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Claim one of the 10 IPL franchises, battle rivals on the live hammer,
              execute post-auction trades, and chase the Grand Championship.
            </p>

            {/* Manager Username */}
            <div className="mt-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Manager Username
              </label>
              <input
                type="text"
                maxLength={20}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setError('');
                }}
                placeholder="e.g. Dhoni07, Strategist_VK"
                className="mt-1.5 w-full rounded-xl border border-[#1E293B] bg-[#0B1120] px-4 py-3 text-sm font-medium text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>

            {/* Mode Selector */}
            <div className="mt-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Select Auction Mode
              </label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {MODE_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      mode === m.id
                        ? 'border-amber-500 bg-amber-500/10 shadow-md shadow-amber-500/10'
                        : 'border-[#1E293B] bg-[#0B1120]/70 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">
                        {m.title}
                      </span>
                      <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
                        {m.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400 leading-snug">
                      {m.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Public vs Private Visibility Toggle */}
            <div className="mt-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Room Visibility
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#1E293B] bg-[#0B1120] p-1">
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                    visibility === 'public'
                      ? 'bg-emerald-500 text-[#0B1120] shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5 shrink-0" />
                  <span>Public Room</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                    visibility === 'private'
                      ? 'bg-amber-500 text-[#0B1120] shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Private (Invite / Code Only)</span>
                </button>
              </div>
            </div>

            {/* Timers */}
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#1E293B] bg-[#0B1120]/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                    <Timer className="h-3.5 w-3.5 text-amber-400" /> Bid Timer
                  </span>
                  <span className="font-bold text-amber-400">{bidTimerSec}s</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={20}
                  step={1}
                  value={bidTimerSec}
                  onChange={(e) => setBidTimerSec(Number(e.target.value))}
                  className="mt-2 w-full accent-amber-500"
                />
              </div>

              <div className="rounded-xl border border-[#1E293B] bg-[#0B1120]/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-amber-400" /> Trade
                    Window
                  </span>
                  <span className="font-bold text-amber-400">
                    {tradeTimerMin}m
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={5}
                  step={1}
                  value={tradeTimerMin}
                  onChange={(e) => setTradeTimerMin(Number(e.target.value))}
                  className="mt-2 w-full accent-amber-500"
                />
              </div>
            </div>

            {error && (
              <p className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            {/* Action Buttons */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                onClick={handleCreateRoom}
                disabled={loading}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-5 py-3 text-sm font-extrabold text-[#0B1120] shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
              >
                <PlusCircle className="h-4 w-4 stroke-[2.5]" />
                Create 6-Char Room
              </button>

              <form onSubmit={handleJoinSubmit} className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(e.target.value.toUpperCase());
                    setError('');
                  }}
                  placeholder="CODE (e.g. WAR7X2)"
                  className="w-full min-h-[48px] rounded-xl border border-[#1E293B] bg-[#0B1120] px-3 py-3 text-center font-broadcast text-base font-bold uppercase tracking-widest text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm font-bold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4" />
                  Join
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Right: GC Hall of Fame */}
        <div className="lg:col-span-5">
          <div className="glass-card flex h-full flex-col rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
              <div>
                <h2 className="flex items-center gap-2 font-broadcast text-2xl font-bold text-white">
                  <Crown className="h-5 w-5 text-amber-400" />
                  GC HALL OF FAME
                </h2>
                <p className="text-xs text-slate-400">
                  Permanent Cloud Leaderboard • Click any row for Best XI+1
                </p>
              </div>
              <span className="rounded-lg border border-[#1E293B] bg-[#0B1120] px-2.5 py-1 text-xs font-semibold text-slate-300">
                <Users className="mr-1 inline h-3.5 w-3.5 text-amber-400" />
                {profiles.length}
              </span>
            </div>

            <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto max-h-[460px] pr-1">
              {profiles.length === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#1E293B] bg-[#0B1120]/50 p-6 text-center">
                  <Trophy className="h-9 w-9 text-slate-600 mb-2" />
                  <p className="text-sm font-medium text-slate-300">
                    No Championships Recorded Yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Complete a multiplayer auction to etch your franchise &amp; Best
                    Playing 12 into the Hall of Fame.
                  </p>
                </div>
              ) : (
                profiles.map((prof, idx) => (
                  <button
                    key={prof.username}
                    onClick={() => prof.bestTeam && setSelectedProfile(prof)}
                    className="w-full rounded-xl border border-[#1E293B] bg-[#0B1120]/80 p-3 text-left transition hover:border-amber-500/40 hover:bg-[#0B1120]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                            idx === 0
                              ? 'bg-amber-500 text-[#0B1120]'
                              : idx === 1
                              ? 'bg-slate-300 text-[#0B1120]'
                              : idx === 2
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-white">
                            {prof.username}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span>{prof.auctionsPlayed} Played</span>
                            <span>•</span>
                            <span className="text-amber-400 font-semibold">
                              {prof.titlesWon} Titles
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 text-sky-300">
                              <Medal className="h-3 w-3" /> {prof.podiumFinishes}
                            </span>
                          </div>
                        </div>
                      </div>

                      {prof.bestTeam ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <FranchiseLogo id={prof.bestTeam.franchiseId} size={28} />
                          <div className="text-right">
                            <div className="text-xs font-bold text-amber-300">
                              {prof.bestTeam.rating.toFixed(1)} GC
                            </div>
                            <div className="text-[10px] text-slate-400 underline">
                              Best XI+1
                            </div>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">No XII</span>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Public War Rooms Feed */}
      <div className="glass-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-broadcast text-xl font-bold tracking-wide text-white sm:text-2xl">
              <Radio className="h-5 w-5 text-emerald-400 animate-pulse" />
              LIVE PUBLIC WAR ROOMS — TAP TO JOIN
            </h2>
            <p className="text-xs text-slate-400">
              Active public lobbies &amp; live auctions from the last 3 hours •
              Private rooms stay hidden
            </p>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
            {publicRooms.length} Open
          </span>
        </div>

        {publicRooms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#1E293B] bg-[#0B1120]/50 p-6 text-center text-xs text-slate-400">
            No live public war rooms right now. Create a Public Room above to
            appear here!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {publicRooms.map((r) => {
              const takenSet = new Set<FranchiseId>(
                r.takenTeams ??
                  FRANCHISES.filter((f) => Boolean(r.teams?.[f.id]?.owner)).map(
                    (f) => f.id
                  )
              );
              const claimedCount = r.playerCount ?? takenSet.size;
              const isFullOrLive = claimedCount >= 10 || r.status === 'live';
              const rMode = r.mode ?? r.config?.mode ?? 'mega_retention';

              return (
                <div
                  key={r.code}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0B1120]/85 p-4 transition hover:border-amber-500/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-broadcast text-base font-bold tracking-widest text-amber-300 border border-amber-500/30">
                          #{r.roomCode ?? r.code}
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-300">
                          {MODE_LABELS[rMode]}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            r.status === 'live'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {r.status === 'live' ? 'LIVE' : 'LOBBY'}
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs text-slate-300">
                        Host: <strong className="text-white">{r.hostName ?? r.host}</strong>{' '}
                        •{' '}
                        <span className="text-amber-400 font-semibold">
                          {claimedCount}/10 Franchises Claimed
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleJoinByCode(r.code)}
                      disabled={loading}
                      className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                        isFullOrLive
                          ? 'border border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                          : 'bg-amber-500 text-[#0B1120] hover:bg-amber-400'
                      }`}
                    >
                      {isFullOrLive ? (
                        <>
                          <Eye className="h-3.5 w-3.5" /> Spectate
                        </>
                      ) : (
                        <>
                          <LogIn className="h-3.5 w-3.5" /> Join Room
                        </>
                      )}
                    </button>
                  </div>

                  {/* 10 Franchise Mini-Badges */}
                  <div className="flex flex-wrap gap-1.5">
                    {FRANCHISES.map((f) => {
                      const isTaken = takenSet.has(f.id);
                      return (
                        <span
                          key={f.id}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold border ${
                            isTaken
                              ? 'border-slate-700 bg-slate-800/80 text-slate-500 line-through'
                              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          }`}
                        >
                          {f.id}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dynamic 10 IPL Franchises Purse Preview Card */}
      <div className="glass-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-broadcast text-xl font-bold tracking-wide text-white">
              {pursePreviewMeta.heading}
            </h2>
            <p className="text-xs text-slate-400">{pursePreviewMeta.subtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {FRANCHISES.map((f) => {
            const purseLine =
              mode === 'mini_2027'
                ? `₹${f.miniPurse2027.toFixed(2)} Cr • ${f.miniSquadCount2027}/25`
                : mode === 'mega_retention'
                ? '₹120.00 Cr (Pre-Retain)'
                : '₹120.00 Cr';

            const subLine =
              mode === 'mega_fresh' || mode === 'legends'
                ? '0/25 Squad'
                : f.shortName;

            return (
              <div
                key={f.id}
                className="flex items-center gap-3 rounded-xl border border-[#1E293B] bg-[#0B1120]/80 p-3 transition hover:border-slate-600"
                style={{ borderLeftWidth: '3px', borderLeftColor: f.color }}
              >
                <FranchiseLogo id={f.id} size={38} />
                <div className="min-w-0">
                  <div className="font-broadcast text-base font-bold text-white leading-tight">
                    {f.id}
                  </div>
                  <div className="truncate text-[11px] text-slate-400">
                    {subLine}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-amber-400 leading-tight">
                    {purseLine}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <BestTeamModal
        username={selectedProfile?.username ?? ''}
        bestTeam={selectedProfile?.bestTeam}
        onClose={() => setSelectedProfile(null)}
      />
    </div>
  );
};
