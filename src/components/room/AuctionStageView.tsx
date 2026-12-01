import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Gavel,
  Globe,
  Pause,
  Play,
  FastForward,
  Sparkles,
  Users,
  X,
  TrendingUp,
} from 'lucide-react';
import {
  FRANCHISES,
  FRANCHISE_MAP,
  MAX_OVERSEAS_SQUAD,
  MAX_SQUAD_SIZE,
} from '../../data/franchises';
import { FranchiseLogo } from '../FranchiseLogo';
import {
  getPlayerSetName,
  placeBid,
  resolveCurrentLot,
  skipToTradeWindow,
  togglePauseLot,
} from '../../lib/database';
import { formatCr, getNextBidIncrement, roundCr } from '../../lib/scoring';
import { AuctionRoom, FranchiseId, Player } from '../../types/auction';

interface AuctionStageViewProps {
  room: AuctionRoom;
  username: string;
  myTeamId: FranchiseId | null;
  isHost: boolean;
  players: Player[];
}

export const AuctionStageView: React.FC<AuctionStageViewProps> = ({
  room,
  username,
  myTeamId,
  isHost,
  players,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(room.config.bidTimerSec);
  const [bidError, setBidError] = useState('');
  const [inspectTeam, setInspectTeam] = useState<FranchiseId | null>(null);
  const resolvedLotIndexRef = useRef<number | null>(null);

  const lot = room.currentLot;
  const currentPlayer = useMemo(() => {
    if (!lot) return null;
    return players.find((p) => p.id === lot.playerId) ?? null;
  }, [lot, players]);

  // Reset guard whenever lot changes
  useEffect(() => {
    if (lot && resolvedLotIndexRef.current !== lot.playerIndex) {
      // Ready for new lot
    }
    setBidError('');
  }, [lot?.playerIndex]);

  // Synced countdown + host auto-hammer
  useEffect(() => {
    if (!lot) return;
    const tick = () => {
      if (lot.paused) {
        const rem = Math.ceil(
          (lot.remainingMsOnPause ?? room.config.bidTimerSec * 1000) / 1000
        );
        setSecondsLeft(Math.max(0, rem));
        return;
      }
      const leftMs = lot.endsAt - Date.now();
      const leftSec = Math.max(0, Math.ceil(leftMs / 1000));
      setSecondsLeft(leftSec);

      if (
        isHost &&
        leftMs <= 0 &&
        resolvedLotIndexRef.current !== lot.playerIndex
      ) {
        resolvedLotIndexRef.current = lot.playerIndex;
        resolveCurrentLot(room, players);
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [lot, isHost, room, players]);

  const myTeam = myTeamId ? room.teams[myTeamId] : null;
  const mySquad = myTeam?.squad ?? [];
  const myOverseas = mySquad.filter((p) => p.isOverseas).length;

  const minNextBid = useMemo(() => {
    if (!lot || !currentPlayer) return 0;
    if (!lot.highestBidder) return roundCr(currentPlayer.basePrice);
    return roundCr(lot.currentBid + getNextBidIncrement(lot.currentBid));
  }, [lot, currentPlayer]);

  const handleBid = async (amount: number) => {
    if (!myTeamId || !currentPlayer || !lot) return;
    setBidError('');
    const res = await placeBid(room, myTeamId, username, amount, currentPlayer);
    if (!res.ok && res.error) setBidError(res.error);
  };

  const handleManualHammer = async () => {
    if (!isHost || !lot) return;
    resolvedLotIndexRef.current = lot.playerIndex;
    await resolveCurrentLot(room, players);
  };

  if (!lot || !currentPlayer) {
    return (
      <div className="glass-card rounded-2xl p-12 text-center">
        <h2 className="font-broadcast text-2xl font-bold text-white">
          Pool Completed
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Transitioning to Trade Window...
        </p>
        {isHost && (
          <button
            onClick={() => skipToTradeWindow(room)}
            className="mt-4 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-[#0B1120]"
          >
            Enter Trade Window
          </button>
        )}
      </div>
    );
  }

  const timerPct = Math.min(
    100,
    Math.max(0, (secondsLeft / room.config.bidTimerSec) * 100)
  );
  const highestMeta = lot.highestBidder
    ? FRANCHISE_MAP[lot.highestBidder]
    : null;

  const canMyTeamBid =
    Boolean(myTeamId) &&
    !lot.paused &&
    lot.highestBidder !== myTeamId &&
    mySquad.length < MAX_SQUAD_SIZE &&
    (!currentPlayer.isOverseas || myOverseas < MAX_OVERSEAS_SQUAD) &&
    (myTeam?.purse ?? 0) >= minNextBid;

  return (
    <div className="space-y-6">
      {/* Top Broadcast Ticker */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-md bg-amber-500/20 px-2.5 py-1 font-broadcast text-sm font-bold text-amber-300 border border-amber-500/30">
            LOT #{lot.playerIndex + 1} / {room.poolOrder?.length ?? 0}
          </span>
          <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-sky-300">
            SET: {getPlayerSetName(currentPlayer)}
          </span>
          <span className="text-xs font-medium text-slate-400">
            Room #{room.code} •{' '}
            <span className="text-slate-200 uppercase">
              {room.config.mode.replace('_', ' ')}
            </span>
          </span>
        </div>

        {isHost && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => togglePauseLot(room)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B1120] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-500/40"
            >
              {lot.paused ? (
                <>
                  <Play className="h-3.5 w-3.5 text-emerald-400" /> Resume
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-amber-400" /> Pause
                </>
              )}
            </button>
            <button
              onClick={handleManualHammer}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-[#0B1120] hover:bg-emerald-400"
            >
              <Gavel className="h-3.5 w-3.5" /> Hammer Now
            </button>
            <button
              onClick={() => skipToTradeWindow(room)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
            >
              <FastForward className="h-3.5 w-3.5" /> End Pool → Trade
            </button>
          </div>
        )}
      </div>

      {/* AI Auctioneer Short Note Banner */}
      {room.lastSaleNote && (
        <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-[#131C31] to-[#131C31] px-5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            {room.lastSaleNote.teamId ? (
              <FranchiseLogo id={room.lastSaleNote.teamId} size={32} />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-400">
                <Gavel className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                  <Sparkles className="h-3 w-3" /> AI Auctioneer Short Note
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    room.lastSaleNote.tag === 'STEAL'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : room.lastSaleNote.tag === 'PURSE_BREAKER' ||
                        room.lastSaleNote.tag === 'OVERPAY'
                      ? 'bg-rose-500/20 text-rose-300'
                      : room.lastSaleNote.tag === 'SMAT_GEM'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {room.lastSaleNote.tag.replace('_', ' ')}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-100 leading-snug">
                {room.lastSaleNote.note}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Broadcast Stage */}
        <div className="lg:col-span-8 space-y-5">
          <div
            className="glass-card gold-glow relative overflow-hidden rounded-2xl p-6 sm:p-7"
            style={{
              borderColor: highestMeta ? highestMeta.color : '#1E293B',
            }}
          >
            {/* Countdown Progress Bar */}
            <div className="absolute inset-x-0 top-0 h-1.5 bg-[#0B1120]">
              <div
                className={`h-full transition-all duration-200 ${
                  secondsLeft <= 3 ? 'bg-rose-500' : 'bg-amber-400'
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>

            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
              {/* Player Info */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-amber-500 px-2.5 py-0.5 text-xs font-extrabold text-[#0B1120]">
                    {currentPlayer.role}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#0B1120] px-2.5 py-0.5 text-xs font-medium text-slate-200">
                    {currentPlayer.isOverseas && (
                      <Globe className="h-3.5 w-3.5 text-sky-400" />
                    )}
                    {currentPlayer.country}
                  </span>
                  {currentPlayer.isUncapped && (
                    <span className="rounded-lg bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300 border border-emerald-500/30">
                      UNCAPPED
                    </span>
                  )}
                  {currentPlayer.era && (
                    <span className="rounded-lg bg-purple-500/20 px-2.5 py-0.5 text-xs font-bold text-purple-300 border border-purple-500/30">
                      {currentPlayer.era}
                    </span>
                  )}
                </div>

                <h2 className="font-broadcast text-3xl font-bold tracking-wide text-white sm:text-5xl break-words">
                  {currentPlayer.name}
                </h2>

                <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    {currentPlayer.pool === 'smat2027'
                      ? 'SMAT Form'
                      : currentPlayer.pool === 'legends'
                      ? 'Prime Era Form'
                      : '2-Yr IPL Form (2025–26)'}
                    : {currentPlayer.rating}
                  </span>
                  <span>
                    Base:{' '}
                    <strong className="text-white">
                      {formatCr(currentPlayer.basePrice)}
                    </strong>
                  </span>
                  {currentPlayer.stats?.specialty && (
                    <span className="text-slate-400">
                      • {currentPlayer.stats.specialty}
                    </span>
                  )}
                </div>

                {/* Stat Chips */}
                {currentPlayer.stats && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {currentPlayer.stats.matches !== undefined && (
                      <span className="rounded-lg border border-[#1E293B] bg-[#0B1120]/80 px-2.5 py-1 text-xs text-slate-300">
                        MAT: <strong>{currentPlayer.stats.matches}</strong>
                      </span>
                    )}
                    {currentPlayer.stats.runs !== undefined && (
                      <span className="rounded-lg border border-[#1E293B] bg-[#0B1120]/80 px-2.5 py-1 text-xs text-slate-300">
                        RUNS: <strong>{currentPlayer.stats.runs}</strong>
                      </span>
                    )}
                    {currentPlayer.stats.strikeRate !== undefined && (
                      <span className="rounded-lg border border-[#1E293B] bg-[#0B1120]/80 px-2.5 py-1 text-xs text-slate-300">
                        SR: <strong>{currentPlayer.stats.strikeRate}</strong>
                      </span>
                    )}
                    {currentPlayer.stats.wickets !== undefined && (
                      <span className="rounded-lg border border-[#1E293B] bg-[#0B1120]/80 px-2.5 py-1 text-xs text-slate-300">
                        WKTS: <strong>{currentPlayer.stats.wickets}</strong>
                      </span>
                    )}
                    {currentPlayer.stats.economy !== undefined && (
                      <span className="rounded-lg border border-[#1E293B] bg-[#0B1120]/80 px-2.5 py-1 text-xs text-slate-300">
                        ECON: <strong>{currentPlayer.stats.economy}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Synchronized Circular SVG Countdown Timer Ring */}
              <div className="flex shrink-0 flex-row items-center gap-4 md:flex-col md:items-end">
                {(() => {
                  const radius = 40;
                  const circumference = 2 * Math.PI * radius;
                  const dashOffset = circumference * (1 - timerPct / 100);
                  const ringColor =
                    secondsLeft > 6
                      ? '#10B981'
                      : secondsLeft >= 4
                      ? '#F59E0B'
                      : '#F43F5E';
                  const textClass =
                    secondsLeft > 6
                      ? 'text-emerald-400'
                      : secondsLeft >= 4
                      ? 'text-amber-400'
                      : 'text-rose-400 animate-pulse';

                  return (
                    <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-[#0B1120] border border-[#1E293B]">
                      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
                        <circle
                          cx="48"
                          cy="48"
                          r={radius}
                          fill="none"
                          stroke="#1E293B"
                          strokeWidth="6"
                        />
                        <circle
                          cx="48"
                          cy="48"
                          r={radius}
                          fill="none"
                          stroke={lot.paused ? '#64748B' : ringColor}
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={dashOffset}
                          className="transition-all duration-200"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          {lot.paused ? 'PAUSED' : 'TIMER'}
                        </span>
                        <span
                          className={`font-broadcast text-3xl font-bold leading-none ${
                            lot.paused ? 'text-slate-400' : textClass
                          }`}
                        >
                          {secondsLeft}s
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Current Bid & Highest Bidder Banner */}
            <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-[#1E293B] bg-[#0B1120]/90 p-4 sm:grid-cols-2">
              <div>
                <div className="text-xs uppercase tracking-wider text-slate-400">
                  {lot.highestBidder ? 'Current Highest Bid' : 'Opening Base Price'}
                </div>
                <div className="mt-1 font-broadcast text-4xl font-bold text-amber-400">
                  {formatCr(lot.currentBid)}
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3">
                {lot.highestBidder && highestMeta ? (
                  <>
                    <div className="text-left sm:text-right">
                      <div className="text-xs text-slate-400">Leading Franchise</div>
                      <div className="font-broadcast text-2xl font-bold text-white">
                        {lot.highestBidder}
                      </div>
                      <div className="text-xs text-amber-300">
                        {lot.highestBidderName}
                      </div>
                    </div>
                    <FranchiseLogo id={lot.highestBidder} size={52} />
                  </>
                ) : (
                  <div className="text-sm font-medium text-slate-500">
                    Awaiting Opening Paddle...
                  </div>
                )}
              </div>
            </div>

            {/* My Bidding Controls */}
            {myTeamId ? (
              <div className="mt-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 text-slate-300">
                    <FranchiseLogo id={myTeamId} size={22} />
                    Bidding as <strong className="text-white">{myTeamId}</strong> •
                    Purse:{' '}
                    <strong className="text-amber-400">
                      {formatCr(myTeam?.purse ?? 0)}
                    </strong>
                  </span>
                  <span className="text-slate-400">
                    Squad: {mySquad.length}/{MAX_SQUAD_SIZE} • Overseas:{' '}
                    {myOverseas}/{MAX_OVERSEAS_SQUAD}
                  </span>
                </div>

                {bidError && (
                  <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
                    {bidError}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <button
                    onClick={() => handleBid(minNextBid)}
                    disabled={!canMyTeamBid}
                    className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 py-3.5 px-3 text-xs sm:text-sm font-extrabold text-[#0B1120] shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-40"
                  >
                    <Gavel className="h-4 w-4 shrink-0" />
                    {lot.highestBidder
                      ? `+${Math.round(
                          getNextBidIncrement(lot.currentBid) * 100
                        )}L (${formatCr(minNextBid)})`
                      : `Open ${formatCr(minNextBid)}`}
                  </button>

                  {[0.5, 1.0, 2.0].map((jump) => {
                    const target = roundCr(lot.currentBid + jump);
                    const disabled =
                      !canMyTeamBid || (myTeam?.purse ?? 0) < target;
                    return (
                      <button
                        key={jump}
                        onClick={() => handleBid(target)}
                        disabled={disabled}
                        className="rounded-xl border border-amber-500/40 bg-amber-500/10 py-3.5 px-3 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-35"
                      >
                        +₹{jump.toFixed(2)} Cr ({formatCr(target)})
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-[#1E293B] bg-[#0B1120]/70 p-3 text-center text-xs text-slate-400">
                You are in Spectator Mode (no franchise claimed in this room).
              </div>
            )}
          </div>

          {/* Live Bid History */}
          <div className="glass-card rounded-2xl p-5">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <TrendingUp className="h-4 w-4 text-amber-400" /> Live Bid Feed
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {(lot.history ?? []).length === 0 ? (
                <span className="text-xs text-slate-500">
                  No bids placed yet on this lot.
                </span>
              ) : (
                (lot.history ?? []).map((b, i) => (
                  <div
                    key={`${b.timestamp}_${i}`}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                      i === 0
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                        : 'border-[#1E293B] bg-[#0B1120] text-slate-300'
                    }`}
                  >
                    <FranchiseLogo id={b.teamId} size={18} />
                    <span className="font-bold">{b.teamId}</span>
                    <span className="text-amber-400 font-semibold">
                      {formatCr(b.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: 10-Team Live Purse & Squad Tracker */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
            <h3 className="flex items-center gap-2 font-broadcast text-xl font-bold text-white">
              <Users className="h-5 w-5 text-amber-400" />
              FRANCHISE PURSES
            </h3>
            <span className="text-[11px] text-slate-400">Click to inspect</span>
          </div>

          <div className="mt-3 space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {FRANCHISES.map((f) => {
              const t = room.teams[f.id];
              const sq = t?.squad ?? [];
              const ov = sq.filter((p) => p.isOverseas).length;
              const isLeading = lot.highestBidder === f.id;

              return (
                <button
                  key={f.id}
                  onClick={() => setInspectTeam(f.id)}
                  className={`w-full flex items-center justify-between rounded-xl border p-2.5 text-left transition ${
                    isLeading
                      ? 'border-amber-500 bg-amber-500/15'
                      : 'border-[#1E293B] bg-[#0B1120]/80 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FranchiseLogo id={f.id} size={32} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-broadcast text-base font-bold text-white">
                          {f.id}
                        </span>
                        {t?.owner && (
                          <span className="truncate text-[11px] text-slate-400">
                            • {t.owner}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Squad {sq.length}/{MAX_SQUAD_SIZE} • OS {ov}/
                        {MAX_OVERSEAS_SQUAD}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-amber-400">
                      {formatCr(t?.purse ?? 0)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Inspect Squad Modal */}
      {inspectTeam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setInspectTeam(null)}
        >
          <div
            className="glass-card w-full max-w-lg rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-3">
                <FranchiseLogo id={inspectTeam} size={38} />
                <div>
                  <h3 className="font-broadcast text-2xl font-bold text-white">
                    {FRANCHISE_MAP[inspectTeam].name}
                  </h3>
                  <p className="text-xs text-amber-400 font-semibold">
                    Purse Left: {formatCr(room.teams[inspectTeam]?.purse ?? 0)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectTeam(null)}
                className="rounded-lg border border-[#1E293B] p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2 max-h-80 overflow-y-auto pr-1">
              {(room.teams[inspectTeam]?.squad ?? []).length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No players in squad yet.
                </p>
              ) : (
                (room.teams[inspectTeam]?.squad ?? []).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-[#1E293B] bg-[#0B1120] px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{p.name}</span>{' '}
                      <span className="text-slate-400">
                        ({p.role} • OVR {p.rating})
                      </span>
                    </div>
                    <span className="font-bold text-amber-400">
                      {formatCr(p.boughtFor)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
