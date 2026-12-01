export type FranchiseId =
  | 'CSK'
  | 'MI'
  | 'RCB'
  | 'KKR'
  | 'SRH'
  | 'RR'
  | 'DC'
  | 'PBKS'
  | 'LSG'
  | 'GT';

export type PlayerRole = 'BAT' | 'BOWL' | 'AR' | 'WK';

export type PlayerPool = 'retained2027' | 'mini2027' | 'smat2027' | 'legends';

export interface Player {
  id: string;
  name: string;
  role: PlayerRole;
  country: string;
  isOverseas: boolean;
  isUncapped: boolean;
  basePrice: number; // in Cr, e.g. 2.0, 0.30
  rating: number; // 65 - 99 OVR
  pool: PlayerPool;
  team2027?: FranchiseId | null;
  retentionPrice2027?: number; // actual 2027 retained price in Cr
  era?: string; // e.g. '2016 Prime' for legends
  stats?: {
    matches?: number;
    runs?: number;
    strikeRate?: number;
    wickets?: number;
    economy?: number;
    specialty?: string;
  };
}

export type AuctionMode =
  | 'mega_fresh'
  | 'mega_retention'
  | 'mini_2027'
  | 'legends';

export type RoomStage =
  | 'lobby'
  | 'retention'
  | 'auction'
  | 'trade'
  | 'results';

export interface SquadPlayer extends Player {
  boughtFor: number; // in Cr
  acquiredVia: 'retained' | 'auction' | 'trade';
  boughtBy?: FranchiseId;
}

export interface RoomTeamState {
  id: FranchiseId;
  owner: string | null; // username
  purse: number; // remaining Cr
  squad: SquadPlayer[];
  retentionsLocked?: boolean;
  retainedIds?: string[];
  tradeReady?: boolean;
  playing12Ids?: string[];
  impactPlayerId?: string;
  captainId?: string;
  playing12Locked?: boolean;
}

export interface BidEntry {
  teamId: FranchiseId;
  username: string;
  amount: number;
  timestamp: number;
}

export interface CurrentAuctionLot {
  playerIndex: number;
  playerId: string;
  currentBid: number;
  highestBidder: FranchiseId | null;
  highestBidderName: string | null;
  endsAt: number; // epoch ms
  paused: boolean;
  remainingMsOnPause?: number;
  history: BidEntry[];
  status: 'bidding' | 'sold' | 'unsold';
}

export interface TradeOffer {
  id: string;
  fromTeam: FranchiseId;
  toTeam: FranchiseId;
  offeredPlayerIds: string[];
  requestedPlayerIds: string[];
  cashFromSender: number; // Cr (+ means fromTeam pays toTeam)
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: number;
}

export interface RoomConfig {
  mode: AuctionMode;
  bidTimerSec: number; // 5 - 20
  tradeTimerMin: number; // 2 - 5
}

export interface LastSaleNote {
  playerId: string;
  playerName: string;
  teamId: FranchiseId | null;
  soldPrice: number;
  note: string;
  tag: 'STEAL' | 'OVERPAY' | 'PURSE_BREAKER' | 'SMAT_GEM' | 'MARQUEE' | 'UNSOLD';
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  type: 'user' | 'system' | 'ai_note' | 'gif';
  sender: string;
  teamId?: FranchiseId | null;
  text: string;
  gifUrl?: string;
  gifTitle?: string;
  timestamp: number;
}

export interface TournamentMatch {
  id: string;
  stage: 'League' | 'Qualifier 1' | 'Eliminator' | 'Qualifier 2' | 'Final';
  teamA: FranchiseId;
  teamB: FranchiseId;
  scoreA: string;
  scoreB: string;
  winner: FranchiseId;
  margin: string;
}

export interface TournamentStanding {
  rank: number;
  franchiseId: FranchiseId;
  owner: string;
  isAI: boolean;
  stageReached:
    | 'Champion'
    | 'Runner-Up'
    | 'Qualifier 2 (3rd)'
    | 'Eliminator (4th)'
    | 'League Stage';
  played: number;
  won: number;
  lost: number;
  nrr: number;
  points: number;
  formScore: number;
  playing12: {
    id: string;
    name: string;
    role: PlayerRole;
    isOverseas: boolean;
    rating: number;
    boughtFor: number;
  }[];
}

export interface TournamentAward {
  title: 'MVP' | 'Orange Cap' | 'Purple Cap' | 'Emerging Player' | 'Super Striker';
  playerName: string;
  franchiseId: FranchiseId;
  managerName: string;
  statLine: string;
}

export interface TournamentResult {
  simulatedAt: number;
  standings: TournamentStanding[];
  playoffs: TournamentMatch[];
  finalScoreline: string;
  awards: TournamentAward[];
}

export type RoomVisibility = 'public' | 'private';
export type RoomStatus = 'lobby' | 'live' | 'completed';

export interface AuctionRoom {
  code: string;
  roomCode: string;
  host: string;
  hostName: string;
  mode: AuctionMode;
  visibility: RoomVisibility;
  status: RoomStatus;
  playerCount: number;
  takenTeams?: FranchiseId[];
  createdAt: number;
  stage: RoomStage;
  config: RoomConfig;
  retentionEndsAt?: number;
  tradeEndsAt?: number;
  poolOrder: string[]; // ordered list of player IDs for live auction
  currentLot?: CurrentAuctionLot | null;
  lastSaleNote?: LastSaleNote | null;
  teams: Record<FranchiseId, RoomTeamState>;
  trades?: Record<string, TradeOffer>;
  chat?: Record<string, ChatMessage>;
  tournamentResult?: TournamentResult | null;
  resultsFinalized?: boolean;
}

export interface BestTeamRecord {
  franchiseId: FranchiseId;
  mode: AuctionMode;
  rating: number;
  roomCode: string;
  achievedAt: number;
  playing12: {
    id: string;
    name: string;
    role: PlayerRole;
    isOverseas: boolean;
    rating: number;
    boughtFor: number;
  }[];
}

export interface UserProfile {
  username: string;
  auctionsPlayed: number;
  titlesWon: number;
  podiumFinishes: number;
  bestTeam?: BestTeamRecord | null;
  updatedAt: number;
}

export interface FranchiseMeta {
  id: FranchiseId;
  name: string;
  shortName: string;
  color: string;
  secondaryColor: string;
  miniPurse2027: number; // exact IPL 2027 post-retention purse in Cr
  miniSquadCount2027: number; // official IPL 2027 retained squad count
  titles: number;
  city: string;
}
