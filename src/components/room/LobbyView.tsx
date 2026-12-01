import React, { useState } from 'react';
import {
  Copy,
  Check,
  Lock,
  Play,
  Sliders,
  Timer,
  ArrowRightLeft,
  Users,
  Globe,
} from 'lucide-react';
import { FRANCHISES, MEGA_PURSE } from '../../data/franchises';
import { FranchiseLogo } from '../FranchiseLogo';
import {
  claimTeam,
  startRoomAuction,
  updateRoomConfig,
  updateRoomVisibility,
} from '../../lib/database';
import {
  AuctionMode,
  AuctionRoom,
  FranchiseId,
  Player,
} from '../../types/auction';

interface LobbyViewProps {
  room: AuctionRoom;
  username: string;
  isHost: boolean;
  players: Player[];
}

const MODES: { id: AuctionMode; label: string; sub: string }[] = [
  { id: 'mega_fresh', label: 'Mega 2027 Fresh', sub: '₹120 Cr • Empty Squads' },
  { id: 'mega_retention', label: 'Mega 2027 Retention', sub: '90s Retain • ₹18/14/11/18/14/4' },
  { id: 'mini_2027', label: 'Mini Auction 2027', sub: '2027 Squads & Exact Purses' },
  { id: 'legends', label: 'All-Time Legends', sub: '₹120 Cr • 2008–2026 Icons' },
];

export const LobbyView: React.FC<LobbyViewProps> = ({
  room,
  username,
  isHost,
  players,
}) => {
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);
  const [claimError, setClaimError] = useState('');

  const claimedCount = FRANCHISES.filter((f) => Boolean(room.teams?.[f.id]?.owner)).length;
  const myTeam = FRANCHISES.find((f) => room.teams?.[f.id]?.owner === username)?.id;
  const roomVisibility = room.visibility ?? 'public';

  const handleCopyInvite = () => {
    const inviteUrl = `${window.location.origin}/?join=${room.code}`;
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleVisibility = async () => {
    if (!isHost) return;
    const next = roomVisibility === 'public' ? 'private' : 'public';
    await updateRoomVisibility(room.code, next);
  };

  const handleClaim = async (teamId: FranchiseId) => {
    setClaimError('');
    const res = await claimTeam(room.code, teamId, username);
    if (!res.ok && res.error) setClaimError(res.error);
  };

  const handleConfigChange = async (
    patch: Partial<AuctionRoom['config']>
  ) => {
    if (!isHost) return;
    await updateRoomConfig(room.code, { ...room.config, ...patch });
  };

  const handleStart = async () => {
    if (!isHost || claimedCount === 0) return;
    setStarting(true);
    try {
      await startRoomAuction(room, players);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Room Header */}
      <div className="glass-card gold-glow flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-amber-500/20 px-2.5 py-1 font-broadcast text-lg font-bold tracking-widest text-amber-300 border border-amber-500/40">
              ROOM #{room.code}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider border ${
                roomVisibility === 'public'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              {roomVisibility === 'public' ? (
                <>
                  <Globe className="h-3 w-3" /> PUBLIC
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" /> PRIVATE
                </>
              )}
            </span>
            {isHost && (
              <button
                onClick={handleToggleVisibility}
                className="rounded-lg border border-[#1E293B] bg-[#0B1120] px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-amber-500/40 hover:text-white"
              >
                Switch to {roomVisibility === 'public' ? 'Private' : 'Public'}
              </button>
            )}
            <span className="text-xs text-slate-400">
              Host: <strong className="text-white">{room.host}</strong>
            </span>
          </div>
          <h1 className="mt-2 font-broadcast text-2xl font-bold text-white sm:text-3xl">
            FRANCHISE CLAIM LOBBY
          </h1>
          <p className="text-xs text-slate-400">
            Claim your IPL franchise below. Live claim locking prevents duplicate owners.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleCopyInvite}
            className="flex items-center gap-2 rounded-xl border border-[#1E293B] bg-[#0B1120] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-amber-500/40"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" /> Invite Link Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-amber-400" /> Copy Invite Link
              </>
            )}
          </button>

          {isHost && (
            <button
              onClick={handleStart}
              disabled={starting || claimedCount === 0}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-6 py-2.5 text-sm font-extrabold text-[#0B1120] shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              {starting ? 'Starting...' : 'Start Auction'}
            </button>
          )}
        </div>
      </div>

      {/* Host Config Bar */}
      <div className="glass-card rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Sliders className="h-4 w-4 text-amber-400" />
            Match Settings {isHost ? '(Host Controls)' : '(Read Only)'}
          </h2>
          <span className="flex items-center gap-1.5 text-xs text-slate-400">
            <Users className="h-3.5 w-3.5 text-amber-400" />
            {claimedCount}/10 Franchises Claimed
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MODES.map((m) => (
              <button
                key={m.id}
                disabled={!isHost}
                onClick={() => handleConfigChange({ mode: m.id })}
                className={`rounded-xl border p-2.5 text-left transition ${
                  room.config.mode === m.id
                    ? 'border-amber-500 bg-amber-500/15'
                    : 'border-[#1E293B] bg-[#0B1120]/70 hover:border-slate-600'
                } disabled:cursor-default`}
              >
                <div className="text-xs font-bold text-white">{m.label}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">{m.sub}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#1E293B] bg-[#0B1120]/70 p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1 text-slate-400">
                  <Timer className="h-3 w-3 text-amber-400" /> Bid
                </span>
                <span className="font-bold text-amber-400">
                  {room.config.bidTimerSec}s
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={20}
                disabled={!isHost}
                value={room.config.bidTimerSec}
                onChange={(e) =>
                  handleConfigChange({ bidTimerSec: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-amber-500"
              />
            </div>

            <div className="rounded-xl border border-[#1E293B] bg-[#0B1120]/70 p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1 text-slate-400">
                  <ArrowRightLeft className="h-3 w-3 text-amber-400" /> Trade
                </span>
                <span className="font-bold text-amber-400">
                  {room.config.tradeTimerMin}m
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={5}
                disabled={!isHost}
                value={room.config.tradeTimerMin}
                onChange={(e) =>
                  handleConfigChange({ tradeTimerMin: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-amber-500"
              />
            </div>
          </div>
        </div>
      </div>

      {claimError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {claimError}
        </div>
      )}

      {/* 10-Team Claim Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {FRANCHISES.map((f) => {
          const teamState = room.teams?.[f.id];
          const owner = teamState?.owner;
          const isMine = owner === username;
          const isLockedByOther = Boolean(owner && !isMine);
          const startingPurse =
            room.config.mode === 'mini_2027' ? f.miniPurse2027 : MEGA_PURSE;

          return (
            <button
              key={f.id}
              onClick={() => handleClaim(f.id)}
              disabled={isLockedByOther}
              className={`glass-card group relative flex flex-col justify-between rounded-2xl p-4 text-left transition ${
                isMine
                  ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/60'
                  : isLockedByOther
                  ? 'opacity-65 cursor-not-allowed'
                  : 'hover:border-slate-500 hover:-translate-y-0.5'
              }`}
              style={{ borderTopWidth: '3px', borderTopColor: f.color }}
            >
              <div className="flex items-start justify-between gap-2">
                <FranchiseLogo id={f.id} size={46} />
                {isMine ? (
                  <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#0B1120]">
                    Your Team
                  </span>
                ) : isLockedByOther ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                    <Lock className="h-3 w-3 text-rose-400" /> Locked
                  </span>
                ) : (
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    Open
                  </span>
                )}
              </div>

              <div className="mt-3">
                <div className="font-broadcast text-xl font-bold text-white">
                  {f.id}
                </div>
                <div className="truncate text-xs text-slate-400">{f.name}</div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#1E293B] pt-2.5 text-xs">
                <span className="text-slate-400">Purse</span>
                <span className="font-bold text-amber-400">
                  ₹{startingPurse.toFixed(2)} Cr
                </span>
              </div>

              <div className="mt-1.5 text-[11px] font-medium truncate">
                {owner ? (
                  <span className={isMine ? 'text-amber-300' : 'text-slate-300'}>
                    Manager: {owner}
                  </span>
                ) : (
                  <span className="text-slate-500 group-hover:text-amber-400">
                    Click to claim franchise
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {!myTeam && (
        <p className="text-center text-xs text-amber-300/90">
          Pick one of the open franchises above to participate in bidding!
        </p>
      )}
    </div>
  );
};
