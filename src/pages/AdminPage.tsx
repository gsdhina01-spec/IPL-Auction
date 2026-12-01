import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Lock,
  RefreshCw,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import { ADMIN_PIN, isFirebaseConfigured } from '../lib/firebase';
import { bulkUpsertPlayers, syncLatestSquads } from '../lib/database';
import { FranchiseId, Player, PlayerPool, PlayerRole } from '../types/auction';

interface AdminPageProps {
  players: Player[];
}

const SAMPLE_JSON = `[
  {
    "id": "custom_2027_1",
    "name": "Dewald Brevis",
    "role": "BAT",
    "country": "South Africa",
    "isOverseas": true,
    "isUncapped": false,
    "basePrice": 1.0,
    "rating": 83,
    "pool": "mini2027"
  }
]`;

const SAMPLE_CSV = `id,name,role,country,isOverseas,isUncapped,basePrice,rating,pool,team2027,retentionPrice2027
custom_2027_2,Nehal Wadhera,BAT,India,false,true,0.5,81,smat2027,,`;

export const AdminPage: React.FC<AdminPageProps> = ({ players }) => {
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');

  const [syncing, setSyncing] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const poolStats = useMemo(() => {
    const counts: Record<PlayerPool, number> = {
      retained2027: 0,
      mini2027: 0,
      smat2027: 0,
      legends: 0,
    };
    for (const p of players) {
      if (counts[p.pool] !== undefined) counts[p.pool]++;
    }
    return counts;
  }, [players]);

  const parsedPreview = useMemo(() => {
    const trimmed = bulkText.trim();
    if (!trimmed) return { items: [] as Player[], error: '' };
    try {
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        const raw = JSON.parse(trimmed);
        const arr = Array.isArray(raw) ? raw : [raw];
        const items: Player[] = arr.map((r, i) => ({
          id: String(r.id || `bulk_${Date.now()}_${i}`),
          name: String(r.name),
          role: (r.role as PlayerRole) || 'BAT',
          country: String(r.country || 'India'),
          isOverseas: Boolean(
            r.isOverseas ?? (r.country && r.country !== 'India')
          ),
          isUncapped: Boolean(r.isUncapped ?? false),
          basePrice: Number(r.basePrice ?? 0.5),
          rating: Number(r.rating ?? 80),
          pool: (r.pool as PlayerPool) || 'mini2027',
          team2027: (r.team2027 as FranchiseId) || null,
          retentionPrice2027: r.retentionPrice2027
            ? Number(r.retentionPrice2027)
            : undefined,
        }));
        if (items.some((p) => !p.name || p.name === 'undefined')) {
          return { items: [], error: 'Every JSON item must include a "name".' };
        }
        return { items, error: '' };
      }

      // Parse CSV
      const lines = trimmed
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        return {
          items: [],
          error: 'CSV needs a header row and at least one player row.',
        };
      }
      const headers = lines[0].split(',').map((h) => h.trim());
      const items: Player[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim());
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = cols[idx] ?? '';
        });
        if (!row.name) continue;
        const country = row.country || 'India';
        items.push({
          id: row.id || `csv_${Date.now()}_${i}`,
          name: row.name,
          role: (row.role as PlayerRole) || 'BAT',
          country,
          isOverseas:
            row.isOverseas !== ''
              ? row.isOverseas === 'true'
              : country !== 'India',
          isUncapped: row.isUncapped === 'true',
          basePrice: Number(row.basePrice || 0.5),
          rating: Number(row.rating || 80),
          pool: (row.pool as PlayerPool) || 'mini2027',
          team2027: (row.team2027 as FranchiseId) || null,
          retentionPrice2027: row.retentionPrice2027
            ? Number(row.retentionPrice2027)
            : undefined,
        });
      }
      return { items, error: items.length === 0 ? 'No valid CSV rows found.' : '' };
    } catch (err) {
      return {
        items: [],
        error: err instanceof Error ? err.message : 'Invalid JSON/CSV format',
      };
    }
  }, [bulkText]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Incorrect Admin PIN');
    }
  };

  const handleSyncLatest = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      const count = await syncLatestSquads();
      setStatusMsg({
        type: 'success',
        text: `Synced ${count} latest IPL 2027, SMAT, and Legends players to Firebase.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Sync failed',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleBulkPush = async () => {
    if (parsedPreview.items.length === 0) return;
    setSyncing(true);
    setStatusMsg(null);
    try {
      const count = await bulkUpsertPlayers(parsedPreview.items);
      setStatusMsg({
        type: 'success',
        text: `Uploaded ${count} players to Firebase players/ database!`,
      });
      setBulkText('');
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Bulk upload failed',
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-amber-400"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Arena Home
        </Link>
        <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
          Cloud Player DB Admin
        </span>
      </div>

      {!unlocked ? (
        <div className="glass-card mx-auto max-w-md rounded-2xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="font-broadcast text-2xl font-bold text-white">
            Admin Console Locked
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Enter the Admin PIN to manage the Firebase `players/` database.
          </p>
          <form onSubmit={handleUnlock} className="mt-6 space-y-3">
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter PIN (default: 2027)"
              className="w-full rounded-xl border border-[#1E293B] bg-[#0B1120] px-4 py-3 text-center text-lg tracking-widest text-white focus:border-amber-500 focus:outline-none"
            />
            {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 py-3 font-semibold text-[#0B1120] transition hover:bg-amber-400"
            >
              Unlock Admin Panel
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-6">
          {!isFirebaseConfigured && (
            <div className="flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
              <span>
                Firebase environment variables are not set. Configure{' '}
                <code className="font-mono text-amber-300">VITE_FIREBASE_*</code>{' '}
                in Vercel or <code className="font-mono">.env</code> to push updates
                to the cloud.
              </span>
            </div>
          )}

          {statusMsg && (
            <div
              className={`flex items-center gap-3 rounded-xl border p-4 text-sm ${
                statusMsg.type === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
            >
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* Database Overview + Sync Latest Squads */}
          <div className="glass-card rounded-2xl p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="flex items-center gap-2 font-broadcast text-2xl font-bold text-white">
                  <Database className="h-5 w-5 text-amber-400" />
                  Cloud Player Database ({players.length} Total)
                </h2>
                <p className="text-sm text-slate-400">
                  Auto-synced across all active AuctionWar rooms in real time.
                </p>
              </div>
              <button
                onClick={handleSyncLatest}
                disabled={syncing || !isFirebaseConfigured}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-[#0B1120] transition hover:bg-amber-400 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                Sync Latest Squads
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#1E293B] bg-[#0B1120] p-3">
                <div className="text-xs text-slate-400">2027 Retained</div>
                <div className="font-broadcast text-2xl font-bold text-white">
                  {poolStats.retained2027}
                </div>
              </div>
              <div className="rounded-xl border border-[#1E293B] bg-[#0B1120] p-3">
                <div className="text-xs text-slate-400">Mini 2027 Pool</div>
                <div className="font-broadcast text-2xl font-bold text-sky-400">
                  {poolStats.mini2027}
                </div>
              </div>
              <div className="rounded-xl border border-[#1E293B] bg-[#0B1120] p-3">
                <div className="text-xs text-slate-400">Uncapped SMAT</div>
                <div className="font-broadcast text-2xl font-bold text-emerald-400">
                  {poolStats.smat2027}
                </div>
              </div>
              <div className="rounded-xl border border-[#1E293B] bg-[#0B1120] p-3">
                <div className="text-xs text-slate-400">All-Time Legends</div>
                <div className="font-broadcast text-2xl font-bold text-amber-400">
                  {poolStats.legends}
                </div>
              </div>
            </div>
          </div>

          {/* Bulk JSON / CSV Paste Updater */}
          <div className="glass-card rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 font-broadcast text-xl font-bold text-white">
                  <Upload className="h-5 w-5 text-amber-400" />
                  Bulk JSON / CSV Paste Updater
                </h3>
                <p className="text-xs text-slate-400">
                  Paste a JSON array or CSV with headers to add/update players without redeploying.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setBulkText(SAMPLE_JSON)}
                  className="rounded-lg border border-[#1E293B] bg-[#0B1120] px-3 py-1.5 text-xs text-slate-300 hover:border-amber-500/40"
                >
                  Load JSON Sample
                </button>
                <button
                  onClick={() => setBulkText(SAMPLE_CSV)}
                  className="rounded-lg border border-[#1E293B] bg-[#0B1120] px-3 py-1.5 text-xs text-slate-300 hover:border-amber-500/40"
                >
                  Load CSV Sample
                </button>
              </div>
            </div>

            <textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={8}
              placeholder="Paste JSON array or CSV rows here..."
              className="mt-4 w-full rounded-xl border border-[#1E293B] bg-[#0B1120] p-4 font-mono text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
            />

            {parsedPreview.error && (
              <p className="mt-2 text-xs text-rose-400">{parsedPreview.error}</p>
            )}

            {parsedPreview.items.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-400">
                    Ready to upsert {parsedPreview.items.length} player(s)
                  </span>
                  <button
                    onClick={handleBulkPush}
                    disabled={syncing || !isFirebaseConfigured}
                    className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-[#0B1120] hover:bg-emerald-400 disabled:opacity-50"
                  >
                    Push to Firebase players/
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto rounded-xl border border-[#1E293B] bg-[#0B1120] p-2">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400 border-b border-[#1E293B]">
                      <tr>
                        <th className="p-2">Name</th>
                        <th className="p-2">Role</th>
                        <th className="p-2">Country</th>
                        <th className="p-2">Base</th>
                        <th className="p-2">OVR</th>
                        <th className="p-2">Pool</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedPreview.items.map((p) => (
                        <tr key={p.id} className="border-b border-[#1E293B]/50">
                          <td className="p-2 font-medium text-white">{p.name}</td>
                          <td className="p-2 text-slate-300">{p.role}</td>
                          <td className="p-2 text-slate-300">{p.country}</td>
                          <td className="p-2 text-amber-400">₹{p.basePrice} Cr</td>
                          <td className="p-2 text-emerald-400">{p.rating}</td>
                          <td className="p-2 text-slate-400">{p.pool}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
