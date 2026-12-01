import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Flame,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { FRANCHISES } from '../../data/franchises';
import { FranchiseLogo } from '../FranchiseLogo';
import {
  evaluateSquadReportCard,
  formatCr,
  ReportGrade,
} from '../../lib/scoring';
import { AuctionRoom } from '../../types/auction';

interface SquadReportCardViewProps {
  room: AuctionRoom;
}

const GRADE_BADGE: Record<ReportGrade, string> = {
  S: 'border-amber-400/60 bg-amber-500/20 text-amber-300',
  A: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300',
  B: 'border-sky-400/50 bg-sky-500/20 text-sky-300',
  C: 'border-slate-600 bg-slate-800 text-slate-300',
};

export const SquadReportCardView: React.FC<SquadReportCardViewProps> = ({
  room,
}) => {
  const [copied, setCopied] = useState(false);

  const cards = useMemo(() => {
    return FRANCHISES.map((f) => {
      const t = room.teams[f.id];
      const squad = t?.squad ?? [];
      const report = evaluateSquadReportCard(squad, t?.purse ?? 0);
      return {
        franchise: f,
        owner: t?.owner ?? 'Unclaimed',
        isClaimed: Boolean(t?.owner),
        squadCount: squad.length,
        purse: t?.purse ?? 0,
        report,
      };
    })
      .filter((c) => c.isClaimed || c.squadCount > 0)
      .sort((a, b) => b.report.overallRating - a.report.overallRating);
  }, [room]);

  const handleCopySummary = () => {
    const lines = [
      `🏆 AuctionWar Squad Report Card — Room #${room.code}`,
      ...cards.map(
        (c, i) =>
          `#${i + 1} ${c.franchise.id} (${c.owner}) — ${c.report.overallRating.toFixed(
            1
          )}/100 | BAT:${c.report.grades.battingPower} BOWL:${
            c.report.grades.bowlingAttack
          } BAL:${c.report.grades.allRoundBalance} BENCH:${
            c.report.grades.benchDepth
          }`
      ),
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="glass-card gold-glow flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Award className="h-3.5 w-3.5" /> Post-Auction Gradebook
          </span>
          <h2 className="mt-2 font-broadcast text-2xl font-bold text-white sm:text-3xl">
            SQUAD RATING &amp; REPORT CARD
          </h2>
          <p className="text-xs text-slate-400">
            Weighted by Top-12 OVR, Batting Depth, Pace/Spin Variety, Overseas
            Usage &amp; Purse Efficiency.
          </p>
        </div>

        <button
          onClick={handleCopySummary}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" /> Copied Leaderboard
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" /> Share Grades
            </>
          )}
        </button>
      </div>

      {/* Screenshot-Friendly Ranked Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {cards.map((item, idx) => {
          const { report } = item;
          return (
            <div
              key={item.franchise.id}
              className={`glass-card rounded-2xl p-4 sm:p-5 ${
                idx === 0 ? 'border-amber-500/60 gold-glow' : ''
              }`}
              style={{
                borderLeftWidth: '4px',
                borderLeftColor: item.franchise.color,
              }}
            >
              {/* Top Row */}
              <div className="flex items-start justify-between gap-3 border-b border-[#1E293B] pb-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-broadcast text-base font-extrabold ${
                      idx === 0
                        ? 'bg-amber-500 text-[#0B1120]'
                        : idx === 1
                        ? 'bg-slate-300 text-[#0B1120]'
                        : idx === 2
                        ? 'bg-amber-700 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <FranchiseLogo id={item.franchise.id} size={42} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-broadcast text-xl font-bold text-white">
                        {item.franchise.id}
                      </span>
                      <span className="truncate text-xs text-slate-400">
                        • {item.owner}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Squad {item.squadCount} • Pace {report.paceCount} / Spin{' '}
                      {report.spinCount} • OS {report.overseasCount}/8 • Purse{' '}
                      <span className="text-amber-300 font-semibold">
                        {formatCr(item.purse)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 rounded-xl border border-amber-500/30 bg-[#0B1120] px-3 py-1.5 text-center">
                  <div className="font-broadcast text-2xl font-bold leading-none text-amber-400">
                    {report.overallRating.toFixed(1)}
                  </div>
                  <div className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    / 100 OVR
                  </div>
                </div>
              </div>

              {/* 4 Category Grades */}
              <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: 'Batting', grade: report.grades.battingPower },
                  { label: 'Bowling', grade: report.grades.bowlingAttack },
                  { label: 'Balance', grade: report.grades.allRoundBalance },
                  { label: 'Bench', grade: report.grades.benchDepth },
                ].map((g) => (
                  <div
                    key={g.label}
                    className="flex items-center justify-between rounded-xl border border-[#1E293B] bg-[#0B1120]/80 px-2.5 py-2"
                  >
                    <span className="text-[11px] font-medium text-slate-300">
                      {g.label}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 font-broadcast text-sm font-extrabold ${
                        GRADE_BADGE[g.grade]
                      }`}
                    >
                      {g.grade}
                    </span>
                  </div>
                ))}
              </div>

              {/* Steal & Overpay Highlights */}
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <TrendingUp className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase text-emerald-300">
                        Best Value Steal
                      </div>
                      <div className="truncate font-semibold text-white">
                        {report.bestValueSteal?.name ?? 'N/A'}
                      </div>
                    </div>
                  </div>
                  {report.bestValueSteal && (
                    <span className="shrink-0 font-bold text-emerald-300">
                      {formatCr(report.bestValueSteal.boughtFor)}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <TrendingDown className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase text-rose-300">
                        Biggest Overpay
                      </div>
                      <div className="truncate font-semibold text-white">
                        {report.biggestOverpay?.name ?? 'N/A'}
                      </div>
                    </div>
                  </div>
                  {report.biggestOverpay && (
                    <span className="shrink-0 font-bold text-rose-300">
                      {formatCr(report.biggestOverpay.boughtFor)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {cards.length === 0 && (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
          <Sparkles className="mx-auto mb-2 h-6 w-6 text-amber-400" />
          No squads available to grade yet.
        </div>
      )}
    </div>
  );
};
