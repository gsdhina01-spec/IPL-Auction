import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, CheckCircle2, Clock, Sparkles, Globe, ArrowRight } from 'lucide-react';
import { FRANCHISES, MEGA_PURSE, RETENTION_SLABS } from '../../data/franchises';
import { FranchiseLogo } from '../FranchiseLogo';
import { finalizeRetentionStage, saveTeamRetentions } from '../../lib/database';
import { formatCr } from '../../lib/scoring';
import { AuctionRoom, FranchiseId, Player } from '../../types/auction';

interface RetentionViewProps {
  room: AuctionRoom;
  myTeamId: FranchiseId | null;
  isHost: boolean;
  players: Player[];
}

export const RetentionView: React.FC<RetentionViewProps> = ({
  room,
  myTeamId,
  isHost,
  players,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(90);
  const finalizedRef = useRef(false);

  const myTeam = myTeamId ? room.teams[myTeamId] : null;
  const isLocked = Boolean(myTeam?.retentionsLocked);

  const franchiseRoster = useMemo(() => {
    if (!myTeamId) return [];
    return players
      .filter((p) => p.pool === 'retained2027' && p.team2027 === myTeamId)
      .sort((a, b) => b.rating - a.rating);
  }, [players, myTeamId]);

  const selectedPlayers = useMemo(() => {
    return selectedIds
      .map((id) => franchiseRoster.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p));
  }, [selectedIds, franchiseRoster]);

  const totalRetentionCost = useMemo(() => {
    return selectedPlayers.reduce((sum, p, idx) => {
      const slab = p.isUncapped && idx >= 4 ? 4 : RETENTION_SLABS[idx] ?? 4;
      return sum + slab;
    }, 0);
  }, [selectedPlayers]);

  const claimedTeams = FRANCHISES.filter((f) => Boolean(room.teams[f.id]?.owner));
  const lockedCount = claimedTeams.filter(
    (f) => room.teams[f.id]?.retentionsLocked
  ).length;

  // Countdown timer + host auto-finalize
  useEffect(() => {
    const tick = () => {
      const end = room.retentionEndsAt ?? Date.now();
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSecondsLeft(left);

      if (
        isHost &&
        !finalizedRef.current &&
        (left <= 0 || (claimedTeams.length > 0 && lockedCount === claimedTeams.length))
      ) {
        finalizedRef.current = true;
        finalizeRetentionStage(room, players);
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [room, isHost, players, claimedTeams.length, lockedCount]);

  const togglePlayer = (id: string) => {
    if (isLocked) return;
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 6) return prev;
      return [...prev, id];
    });
  };

  const handleLockRetentions = async () => {
    if (!myTeamId || isLocked) return;
    setSaving(true);
    try {
      await saveTeamRetentions(room.code, myTeamId, selectedPlayers);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card gold-glow flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <Clock className="h-3.5 w-3.5" /> 90-Second Pre-Auction Retention Stage
          </span>
          <h1 className="mt-2 font-broadcast text-3xl font-bold text-white">
            RETAIN YOUR CORE (UP TO 6 PLAYERS)
          </h1>
          <p className="text-xs text-slate-400">
            Slabs: ₹18Cr / ₹14Cr / ₹11Cr / ₹18Cr / ₹14Cr / ₹4Cr (Uncapped). Unretained
            stars enter the live auction pool!
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-2xl border border-amber-500/40 bg-[#0B1120] px-5 py-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Time Left
            </div>
            <div
              className={`font-broadcast text-3xl font-bold ${
                secondsLeft <= 15 ? 'text-rose-400 animate-pulse' : 'text-amber-400'
              }`}
            >
              {secondsLeft}s
            </div>
          </div>

          {isHost && (
            <button
              onClick={() => finalizeRetentionStage(room, players)}
              className="flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-xs font-extrabold text-[#0B1120] hover:bg-amber-400"
            >
              Start Live Pool Now <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: My Franchise Roster */}
        <div className="lg:col-span-8 glass-card rounded-2xl p-6">
          {!myTeamId ? (
            <div className="py-12 text-center text-slate-400">
              Spectating Retention Stage — {lockedCount}/{claimedTeams.length} managers
              locked.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-4">
                <div className="flex items-center gap-3">
                  <FranchiseLogo id={myTeamId} size={42} />
                  <div>
                    <h2 className="font-broadcast text-xl font-bold text-white">
                      {myTeamId} 2027 Retention Roster
                    </h2>
                    <p className="text-xs text-slate-400">
                      Selected: {selectedPlayers.length}/6 • Remaining Purse:{' '}
                      <strong className="text-amber-400">
                        {formatCr(MEGA_PURSE - totalRetentionCost)}
                      </strong>
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleLockRetentions}
                  disabled={saving || isLocked}
                  className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition ${
                    isLocked
                      ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500 text-[#0B1120] hover:bg-amber-400'
                  }`}
                >
                  {isLocked ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Retentions Locked
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" /> Lock Retentions
                    </>
                  )}
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {franchiseRoster.map((p) => {
                  const slotIdx = selectedIds.indexOf(p.id);
                  const isSelected = slotIdx !== -1;
                  const slab = isSelected
                    ? p.isUncapped && slotIdx >= 4
                      ? 4
                      : RETENTION_SLABS[slotIdx] ?? 4
                    : null;

                  return (
                    <button
                      key={p.id}
                      onClick={() => togglePlayer(p.id)}
                      disabled={isLocked}
                      className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/15'
                          : 'border-[#1E293B] bg-[#0B1120]/80 hover:border-slate-600'
                      } disabled:opacity-75`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-bold text-white">
                            {p.name}
                          </span>
                          {p.isOverseas && (
                            <Globe className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                          )}
                          {p.isUncapped && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                              UNCAPPED
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {p.role} • {p.country} • OVR{' '}
                          <span className="text-amber-300 font-semibold">
                            {p.rating}
                          </span>
                        </div>
                      </div>

                      {isSelected ? (
                        <div className="shrink-0 text-right">
                          <div className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-extrabold text-[#0B1120]">
                            Slot #{slotIdx + 1}
                          </div>
                          <div className="mt-1 text-xs font-bold text-amber-300">
                            ₹{slab} Cr
                          </div>
                        </div>
                      ) : (
                        <span className="rounded-lg border border-[#1E293B] px-2.5 py-1 text-xs text-slate-400">
                          Retain
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Right: Manager Lock Status */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-6">
          <h3 className="flex items-center gap-2 font-broadcast text-xl font-bold text-white">
            <Sparkles className="h-5 w-5 text-amber-400" />
            FRANCHISE STATUS ({lockedCount}/{claimedTeams.length})
          </h3>
          <div className="mt-4 space-y-2.5">
            {claimedTeams.map((f) => {
              const t = room.teams[f.id];
              return (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-xl border border-[#1E293B] bg-[#0B1120]/80 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <FranchiseLogo id={f.id} size={30} />
                    <div>
                      <div className="text-sm font-bold text-white">{f.id}</div>
                      <div className="text-[11px] text-slate-400">{t.owner}</div>
                    </div>
                  </div>
                  {t.retentionsLocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
                      <CheckCircle2 className="h-3.5 w-3.5" />{' '}
                      {t.retainedIds?.length ?? 0} Locked
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] text-slate-400">
                      Picking...
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
