import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Globe,
  Lock,
  Play,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import { FRANCHISES, MAX_OVERSEAS_PLAYING12 } from '../../data/franchises';
import { FranchiseLogo } from '../FranchiseLogo';
import { savePlaying12Selection, saveTournamentResult } from '../../lib/database';
import { autoSelectPlaying12, formatCr } from '../../lib/scoring';
import { simulateIPLTournament } from '../../lib/tournament';
import { AuctionRoom, FranchiseId, Player, SquadPlayer } from '../../types/auction';

interface Playing12BuilderProps {
  room: AuctionRoom;
  myTeamId: FranchiseId | null;
  isHost: boolean;
  players: Player[];
}

export const Playing12Builder: React.FC<Playing12BuilderProps> = ({
  room,
  myTeamId,
  isHost,
  players,
}) => {
  const myTeam = myTeamId ? room.teams[myTeamId] : null;
  const mySquad: SquadPlayer[] = myTeam?.squad ?? [];

  const initial12 = useMemo(() => {
    if (myTeam?.playing12Ids && myTeam.playing12Ids.length > 0) {
      return myTeam.playing12Ids;
    }
    return autoSelectPlaying12(mySquad).map((p) => p.id);
  }, [myTeam?.playing12Ids, mySquad]);

  const [selectedIds, setSelectedIds] = useState<string[]>(initial12);
  const [captainId, setCaptainId] = useState<string>(
    myTeam?.captainId || initial12[0] || ''
  );
  const [impactId, setImpactId] = useState<string>(
    myTeam?.impactPlayerId || initial12[initial12.length - 1] || ''
  );
  const [saving, setSaving] = useState(false);
  const [simulating, setSimulating] = useState(false);

  const isLocked = Boolean(myTeam?.playing12Locked);

  const selectedPlayers = useMemo(
    () => mySquad.filter((p) => selectedIds.includes(p.id)),
    [mySquad, selectedIds]
  );

  const overseasCount = selectedPlayers.filter((p) => p.isOverseas).length;
  const wkCount = selectedPlayers.filter((p) => p.role === 'WK').length;
  const bowlingOptions = selectedPlayers.filter(
    (p) => p.role === 'BOWL' || p.role === 'AR'
  ).length;

  const targetCount = Math.min(12, mySquad.length);
  const hasCount = selectedPlayers.length === targetCount && targetCount >= 1;
  const validOverseas = overseasCount <= MAX_OVERSEAS_PLAYING12;
  const validWk = wkCount >= 1 || !mySquad.some((p) => p.role === 'WK');
  const validBowling =
    bowlingOptions >= 5 ||
    mySquad.filter((p) => p.role === 'BOWL' || p.role === 'AR').length < 5;
  const validCaptain = selectedIds.includes(captainId);
  const validImpact =
    targetCount < 12 ? true : selectedIds.includes(impactId) && impactId !== captainId;

  const allValid =
    hasCount && validOverseas && validWk && validBowling && validCaptain && validImpact;

  const togglePlayer = (id: string) => {
    if (isLocked) return;
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((x) => x !== id);
        if (captainId === id) setCaptainId(next[0] || '');
        if (impactId === id) setImpactId(next[next.length - 1] || '');
        return next;
      }
      if (prev.length >= 12) return prev;
      const next = [...prev, id];
      if (!captainId) setCaptainId(id);
      if (next.length === 12 && !impactId) setImpactId(id);
      return next;
    });
  };

  const handleAutoPick = () => {
    if (isLocked) return;
    const best = autoSelectPlaying12(mySquad);
    const ids = best.map((p) => p.id);
    setSelectedIds(ids);
    setCaptainId(ids[0] || '');
    setImpactId(ids[ids.length - 1] || '');
  };

  const handleLock = async () => {
    if (!myTeamId || !allValid || isLocked) return;
    setSaving(true);
    try {
      await savePlaying12Selection(room.code, myTeamId, {
        playing12Ids: selectedIds,
        impactPlayerId: impactId || selectedIds[selectedIds.length - 1] || '',
        captainId: captainId || selectedIds[0] || '',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSimulateTournament = async () => {
    if (!isHost) return;
    setSimulating(true);
    try {
      const result = simulateIPLTournament(room, players);
      await saveTournamentResult(room.code, result);
    } finally {
      setSimulating(false);
    }
  };

  const claimedTeams = FRANCHISES.filter((f) => Boolean(room.teams[f.id]?.owner));
  const lockedCount = claimedTeams.filter(
    (f) => room.teams[f.id]?.playing12Locked
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card gold-glow flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-3.5 w-3.5" /> Playing 12 Submission
          </span>
          <h1 className="mt-2 font-broadcast text-3xl font-bold text-white">
            TACTICS BOARD — PLAYING XI + IMPACT SUB
          </h1>
          <p className="text-xs text-slate-400">
            Select 11 starters + 1 Impact Player + Captain. Rules: Max 4 Overseas,
            Min 1 WK, Min 5 Bowling Options.
          </p>
        </div>

        {isHost && (
          <button
            onClick={handleSimulateTournament}
            disabled={simulating}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-6 py-3.5 text-sm font-extrabold text-[#0B1120] shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            {simulating
              ? 'Simulating Season...'
              : 'Simulate IPL Season & Crown Champion'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Tactics Board */}
        <div className="lg:col-span-8 glass-card rounded-2xl p-6">
          {!myTeamId ? (
            <div className="py-12 text-center text-slate-400">
              Spectator Mode — waiting for managers to lock their Playing 12 and
              for the Host to simulate the IPL season.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-4">
                <div className="flex items-center gap-3">
                  <FranchiseLogo id={myTeamId} size={42} />
                  <div>
                    <h2 className="font-broadcast text-xl font-bold text-white">
                      {myTeamId} Final Squad ({mySquad.length} Players)
                    </h2>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                      <span
                        className={`rounded px-2 py-0.5 font-bold ${
                          hasCount
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        XI+1: {selectedPlayers.length}/{targetCount}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-bold ${
                          validOverseas
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        OS: {overseasCount}/{MAX_OVERSEAS_PLAYING12}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-bold ${
                          validWk
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        WK: {wkCount} (Min 1)
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-bold ${
                          validBowling
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        Bowl Opt: {bowlingOptions} (Min 5)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!isLocked && (
                    <button
                      onClick={handleAutoPick}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E293B] bg-[#0B1120] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-500/40"
                    >
                      <Wand2 className="h-3.5 w-3.5 text-amber-400" /> Auto-Pick
                    </button>
                  )}
                  <button
                    onClick={handleLock}
                    disabled={saving || isLocked || !allValid}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      isLocked
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500 text-[#0B1120] hover:bg-amber-400 disabled:opacity-40'
                    }`}
                  >
                    {isLocked ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" /> Playing 12 Locked
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" /> Lock Playing 12
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {mySquad.map((p) => {
                  const isSelected = selectedIds.includes(p.id);
                  const isCaptain = captainId === p.id;
                  const isImpact = impactId === p.id;

                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                        isSelected
                          ? 'border-amber-500/70 bg-amber-500/10'
                          : 'border-[#1E293B] bg-[#0B1120]/80'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => togglePlayer(p.id)}
                        disabled={isLocked}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
                            {p.role}
                          </span>
                          <span className="truncate text-sm font-bold text-white">
                            {p.name}
                          </span>
                          {p.isOverseas && (
                            <Globe className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Form {p.rating} • {formatCr(p.boughtFor)}
                        </div>
                      </button>

                      {isSelected && (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setCaptainId(p.id)}
                            title="Set Captain"
                            className={`rounded-lg px-2 py-1 text-[10px] font-extrabold transition ${
                              isCaptain
                                ? 'bg-amber-500 text-[#0B1120]'
                                : 'border border-[#1E293B] bg-[#0B1120] text-slate-400 hover:text-amber-300'
                            }`}
                          >
                            <Crown className="inline h-3 w-3 mr-0.5" />C
                          </button>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setImpactId(p.id)}
                            title="Set Impact Player"
                            className={`rounded-lg px-2 py-1 text-[10px] font-extrabold transition ${
                              isImpact
                                ? 'bg-sky-500 text-[#0B1120]'
                                : 'border border-[#1E293B] bg-[#0B1120] text-slate-400 hover:text-sky-300'
                            }`}
                          >
                            <Zap className="inline h-3 w-3 mr-0.5" />IP
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Right: Lock Status */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-6">
          <h3 className="font-broadcast text-xl font-bold text-white">
            SUBMISSION STATUS ({lockedCount}/{claimedTeams.length})
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Unclaimed teams are auto-drafted by AI for the 10-team IPL league.
          </p>
          <div className="mt-4 space-y-2.5">
            {claimedTeams.map((f) => {
              const t = room.teams[f.id];
              return (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-xl border border-[#1E293B] bg-[#0B1120]/80 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <FranchiseLogo id={f.id} size={28} />
                    <div>
                      <div className="text-sm font-bold text-white">{f.id}</div>
                      <div className="text-[11px] text-slate-400">{t.owner}</div>
                    </div>
                  </div>
                  {t.playing12Locked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] text-slate-400">
                      Picking XI+1...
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
