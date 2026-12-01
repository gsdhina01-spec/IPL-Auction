import React from 'react';
import { X, Trophy, Sparkles, Globe } from 'lucide-react';
import { BestTeamRecord } from '../types/auction';
import { FRANCHISE_MAP } from '../data/franchises';
import { FranchiseLogo } from './FranchiseLogo';
import { formatCr } from '../lib/scoring';

interface BestTeamModalProps {
  username: string;
  bestTeam: BestTeamRecord | null | undefined;
  onClose: () => void;
}

export const BestTeamModal: React.FC<BestTeamModalProps> = ({
  username,
  bestTeam,
  onClose,
}) => {
  if (!bestTeam) return null;
  const meta = FRANCHISE_MAP[bestTeam.franchiseId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-card gold-glow w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl p-4 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1E293B] pb-4">
          <div className="flex items-center gap-3">
            <FranchiseLogo id={bestTeam.franchiseId} size={48} />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-broadcast text-2xl font-bold text-white">
                  {username}&apos;s Best Team Ever Built
                </h3>
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300 border border-amber-500/40">
                  {bestTeam.rating.toFixed(2)} GC
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {meta?.name ?? bestTeam.franchiseId} • Room #{bestTeam.roomCode} •{' '}
                {bestTeam.mode.replace('_', ' ').toUpperCase()}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-[#1E293B] p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4">
          <div className="mb-3 flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-1.5 font-semibold text-amber-400">
              <Trophy className="h-3.5 w-3.5" /> Playing 12 (11 + Impact Sub)
            </span>
            <span>
              Overseas: {bestTeam.playing12.filter((p) => p.isOverseas).length}/4
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[55vh] overflow-y-auto pr-1">
            {bestTeam.playing12.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-[#1E293B] bg-[#0B1120]/80 px-3 py-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-800 text-[11px] font-bold text-amber-400">
                    {idx === 11 ? 'IP' : idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-white">
                        {p.name}
                      </span>
                      {p.isOverseas && (
                        <Globe className="h-3 w-3 shrink-0 text-sky-400" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {p.role} • {formatCr(p.boughtFor)}
                    </div>
                  </div>
                </div>
                <span className="flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-300 border border-amber-500/20">
                  <Sparkles className="h-3 w-3" />
                  {p.rating}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
