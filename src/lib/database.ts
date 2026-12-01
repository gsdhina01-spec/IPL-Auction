import {
  get,
  onValue,
  ref,
  runTransaction,
  set,
  update,
  Unsubscribe,
} from 'firebase/database';
import {
  FRANCHISES,
  FRANCHISE_MAP,
  MAX_OVERSEAS_SQUAD,
  MAX_SQUAD_SIZE,
  MEGA_PURSE,
  RETENTION_SLABS,
} from '../data/franchises';
import { SEED_PLAYERS } from '../data/seedPlayers';
import {
  AuctionRoom,
  BestTeamRecord,
  ChatMessage,
  CurrentAuctionLot,
  FranchiseId,
  Player,
  RoomConfig,
  RoomTeamState,
  RoomVisibility,
  SquadPlayer,
  TournamentResult,
  TradeOffer,
  UserProfile,
} from '../types/auction';
import { db, isFirebaseConfigured } from './firebase';
import { formatCr, generateAuctioneerShortNote, roundCr } from './scoring';

function requireDb() {
  if (!db) {
    throw new Error(
      'Firebase Realtime Database is not configured. Set VITE_FIREBASE_* environment variables.'
    );
  }
  return db;
}

export function sanitizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[.#$[\]/\s]+/g, '_');
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// ==========================================
// PLAYERS CLOUD DATABASE
// ==========================================

export async function ensurePlayersSeeded(): Promise<Player[]> {
  if (!isFirebaseConfigured || !db) return SEED_PLAYERS;
  const playersRef = ref(db, 'players');
  const snap = await get(playersRef);
  if (!snap.exists()) {
    const payload: Record<string, Player> = {};
    for (const p of SEED_PLAYERS) {
      payload[p.id] = p;
    }
    await set(playersRef, payload);
    return SEED_PLAYERS;
  }
  const val = snap.val() as Record<string, Player>;
  return Object.values(val);
}

export function subscribePlayers(callback: (players: Player[]) => void): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback(SEED_PLAYERS);
    return () => {};
  }
  const playersRef = ref(db, 'players');
  return onValue(playersRef, (snap) => {
    if (!snap.exists()) {
      callback([]);
      return;
    }
    const val = snap.val() as Record<string, Player>;
    callback(Object.values(val));
  });
}

export async function syncLatestSquads(): Promise<number> {
  const database = requireDb();
  const updates: Record<string, Player> = {};
  for (const p of SEED_PLAYERS) {
    updates[`players/${p.id}`] = p;
  }
  await update(ref(database), updates);
  return SEED_PLAYERS.length;
}

export async function bulkUpsertPlayers(players: Player[]): Promise<number> {
  const database = requireDb();
  const updates: Record<string, Player> = {};
  for (const p of players) {
    updates[`players/${p.id}`] = p;
  }
  await update(ref(database), updates);
  return players.length;
}

// ==========================================
// GC HALL OF FAME PROFILES
// ==========================================

export function subscribeProfiles(
  callback: (profiles: UserProfile[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }
  const profilesRef = ref(db, 'profiles');
  return onValue(profilesRef, (snap) => {
    if (!snap.exists()) {
      callback([]);
      return;
    }
    const val = snap.val() as Record<string, UserProfile>;
    const list = Object.values(val).sort((a, b) => {
      if (b.titlesWon !== a.titlesWon) return b.titlesWon - a.titlesWon;
      if (b.podiumFinishes !== a.podiumFinishes)
        return b.podiumFinishes - a.podiumFinishes;
      return (b.bestTeam?.rating ?? 0) - (a.bestTeam?.rating ?? 0);
    });
    callback(list);
  });
}

export async function recordAuctionResult(
  username: string,
  opts: {
    isWinner: boolean;
    isPodium: boolean;
    bestTeamCandidate: BestTeamRecord;
  }
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const key = sanitizeKey(username);
  const profileRef = ref(db, `profiles/${key}`);
  await runTransaction(profileRef, (current: UserProfile | null) => {
    const base: UserProfile = current ?? {
      username: username.trim(),
      auctionsPlayed: 0,
      titlesWon: 0,
      podiumFinishes: 0,
      bestTeam: null,
      updatedAt: Date.now(),
    };
    const prevBest = base.bestTeam?.rating ?? 0;
    const nextBest =
      opts.bestTeamCandidate.rating >= prevBest
        ? opts.bestTeamCandidate
        : base.bestTeam;

    return {
      username: base.username || username.trim(),
      auctionsPlayed: (base.auctionsPlayed ?? 0) + 1,
      titlesWon: (base.titlesWon ?? 0) + (opts.isWinner ? 1 : 0),
      podiumFinishes: (base.podiumFinishes ?? 0) + (opts.isPodium ? 1 : 0),
      bestTeam: nextBest ?? null,
      updatedAt: Date.now(),
    };
  });
}

// ==========================================
// ROOMS & LOBBY CLAIM LOCKING
// ==========================================

export async function createRoom(
  hostUsername: string,
  config: RoomConfig,
  visibility: RoomVisibility = 'public'
): Promise<string> {
  const database = requireDb();
  const code = generateRoomCode();
  const cleanHost = hostUsername.trim();

  const teams = {} as Record<FranchiseId, RoomTeamState>;
  for (const f of FRANCHISES) {
    teams[f.id] = {
      id: f.id,
      owner: null,
      purse: config.mode === 'mini_2027' ? f.miniPurse2027 : MEGA_PURSE,
      squad: [],
    };
  }

  const room: AuctionRoom = {
    code,
    roomCode: code,
    host: cleanHost,
    hostName: cleanHost,
    mode: config.mode,
    visibility,
    status: 'lobby',
    playerCount: 0,
    takenTeams: [],
    createdAt: Date.now(),
    stage: 'lobby',
    config,
    poolOrder: [],
    teams,
  };

  await set(ref(database, `rooms/${code}`), room);
  return code;
}

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

export function subscribePublicRooms(
  callback: (rooms: AuctionRoom[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }
  const roomsRef = ref(db, 'rooms');
  return onValue(roomsRef, (snap) => {
    if (!snap.exists()) {
      callback([]);
      return;
    }
    const now = Date.now();
    const val = snap.val() as Record<string, AuctionRoom>;
    const list = Object.values(val)
      .filter((r) => {
        if (!r || r.visibility !== 'public') return false;
        if (r.status === 'completed' || r.stage === 'results') return false;
        if (now - (r.createdAt ?? 0) > THREE_HOURS_MS) return false;
        return true;
      })
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    callback(list);
  });
}

export async function checkRoomExists(code: string): Promise<boolean> {
  const database = requireDb();
  const snap = await get(ref(database, `rooms/${code.toUpperCase()}`));
  return snap.exists();
}

export function subscribeRoom(
  code: string,
  callback: (room: AuctionRoom | null) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    callback(null);
    return () => {};
  }
  const roomRef = ref(db, `rooms/${code.toUpperCase()}`);
  return onValue(roomRef, (snap) => {
    if (!snap.exists()) {
      callback(null);
      return;
    }
    callback(snap.val() as AuctionRoom);
  });
}

export async function claimTeam(
  code: string,
  teamId: FranchiseId,
  username: string
): Promise<{ ok: boolean; error?: string }> {
  const database = requireDb();
  const upperCode = code.toUpperCase();
  const roomRef = ref(database, `rooms/${upperCode}`);
  let result: { ok: boolean; error?: string } = { ok: true };

  await runTransaction(roomRef, (room: AuctionRoom | null) => {
    if (!room || !room.teams) return room;
    const teams = room.teams;
    const target = teams[teamId];
    if (target?.owner && target.owner !== username) {
      result = { ok: false, error: `${teamId} is already claimed by ${target.owner}` };
      return; // abort
    }

    // Release any previously claimed team by this user
    for (const f of FRANCHISES) {
      if (teams[f.id]?.owner === username && f.id !== teamId) {
        teams[f.id].owner = null;
      }
    }

    if (target?.owner === username) {
      teams[teamId].owner = null;
    } else {
      teams[teamId].owner = username;
    }

    const takenTeams = FRANCHISES.filter((f) => Boolean(teams[f.id]?.owner)).map(
      (f) => f.id
    );
    room.takenTeams = takenTeams;
    room.playerCount = takenTeams.length;
    return room;
  });

  return result;
}

export async function updateRoomConfig(
  code: string,
  config: RoomConfig
): Promise<void> {
  const database = requireDb();
  await update(ref(database, `rooms/${code.toUpperCase()}`), {
    config,
    mode: config.mode,
  });
}

export async function updateRoomVisibility(
  code: string,
  visibility: RoomVisibility
): Promise<void> {
  const database = requireDb();
  await set(
    ref(database, `rooms/${code.toUpperCase()}/visibility`),
    visibility
  );
}

// ==========================================
// START AUCTION & RETENTION STAGE
// ==========================================

function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const SPINNER_NAMES = new Set([
  'Noor Ahmad',
  'Varun Chakaravarthy',
  'Kuldeep Yadav',
  'Yuzvendra Chahal',
  'Ravi Bishnoi',
  'Rashid Khan',
  'Wanindu Hasaranga',
  'Amit Mishra',
  'Digvesh Rathi',
  'Suyash Sharma',
]);

export function isSpinnerBowler(player: Player): boolean {
  if (player.role !== 'BOWL') return false;
  if (SPINNER_NAMES.has(player.name)) return true;
  const text = `${player.stats?.specialty ?? ''} ${player.era ?? ''}`.toLowerCase();
  return /spin|leg|googly|wrong-un|mystery|wrist|carrom|chinaman/.test(text);
}

export type AuctionSetName =
  | 'Marquee'
  | 'Capped Batters'
  | 'Capped All-Rounders'
  | 'Capped Wicketkeepers'
  | 'Capped Fast Bowlers'
  | 'Capped Spinners'
  | 'Uncapped';

export function getPlayerSetName(player: Player): AuctionSetName {
  if (player.isUncapped) return 'Uncapped';
  if (player.rating >= 90 || (player.pool === 'mini2027' && player.rating >= 87)) {
    return 'Marquee';
  }
  if (player.role === 'BAT') return 'Capped Batters';
  if (player.role === 'AR') return 'Capped All-Rounders';
  if (player.role === 'WK') return 'Capped Wicketkeepers';
  if (player.role === 'BOWL') {
    return isSpinnerBowler(player) ? 'Capped Spinners' : 'Capped Fast Bowlers';
  }
  return 'Capped Batters';
}

const SET_SEQUENCE: AuctionSetName[] = [
  'Marquee',
  'Capped Batters',
  'Capped All-Rounders',
  'Capped Wicketkeepers',
  'Capped Fast Bowlers',
  'Capped Spinners',
  'Uncapped',
];

function orderPool(players: Player[]): string[] {
  const buckets: Record<AuctionSetName, Player[]> = {
    Marquee: [],
    'Capped Batters': [],
    'Capped All-Rounders': [],
    'Capped Wicketkeepers': [],
    'Capped Fast Bowlers': [],
    'Capped Spinners': [],
    Uncapped: [],
  };

  for (const p of players) {
    buckets[getPlayerSetName(p)].push(p);
  }

  const orderedIds: string[] = [];
  for (const setName of SET_SEQUENCE) {
    const shuffled = fisherYatesShuffle(buckets[setName]);
    for (const p of shuffled) {
      orderedIds.push(p.id);
    }
  }
  return orderedIds;
}

function buildLot(
  playerIndex: number,
  player: Player,
  bidTimerSec: number
): CurrentAuctionLot {
  return {
    playerIndex,
    playerId: player.id,
    currentBid: player.basePrice,
    highestBidder: null,
    highestBidderName: null,
    endsAt: Date.now() + bidTimerSec * 1000,
    paused: false,
    history: [],
    status: 'bidding',
  };
}

export async function startRoomAuction(
  room: AuctionRoom,
  allPlayers: Player[]
): Promise<void> {
  const database = requireDb();
  const code = room.code.toUpperCase();
  const { mode, bidTimerSec } = room.config;

  const updatedTeams = { ...room.teams };
  for (const f of FRANCHISES) {
    const existingOwner = room.teams[f.id]?.owner ?? null;
    if (mode === 'mini_2027') {
      const retained = allPlayers
        .filter((p) => p.pool === 'retained2027' && p.team2027 === f.id)
        .map<SquadPlayer>((p) => ({
          ...p,
          boughtFor: p.retentionPrice2027 ?? p.basePrice,
          acquiredVia: 'retained',
          boughtBy: f.id,
        }));
      updatedTeams[f.id] = {
        id: f.id,
        owner: existingOwner,
        purse: f.miniPurse2027,
        squad: retained,
      };
    } else {
      updatedTeams[f.id] = {
        id: f.id,
        owner: existingOwner,
        purse: MEGA_PURSE,
        squad: [],
        retentionsLocked: false,
        retainedIds: [],
      };
    }
  }

  if (mode === 'mega_retention') {
    await update(ref(database, `rooms/${code}`), {
      stage: 'retention',
      status: 'live',
      mode,
      retentionEndsAt: Date.now() + 90_000,
      teams: updatedTeams,
      poolOrder: [],
      currentLot: null,
    });
    return;
  }

  let poolPlayers: Player[] = [];
  if (mode === 'mega_fresh') {
    poolPlayers = allPlayers.filter(
      (p) =>
        p.pool === 'retained2027' ||
        p.pool === 'mini2027' ||
        p.pool === 'smat2027'
    );
  } else if (mode === 'mini_2027') {
    poolPlayers = allPlayers.filter(
      (p) => p.pool === 'mini2027' || p.pool === 'smat2027'
    );
  } else if (mode === 'legends') {
    poolPlayers = allPlayers.filter((p) => p.pool === 'legends');
  }

  const poolOrder = orderPool(poolPlayers);
  const firstPlayer = poolPlayers.find((p) => p.id === poolOrder[0]);

  await update(ref(database, `rooms/${code}`), {
    stage: 'auction',
    status: 'live',
    mode,
    teams: updatedTeams,
    poolOrder,
    currentLot: firstPlayer ? buildLot(0, firstPlayer, bidTimerSec) : null,
  });
}

export async function saveTeamRetentions(
  code: string,
  teamId: FranchiseId,
  selectedPlayers: Player[]
): Promise<void> {
  const database = requireDb();
  const limited = selectedPlayers.slice(0, 6);
  let totalCost = 0;
  const squad: SquadPlayer[] = limited.map((p, idx) => {
    const slab = p.isUncapped && idx >= 4 ? 4 : RETENTION_SLABS[idx] ?? 4;
    totalCost += slab;
    return {
      ...p,
      boughtFor: slab,
      acquiredVia: 'retained',
      boughtBy: teamId,
    };
  });

  await update(ref(database, `rooms/${code.toUpperCase()}/teams/${teamId}`), {
    squad,
    purse: roundCr(MEGA_PURSE - totalCost),
    retentionsLocked: true,
    retainedIds: limited.map((p) => p.id),
  });
}

export async function finalizeRetentionStage(
  room: AuctionRoom,
  allPlayers: Player[]
): Promise<void> {
  const database = requireDb();
  const code = room.code.toUpperCase();

  const retainedSet = new Set<string>();
  for (const f of FRANCHISES) {
    const t = room.teams[f.id];
    for (const id of t?.retainedIds ?? []) {
      retainedSet.add(id);
    }
    for (const sq of t?.squad ?? []) {
      retainedSet.add(sq.id);
    }
  }

  const poolPlayers = allPlayers.filter(
    (p) =>
      ((p.pool === 'retained2027' && !retainedSet.has(p.id)) ||
        p.pool === 'mini2027' ||
        p.pool === 'smat2027')
  );

  const poolOrder = orderPool(poolPlayers);
  const firstPlayer = poolPlayers.find((p) => p.id === poolOrder[0]);

  await update(ref(database, `rooms/${code}`), {
    stage: 'auction',
    poolOrder,
    currentLot: firstPlayer
      ? buildLot(0, firstPlayer, room.config.bidTimerSec)
      : null,
  });
}

// ==========================================
// LIVE AUCTION BIDDING & HAMMER
// ==========================================

export async function placeBid(
  room: AuctionRoom,
  teamId: FranchiseId,
  username: string,
  bidAmount: number,
  currentPlayer: Player
): Promise<{ ok: boolean; error?: string }> {
  const database = requireDb();
  const team = room.teams[teamId];
  if (!team) return { ok: false, error: 'Team not found' };

  const squad = team.squad ?? [];
  if (squad.length >= MAX_SQUAD_SIZE) {
    return { ok: false, error: `Squad full (${MAX_SQUAD_SIZE}/${MAX_SQUAD_SIZE})` };
  }
  const overseasCount = squad.filter((p) => p.isOverseas).length;
  if (currentPlayer.isOverseas && overseasCount >= MAX_OVERSEAS_SQUAD) {
    return {
      ok: false,
      error: `Overseas limit reached (${MAX_OVERSEAS_SQUAD}/${MAX_OVERSEAS_SQUAD})`,
    };
  }
  if (roundCr(bidAmount) > roundCr(team.purse)) {
    return { ok: false, error: 'Insufficient purse' };
  }

  const lotRef = ref(database, `rooms/${room.code.toUpperCase()}/currentLot`);
  let txResult: { ok: boolean; error?: string } = { ok: true };

  await runTransaction(lotRef, (lot: CurrentAuctionLot | null) => {
    if (!lot || lot.status !== 'bidding' || lot.paused) {
      txResult = { ok: false, error: 'Bidding is not active' };
      return;
    }
    if (lot.highestBidder === teamId) {
      txResult = { ok: false, error: 'You already hold the highest bid' };
      return;
    }
    const minRequired = lot.highestBidder
      ? roundCr(lot.currentBid + 0.05)
      : roundCr(currentPlayer.basePrice);

    if (roundCr(bidAmount) < minRequired) {
      txResult = { ok: false, error: 'Bid was outpaced' };
      return;
    }

    const history = [...(lot.history ?? [])];
    history.unshift({
      teamId,
      username,
      amount: roundCr(bidAmount),
      timestamp: Date.now(),
    });

    return {
      ...lot,
      currentBid: roundCr(bidAmount),
      highestBidder: teamId,
      highestBidderName: username,
      endsAt: Date.now() + room.config.bidTimerSec * 1000,
      history: history.slice(0, 12),
    };
  });

  return txResult;
}

export async function resolveCurrentLot(
  room: AuctionRoom,
  allPlayers: Player[]
): Promise<void> {
  const database = requireDb();
  const code = room.code.toUpperCase();
  const lot = room.currentLot;
  if (!lot) return;

  const player = allPlayers.find((p) => p.id === lot.playerId);
  const updates: Record<string, unknown> = {};

  if (player) {
    const purseBeforeBuy = lot.highestBidder
      ? room.teams[lot.highestBidder]?.purse ?? 0
      : 0;

    if (lot.highestBidder) {
      const winnerTeam = room.teams[lot.highestBidder];
      const currentSquad = winnerTeam.squad ?? [];
      const newSquad: SquadPlayer[] = [
        ...currentSquad,
        {
          ...player,
          boughtFor: lot.currentBid,
          acquiredVia: 'auction',
          boughtBy: lot.highestBidder,
        },
      ];
      updates[`teams/${lot.highestBidder}/squad`] = newSquad;
      updates[`teams/${lot.highestBidder}/purse`] = roundCr(
        winnerTeam.purse - lot.currentBid
      );
    }

    const shortNote = generateAuctioneerShortNote(
      player,
      lot.currentBid,
      lot.highestBidder,
      purseBeforeBuy
    );
    updates['lastSaleNote'] = shortNote;

    const now = Date.now();
    const sysId = `sys_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const aiId = `ai_${now + 1}_${Math.random().toString(36).slice(2, 6)}`;

    updates[`chat/${sysId}`] = {
      id: sysId,
      type: 'system',
      sender: 'Auctioneer',
      teamId: lot.highestBidder ?? null,
      text: lot.highestBidder
        ? `SOLD! ${player.name} goes to ${lot.highestBidder} for ${formatCr(lot.currentBid)}`
        : `UNSOLD: ${player.name} (${formatCr(player.basePrice)})`,
      timestamp: now,
    } satisfies ChatMessage;

    updates[`chat/${aiId}`] = {
      id: aiId,
      type: 'ai_note',
      sender: 'AI Auctioneer',
      teamId: lot.highestBidder ?? null,
      text: shortNote.note,
      timestamp: now + 1,
    } satisfies ChatMessage;
  }

  const nextIndex = lot.playerIndex + 1;
  if (nextIndex >= (room.poolOrder?.length ?? 0)) {
    updates['stage'] = 'trade';
    updates['tradeEndsAt'] =
      Date.now() + room.config.tradeTimerMin * 60 * 1000;
    updates['currentLot'] = null;
  } else {
    const nextPlayerId = room.poolOrder[nextIndex];
    const nextPlayer = allPlayers.find((p) => p.id === nextPlayerId);
    if (nextPlayer) {
      updates['currentLot'] = buildLot(
        nextIndex,
        nextPlayer,
        room.config.bidTimerSec
      );
    } else {
      updates['stage'] = 'trade';
      updates['tradeEndsAt'] =
        Date.now() + room.config.tradeTimerMin * 60 * 1000;
      updates['currentLot'] = null;
    }
  }

  await update(ref(database, `rooms/${code}`), updates);
}

export async function togglePauseLot(room: AuctionRoom): Promise<void> {
  const database = requireDb();
  const lot = room.currentLot;
  if (!lot) return;
  const code = room.code.toUpperCase();
  if (lot.paused) {
    const remaining = lot.remainingMsOnPause ?? room.config.bidTimerSec * 1000;
    await update(ref(database, `rooms/${code}/currentLot`), {
      paused: false,
      endsAt: Date.now() + remaining,
      remainingMsOnPause: null,
    });
  } else {
    const remaining = Math.max(2000, lot.endsAt - Date.now());
    await update(ref(database, `rooms/${code}/currentLot`), {
      paused: true,
      remainingMsOnPause: remaining,
    });
  }
}

export async function skipToTradeWindow(room: AuctionRoom): Promise<void> {
  const database = requireDb();
  await update(ref(database, `rooms/${room.code.toUpperCase()}`), {
    stage: 'trade',
    tradeEndsAt: Date.now() + room.config.tradeTimerMin * 60 * 1000,
    currentLot: null,
  });
}

// ==========================================
// TRADE WINDOW & RESULTS
// ==========================================

export async function proposeTrade(
  code: string,
  offer: Omit<TradeOffer, 'id' | 'status' | 'createdAt'>
): Promise<void> {
  const database = requireDb();
  const id = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const fullOffer: TradeOffer = {
    ...offer,
    id,
    status: 'pending',
    createdAt: Date.now(),
  };
  await set(ref(database, `rooms/${code.toUpperCase()}/trades/${id}`), fullOffer);
}

export async function respondTrade(
  code: string,
  tradeId: string,
  accept: boolean
): Promise<{ ok: boolean; error?: string }> {
  const database = requireDb();
  const roomRef = ref(database, `rooms/${code.toUpperCase()}`);
  let txResult: { ok: boolean; error?: string } = { ok: true };

  await runTransaction(roomRef, (room: AuctionRoom | null) => {
    if (!room || !room.trades?.[tradeId]) {
      txResult = { ok: false, error: 'Trade not found' };
      return;
    }
    const trade = room.trades[tradeId];
    if (trade.status !== 'pending') {
      txResult = { ok: false, error: 'Trade already resolved' };
      return;
    }
    if (!accept) {
      room.trades[tradeId].status = 'rejected';
      return room;
    }

    const fromTeam = room.teams[trade.fromTeam];
    const toTeam = room.teams[trade.toTeam];
    const fromSquad = [...(fromTeam.squad ?? [])];
    const toSquad = [...(toTeam.squad ?? [])];

    const offeredPlayers = fromSquad.filter((p) =>
      (trade.offeredPlayerIds ?? []).includes(p.id)
    );
    const requestedPlayers = toSquad.filter((p) =>
      (trade.requestedPlayerIds ?? []).includes(p.id)
    );

    if (
      offeredPlayers.length !== (trade.offeredPlayerIds ?? []).length ||
      requestedPlayers.length !== (trade.requestedPlayerIds ?? []).length
    ) {
      txResult = { ok: false, error: 'One or more players no longer in squad' };
      room.trades[tradeId].status = 'cancelled';
      return room;
    }

    const nextFromPurse = roundCr(fromTeam.purse - trade.cashFromSender);
    const nextToPurse = roundCr(toTeam.purse + trade.cashFromSender);

    if (nextFromPurse < 0 || nextToPurse < 0) {
      txResult = { ok: false, error: 'Insufficient purse for cash component' };
      return;
    }

    const nextFromSquad = [
      ...fromSquad.filter((p) => !(trade.offeredPlayerIds ?? []).includes(p.id)),
      ...requestedPlayers.map((p) => ({
        ...p,
        acquiredVia: 'trade' as const,
        boughtBy: trade.fromTeam,
      })),
    ];
    const nextToSquad = [
      ...toSquad.filter((p) => !(trade.requestedPlayerIds ?? []).includes(p.id)),
      ...offeredPlayers.map((p) => ({
        ...p,
        acquiredVia: 'trade' as const,
        boughtBy: trade.toTeam,
      })),
    ];

    if (
      nextFromSquad.filter((p) => p.isOverseas).length > MAX_OVERSEAS_SQUAD ||
      nextToSquad.filter((p) => p.isOverseas).length > MAX_OVERSEAS_SQUAD
    ) {
      txResult = { ok: false, error: 'Trade exceeds 8 overseas squad limit' };
      return;
    }

    room.teams[trade.fromTeam].squad = nextFromSquad;
    room.teams[trade.fromTeam].purse = nextFromPurse;
    room.teams[trade.toTeam].squad = nextToSquad;
    room.teams[trade.toTeam].purse = nextToPurse;
    room.trades[tradeId].status = 'accepted';
    return room;
  });

  return txResult;
}

export async function finishTradeWindow(code: string): Promise<void> {
  const database = requireDb();
  await update(ref(database, `rooms/${code.toUpperCase()}`), {
    stage: 'results',
  });
}

export async function updatePlaying12(
  code: string,
  teamId: FranchiseId,
  playing12Ids: string[]
): Promise<void> {
  const database = requireDb();
  await set(
    ref(database, `rooms/${code.toUpperCase()}/teams/${teamId}/playing12Ids`),
    playing12Ids
  );
}

export async function savePlaying12Selection(
  code: string,
  teamId: FranchiseId,
  payload: {
    playing12Ids: string[];
    impactPlayerId: string;
    captainId: string;
  }
): Promise<void> {
  const database = requireDb();
  await update(ref(database, `rooms/${code.toUpperCase()}/teams/${teamId}`), {
    playing12Ids: payload.playing12Ids,
    impactPlayerId: payload.impactPlayerId,
    captainId: payload.captainId,
    playing12Locked: true,
  });
}

export async function saveTournamentResult(
  code: string,
  result: TournamentResult
): Promise<void> {
  const database = requireDb();
  await update(ref(database, `rooms/${code.toUpperCase()}`), {
    tournamentResult: result,
    resultsFinalized: true,
    status: 'completed',
  });
}

export async function markResultsFinalized(code: string): Promise<void> {
  const database = requireDb();
  await set(ref(database, `rooms/${code.toUpperCase()}/resultsFinalized`), true);
}

export function getFranchiseColor(id: FranchiseId): string {
  return FRANCHISE_MAP[id]?.color ?? '#F59E0B';
}

// ==========================================
// LIVE ROOM CHAT & GIFS
// ==========================================

export async function sendChatMessage(
  code: string,
  msg: Omit<ChatMessage, 'id' | 'timestamp'>
): Promise<void> {
  const database = requireDb();
  const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const full: ChatMessage = {
    ...msg,
    id,
    timestamp: Date.now(),
  };
  await set(ref(database, `rooms/${code.toUpperCase()}/chat/${id}`), full);
}
