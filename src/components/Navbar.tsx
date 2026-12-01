import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Trophy, ShieldCheck, Radio, User } from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';

interface NavbarProps {
  username: string;
  onChangeUsername?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ username, onChangeUsername }) => {
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-[#1E293B] bg-[#0B1120]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-[#0B1120] shadow-lg shadow-amber-500/20">
            <Trophy className="h-5 w-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-broadcast text-2xl font-bold tracking-wider text-white">
                AUCTION<span className="text-amber-400">WAR</span>
              </span>
              <span className="hidden rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-amber-400 sm:inline-block">
                2027 Broadcast
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Multiplayer IPL Franchise War Room
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium md:flex ${
              isFirebaseConfigured
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            {isFirebaseConfigured ? 'Cloud Sync Live' : 'Env Setup Needed'}
          </div>

          {username && (
            <button
              onClick={onChangeUsername}
              title="Switch Manager Name"
              className="flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#131C31] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-500/40"
            >
              <User className="h-3.5 w-3.5 text-amber-400" />
              <span className="max-w-[100px] truncate">{username}</span>
            </button>
          )}

          <Link
            to="/admin"
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              location.pathname === '/admin'
                ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                : 'border-[#1E293B] bg-[#131C31] text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
            <span>Admin</span>
          </Link>
        </div>
      </div>
    </header>
  );
};
