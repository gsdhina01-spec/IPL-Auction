import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  ClipboardCheck,
  Crown,
  Flame,
  Home,
  Medal,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { FranchiseLogo } from '../FranchiseLogo';
import { recordAuctionResult } from '../../lib/database';
import {
  AuctionRoom,
  FranchiseId,
  Player,
  TournamentAward,
} from '../../types/auction';
import { Playing12Builder } from './Playing12Builder';
import { SquadReportCardView } from './SquadReportCardView';

interface ResultsViewProps {
  room: AuctionRoom;
  username: string;
  myTeamId: FranchiseId | null;
  isHost: boolean;
  players: Player[];
}

const AWARD_STYLES: Record<
  TournamentAward['title'],
  { color: string; bg: string; icon: React.ReactNode }
> = {
  MVP: {
    color: 'text-amber-300',
    bg: 'border-amber-500/40 bg-amber-500/10',
    icon: <Crown className="h-4 w-4 text-amber-400" />,
  },
  'Orange Cap': {
    color: 'text-orange-300',
    bg: 'border-orange-500/40 bg-orange-500/10',
    icon: <Flame className="h-4 w-4 text-orange-400" />,
  },
  'Purple Cap': {
    color: 'text-purple-300',
    bg: 'border-purple-500/40 bg-purple-500/10',
    icon: <Award className="h-4 w-4 text-purple-400" />,
  },
  'Emerging Player': {
    color: 'text-emerald-300',
    bg: 'border-emerald-500/40 bg-emerald-500/10',
    icon: <Sparkles className="h-4 w-4 text-emerald-400" />,
  },
  'Super Striker': {
    color: 'text-sky-300',
    bg: 'border-sky-500/40 bg-sky-500/10',
    icon: <Zap className="h-4 w-4 text-sky-400" />,
  },
};

export const ResultsView: React.FC<ResultsViewProps> = ({
  room,
  username,
  myTeamId,
  isHost,
  players,
}) => {
  const recordedRef = useRef(false);
  const [activeTab, setActiveTab] = useState<'tournament' | 'report'>('tournament');
  const result = room.tournamentResult;

  // Automatically record participating manager's portfolio in Firebase profiles/
  useEffect(() => {
    if (!result || recordedRef.current) return;
    const myEntry = result.standings.find(
      (s) => !s.isAI && s.owner === username
    );
    if (!myEntry) return;

    const storageKey = `auctionwar_recorded_v2_${room.code}_${username}`;
    if (localStorage.getItem(storageKey)) {
      recordedRef.current = true;
      return;
    }

    recordedRef.current = true;
    localStorage.setItem(storageKey, '1');

    recordAuctionResult(username, {
      isWinner: myEntry.rank === 1,
      isPodium: myEntry.rank <= 3,
      bestTeamCandidate: {
        franchiseId: myEntry.franchiseId,
        mode: room.config.mode,
        rating: myEntry.formScore,
        roomCode: room.code,
        achievedAt: Date.now(),
        playing12: myEntry.playing12,
      },
    });
  }, [result, username, room.code, room.config.mode]);

  const tabBar = (
    <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-[#1E293B] bg-[#131C31]/90 p-1.5 sm:inline-flex">
      <button
        onClick={() => setActiveTab('tournament')}
        className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
          activeTab === 'tournament'
            ? 'bg-amber-500 text-[#0B1120] shadow-md'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        <Trophy className="h-4 w-4 shrink-0" />
        <span className="truncate">
          {result ? 'Championship Ceremony' : 'Playing 12 & Sim'}
        </span>
      </button>
      <button
        onClick={() => setActiveTab('report')}
        className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
          activeTab === 'report'
            ? 'bg-amber-500 text-[#0B1120] shadow-md'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        <ClipboardCheck className="h-4 w-4 shrink-0" />
        <span className="truncate">Squad Report Card</span>
      </button>
    </div>
  );

  if (activeTab === 'report') {
    return (
      <div>
        {tabBar}
        <SquadReportCardView room={room} />
      </div>
    );
  }

  if (!result) {
    return (
      <div>
        {tabBar}
        <Playing12Builder
          room={room}
          myTeamId={myTeamId}
          isHost={isHost}
          players={players}
        />
      </div>
    );
  }

  const gold = result.standings[0];
  const silver = result.standings[1];
  const bronze = result.standings[2];

  return (
    <div className="space-y-6">
      {tabBar}
      {/* 1. Olympic-style Gold / Silver / Bronze Championship Podium */}
      <div className="glass-card gold-glow rounded-2xl p-6 sm:p-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
            <Trophy className="h-3.5 w-3.5" /> IPL Championship Ceremony • Room #
            {room.code}
          </span>
          <h1 className="mt-2 font-broadcast text-3xl font-bold text-white sm:text-4xl">
            CHAMPIONSHIP PODIUM
          </h1>
          <p className="mt-1 text-xs sm:text-sm font-medium text-amber-300">
            FINAL: {result.finalScoreline}
          </p>
        </div>

        {/* Podium Cards: Silver (Left) | Gold (Center Elevated) | Bronze (Right) */}
        <div className="mt-8 grid grid-cols-1 items-end gap-4 md:grid-cols-3">
          {/* 2nd Place - Silver */}
          {silver && (
            <div className="order-2 md:order-1 flex flex-col items-center rounded-2xl border border-slate-300/40 bg-gradient-to-b from-slate-300/15 to-[#0B1120] p-5 text-center">
              <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-slate-300 px-3 py-0.5 text-xs font-extrabold text-[#0B1120]">
                <Medal className="h-3.5 w-3.5" /> 2ND • SILVER
              </span>
              <FranchiseLogo id={silver.franchiseId} size={56} />
              <div className="mt-2 font-broadcast text-2xl font-bold text-white">
                {silver.franchiseId}
              </div>
              <div className="text-xs font-semibold text-slate-300">
                {silver.owner}
              </div>
              <div className="mt-2 text-[11px] text-slate-400">
                {silver.won}W-{silver.lost}L • Form {silver.formScore.toFixed(1)}
              </div>
            </div>
          )}

          {/* 1st Place - Gold */}
          {gold && (
            <div className="order-1 md:order-2 flex flex-col items-center rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-amber-500/25 via-amber-500/10 to-[#0B1120] p-7 text-center shadow-2xl shadow-amber-500/20 md:-translate-y-3">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-1 text-xs font-extrabold text-[#0B1120]">
                <Crown className="h-4 w-4" /> 1ST • CHAMPION
              </span>
              <FranchiseLogo id={gold.franchiseId} size={72} />
              <div className="mt-3 font-broadcast text-3xl font-bold text-white">
                {gold.franchiseId}
              </div>
              <div className="text-sm font-bold text-amber-300">{gold.owner}</div>
              <div className="mt-2 text-xs text-slate-300">
                {gold.won}W-{gold.lost}L • NRR {gold.nrr >= 0 ? '+' : ''}
                {gold.nrr.toFixed(2)} • Form {gold.formScore.toFixed(1)}
              </div>
            </div>
          )}

          {/* 3rd Place - Bronze */}
          {bronze && (
            <div className="order-3 flex flex-col items-center rounded-2xl border border-amber-700/50 bg-gradient-to-b from-amber-700/20 to-[#0B1120] p-5 text-center">
              <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-700 px-3 py-0.5 text-xs font-extrabold text-white">
                <Medal className="h-3.5 w-3.5" /> 3RD • BRONZE
              </span>
              <FranchiseLogo id={bronze.franchiseId} size={52} />
              <div className="mt-2 font-broadcast text-2xl font-bold text-white">
                {bronze.franchiseId}
              </div>
              <div className="text-xs font-semibold text-amber-200">
                {bronze.owner}
              </div>
              <div className="mt-2 text-[11px] text-slate-400">
                {bronze.won}W-{bronze.lost}L • Form {bronze.formScore.toFixed(1)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Official IPL End-of-Season Awards Strip */}
      <div className="glass-card rounded-2xl p-6">
        <h2 className="mb-4 flex items-center gap-2 font-broadcast text-2xl font-bold text-white">
          <Award className="h-5 w-5 text-amber-400" />
          OFFICIAL IPL END-OF-SEASON AWARDS
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {result.awards.map((aw) => {
            const st = AWARD_STYLES[aw.title];
            return (
              <div
                key={aw.title}
                className={`rounded-xl border p-4 ${st.bg} flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-extrabold uppercase tracking-wider ${st.color}`}
                    >
                      {aw.title}
                    </span>
                    {st.icon}
                  </div>
                  <div className="mt-2 font-broadcast text-xl font-bold text-white leading-tight">
                    {aw.playerName}
                  </div>
                  <div className="mt-1 text-xs font-bold text-amber-300">
                    {aw.statLine}
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-2.5">
                  <FranchiseLogo id={aw.franchiseId} size={24} />
                  <div className="min-w-0 text-[11px]">
                    <div className="font-bold text-white">{aw.franchiseId}</div>
                    <div className="truncate text-slate-400">
                      Mgr: {aw.managerName}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Playoffs Match Center */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {result.playoffs.map((m) => (
          <div
            key={m.id}
            className="glass-card rounded-xl p-4 text-xs space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-amber-400">
                {m.stage}
              </span>
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                {m.winner} Won
              </span>
            </div>
            <div className="flex items-center justify-between font-semibold text-white">
              <span>{m.teamA}</span>
              <span className="text-slate-300">{m.scoreA}</span>
            </div>
            <div className="flex items-center justify-between font-semibold text-white">
              <span>{m.teamB}</span>
              <span className="text-slate-300">{m.scoreB}</span>
            </div>
            <div className="pt-1 text-[11px] text-slate-400">{m.margin}</div>
          </div>
        ))}
      </div>

      {/* 4. Complete 1-10 Standings Table */}
      <div className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-broadcast text-2xl font-bold text-white">
            FINAL IPL STANDINGS (1–10)
          </h2>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-[#0B1120] hover:bg-amber-400"
          >
            <Home className="h-4 w-4" /> Home &amp; GC Hall of Fame
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#1E293B] text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3 px-2">Rank</th>
                <th className="py-3 px-2">Franchise &amp; Manager</th>
                <th className="py-3 px-2">Stage Reached</th>
                <th className="py-3 px-2 text-center">W-L</th>
                <th className="py-3 px-2 text-right">NRR</th>
                <th className="py-3 px-2 text-right">Pts</th>
                <th className="py-3 px-2 text-right">Form Score</th>
              </tr>
            </thead>
            <tbody>
              {result.standings.map((row) => (
                <tr
                  key={row.franchiseId}
                  className={`border-b border-[#1E293B]/60 ${
                    row.rank <= 3 ? 'bg-amber-500/5' : ''
                  }`}
                >
                  <td className="py-3 px-2 font-broadcast text-lg font-bold text-amber-400">
                    #{row.rank}
                  </td>
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-2.5">
                      <FranchiseLogo id={row.franchiseId} size={30} />
                      <div>
                        <div className="font-bold text-white">
                          {row.franchiseId}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {row.owner}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        row.rank === 1
                          ? 'bg-amber-500 text-[#0B1120]'
                          : row.rank === 2
                          ? 'bg-slate-300 text-[#0B1120]'
                          : row.rank === 3
                          ? 'bg-amber-700 text-white'
                          : row.rank === 4
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {row.stageReached}
                    </span>
                  </td>
                  <td className="py-3 px-2 text-center font-semibold text-slate-200">
                    {row.won}-{row.lost}
                  </td>
                  <td
                    className={`py-3 px-2 text-right font-mono text-xs font-semibold ${
                      row.nrr >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {row.nrr >= 0 ? '+' : ''}
                    {row.nrr.toFixed(2)}
                  </td>
                  <td className="py-3 px-2 text-right font-bold text-white">
                    {row.points}
                  </td>
                  <td className="py-3 px-2 text-right font-bold text-amber-300">
                    {row.formScore.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
