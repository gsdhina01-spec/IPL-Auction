import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  X,
  Clock,
  Send,
  Trophy,
} from 'lucide-react';
import { FRANCHISES, MAX_OVERSEAS_SQUAD } from '../../data/franchises';
import { FranchiseLogo } from '../FranchiseLogo';
import {
  finishTradeWindow,
  proposeTrade,
  respondTrade,
} from '../../lib/database';
import { formatCr, roundCr } from '../../lib/scoring';
import { AuctionRoom, FranchiseId } from '../../types/auction';

interface TradeWindowViewProps {
  room: AuctionRoom;
  myTeamId: FranchiseId | null;
  isHost: boolean;
}

export const TradeWindowView: React.FC<TradeWindowViewProps> = ({
  room,
  myTeamId,
  isHost,
}) => {
  const claimedTeams = FRANCHISES.filter(
    (f) => Boolean(room.teams[f.id]?.owner) && f.id !== myTeamId
  );

  const [targetTeam, setTargetTeam] = useState<FranchiseId | ''>(
    claimedTeams[0]?.id ?? ''
  );
  const [offeredIds, setOfferedIds] = useState<string[]>([]);
  const [requestedIds, setRequestedIds] = useState<string[]>([]);
  const [cashFromSender, setCashFromSender] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(180);
  const finishedRef = useRef(false);

  useEffect(() => {
    const tick = () => {
      const end = room.tradeEndsAt ?? Date.now();
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSecondsLeft(left);
      if (isHost && left <= 0 && !finishedRef.current) {
        finishedRef.current = true;
        finishTradeWindow(room.code);
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [room.tradeEndsAt, room.code, isHost]);

  const mySquad = myTeamId ? room.teams[myTeamId]?.squad ?? [] : [];
  const targetSquad = targetTeam ? room.teams[targetTeam]?.squad ?? [] : [];

  const tradePreview = useMemo(() => {
    if (!myTeamId || !targetTeam) return null;
    const myPurse = room.teams[myTeamId]?.purse ?? 0;
    const targetPurse = room.teams[targetTeam]?.purse ?? 0;
    const cash = Number(cashFromSender) || 0;

    const offeredPlayers = mySquad.filter((p) => offeredIds.includes(p.id));
    const requestedPlayers = targetSquad.filter((p) =>
      requestedIds.includes(p.id)
    );

    const nextMyPurse = roundCr(myPurse - cash);
    const nextTargetPurse = roundCr(targetPurse + cash);

    const nextMyOverseas =
      mySquad.filter((p) => p.isOverseas && !offeredIds.includes(p.id)).length +
      requestedPlayers.filter((p) => p.isOverseas).length;

    const nextTargetOverseas =
      targetSquad.filter((p) => p.isOverseas && !requestedIds.includes(p.id))
        .length + offeredPlayers.filter((p) => p.isOverseas).length;

    const validPurse = nextMyPurse >= 0 && nextTargetPurse >= 0;
    const validOverseas =
      nextMyOverseas <= MAX_OVERSEAS_SQUAD &&
      nextTargetOverseas <= MAX_OVERSEAS_SQUAD;

    return {
      nextMyPurse,
      nextTargetPurse,
      nextMyOverseas,
      nextTargetOverseas,
      valid: validPurse && validOverseas,
      error: !validPurse
        ? 'Insufficient purse for this cash adjustment.'
        : !validOverseas
        ? `Exceeds ${MAX_OVERSEAS_SQUAD}-overseas squad cap.`
        : '',
    };
  }, [
    myTeamId,
    targetTeam,
    room.teams,
    mySquad,
    targetSquad,
    offeredIds,
    requestedIds,
    cashFromSender,
  ]);

  const trades = useMemo(() => {
    return Object.values(room.trades ?? {}).sort(
      (a, b) => b.createdAt - a.createdAt
    );
  }, [room.trades]);

  const handleSendTrade = async () => {
    if (!myTeamId || !targetTeam) return;
    if (offeredIds.length === 0 && requestedIds.length === 0) {
      setStatusMsg('Select at least one player to trade.');
      return;
    }
    if (tradePreview && !tradePreview.valid) {
      setStatusMsg(tradePreview.error);
      return;
    }
    await proposeTrade(room.code, {
      fromTeam: myTeamId,
      toTeam: targetTeam,
      offeredPlayerIds: offeredIds,
      requestedPlayerIds: requestedIds,
      cashFromSender: Number(cashFromSender) || 0,
    });
    setOfferedIds([]);
    setRequestedIds([]);
    setCashFromSender(0);
    setStatusMsg(`Trade offer sent to ${targetTeam}!`);
  };

  const handleRespond = async (tradeId: string, accept: boolean) => {
    const res = await respondTrade(room.code, tradeId, accept);
    if (!res.ok && res.error) setStatusMsg(res.error);
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card gold-glow flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <ArrowRightLeft className="h-3.5 w-3.5" /> Post-Auction Trade Window
          </span>
          <h1 className="mt-2 font-broadcast text-3xl font-bold text-white">
            FRANCHISE TRADE DESK
          </h1>
          <p className="text-xs text-slate-400">
            Swap players or include cash considerations before locking your final
            Playing 12.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="rounded-2xl border border-amber-500/40 bg-[#0B1120] px-5 py-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              <Clock className="mr-1 inline h-3 w-3" /> Window
            </div>
            <div className="font-broadcast text-3xl font-bold text-amber-400">
              {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>

          {isHost && (
            <button
              onClick={() => finishTradeWindow(room.code)}
              className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-xs font-extrabold text-[#0B1120] hover:bg-amber-400"
            >
              <Trophy className="h-4 w-4" /> Finish &amp; Evaluate GC
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Propose Trade */}
        <div className="lg:col-span-7 glass-card rounded-2xl p-6">
          <h2 className="font-broadcast text-xl font-bold text-white">
            PROPOSE A TRADE
          </h2>

          {!myTeamId || claimedTeams.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">
              {myTeamId
                ? 'No other claimed franchises in this room to trade with.'
                : 'Spectator mode — cannot propose trades.'}
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs text-slate-400">Target Franchise</label>
                  <select
                    value={targetTeam}
                    onChange={(e) => {
                      setTargetTeam(e.target.value as FranchiseId);
                      setRequestedIds([]);
                    }}
                    className="mt-1 w-full rounded-xl border border-[#1E293B] bg-[#0B1120] px-3 py-2.5 text-sm text-white"
                  >
                    {claimedTeams.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.id} ({room.teams[f.id].owner})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-400">
                    Cash Adjustment (Cr, + = you pay)
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    value={cashFromSender}
                    onChange={(e) => setCashFromSender(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#1E293B] bg-[#0B1120] px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* My Players */}
                <div className="rounded-xl border border-[#1E293B] bg-[#0B1120]/70 p-3">
                  <div className="mb-2 text-xs font-bold text-amber-400">
                    You Offer ({myTeamId})
                  </div>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {mySquad.map((p) => {
                      const active = offeredIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          onClick={() =>
                            setOfferedIds((prev) =>
                              active
                                ? prev.filter((x) => x !== p.id)
                                : [...prev, p.id]
                            )
                          }
                          className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                            active
                              ? 'border-amber-500 bg-amber-500/15 text-white'
                              : 'border-[#1E293B] text-slate-300'
                          }`}
                        >
                          <span className="truncate">{p.name}</span>
                          <span className="text-amber-400">{p.rating}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Target Players */}
                <div className="rounded-xl border border-[#1E293B] bg-[#0B1120]/70 p-3">
                  <div className="mb-2 text-xs font-bold text-sky-400">
                    You Request ({targetTeam})
                  </div>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {targetSquad.map((p) => {
                      const active = requestedIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          onClick={() =>
                            setRequestedIds((prev) =>
                              active
                                ? prev.filter((x) => x !== p.id)
                                : [...prev, p.id]
                            )
                          }
                          className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                            active
                              ? 'border-sky-500 bg-sky-500/15 text-white'
                              : 'border-[#1E293B] text-slate-300'
                          }`}
                        >
                          <span className="truncate">{p.name}</span>
                          <span className="text-sky-300">{p.rating}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {tradePreview && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    tradePreview.valid
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {myTeamId} After: <strong>{formatCr(tradePreview.nextMyPurse)}</strong> • OS{' '}
                      <strong>
                        {tradePreview.nextMyOverseas}/{MAX_OVERSEAS_SQUAD}
                      </strong>
                    </span>
                    <span>
                      {targetTeam} After:{' '}
                      <strong>{formatCr(tradePreview.nextTargetPurse)}</strong> • OS{' '}
                      <strong>
                        {tradePreview.nextTargetOverseas}/{MAX_OVERSEAS_SQUAD}
                      </strong>
                    </span>
                  </div>
                  {tradePreview.error && (
                    <p className="mt-1 font-semibold text-rose-300">
                      {tradePreview.error}
                    </p>
                  )}
                </div>
              )}

              <button
                onClick={handleSendTrade}
                disabled={Boolean(tradePreview && !tradePreview.valid)}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-[#0B1120] hover:bg-amber-400 disabled:opacity-45"
              >
                <Send className="h-4 w-4" /> Send Trade Offer
              </button>
            </div>
          )}
        </div>

        {/* Trade Feed */}
        <div className="lg:col-span-5 glass-card rounded-2xl p-6">
          <h2 className="font-broadcast text-xl font-bold text-white">
            LIVE TRADE OFFERS ({trades.length})
          </h2>
          <div className="mt-4 space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {trades.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No trade proposals yet.
              </p>
            ) : (
              trades.map((tr) => {
                const isRecipient = tr.toTeam === myTeamId;
                const fromNames = (tr.offeredPlayerIds ?? [])
                  .map(
                    (id) =>
                      room.teams[tr.fromTeam]?.squad?.find((p) => p.id === id)
                        ?.name ??
                      room.teams[tr.toTeam]?.squad?.find((p) => p.id === id)
                        ?.name ??
                      id
                  )
                  .join(', ');
                const toNames = (tr.requestedPlayerIds ?? [])
                  .map(
                    (id) =>
                      room.teams[tr.toTeam]?.squad?.find((p) => p.id === id)
                        ?.name ??
                      room.teams[tr.fromTeam]?.squad?.find((p) => p.id === id)
                        ?.name ??
                      id
                  )
                  .join(', ');

                return (
                  <div
                    key={tr.id}
                    className="rounded-xl border border-[#1E293B] bg-[#0B1120]/80 p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-bold text-white">
                        <FranchiseLogo id={tr.fromTeam} size={22} />
                        <span>{tr.fromTeam}</span>
                        <ArrowRightLeft className="h-3.5 w-3.5 text-amber-400" />
                        <FranchiseLogo id={tr.toTeam} size={22} />
                        <span>{tr.toTeam}</span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          tr.status === 'accepted'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : tr.status === 'rejected' || tr.status === 'cancelled'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {tr.status}
                      </span>
                    </div>

                    <div className="text-slate-300">
                      <div>
                        <strong className="text-amber-300">{tr.fromTeam}</strong>{' '}
                        sends: {fromNames || 'None'}
                      </div>
                      <div>
                        <strong className="text-sky-300">{tr.toTeam}</strong>{' '}
                        sends: {toNames || 'None'}
                      </div>
                      {tr.cashFromSender !== 0 && (
                        <div className="text-slate-400">
                          Cash: {formatCr(Math.abs(tr.cashFromSender))}{' '}
                          {tr.cashFromSender > 0
                            ? `(${tr.fromTeam} → ${tr.toTeam})`
                            : `(${tr.toTeam} → ${tr.fromTeam})`}
                        </div>
                      )}
                    </div>

                    {isRecipient && tr.status === 'pending' && (
                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={() => handleRespond(tr.id, true)}
                          className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-[#0B1120]"
                        >
                          <Check className="h-3.5 w-3.5" /> Accept
                        </button>
                        <button
                          onClick={() => handleRespond(tr.id, false)}
                          className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 font-bold text-rose-300"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
