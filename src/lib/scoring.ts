import { MAX_OVERSEAS_PLAYING12 } from '../data/franchises';
import { FranchiseId, LastSaleNote, Player, SquadPlayer } from '../types/auction';

/**
 * Official tiered IPL bid increments:
 * +5L (0.05 Cr) under ₹1 Cr
 * +10L (0.10 Cr) under ₹2 Cr
 * +20L (0.20 Cr) under ₹5 Cr
 * +25L (0.25 Cr) at or above ₹5 Cr
 */
export function getNextBidIncrement(currentBid: number): number {
  if (currentBid < 1) return 0.05;
  if (currentBid < 2) return 0.1;
  if (currentBid < 5) return 0.2;
  return 0.25;
}

export function roundCr(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatCr(value: number): string {
  return `₹${roundCr(value).toFixed(2)} Cr`;
}

/**
 * Auto-selects the highest-rated valid Playing 12 (max 4 overseas, prefers >= 1 WK,
 * balanced BAT/AR/BOWL) from a franchise's squad.
 */
export function autoSelectPlaying12(squad: SquadPlayer[]): SquadPlayer[] {
  if (squad.length === 0) return [];
  const sorted = [...squad].sort((a, b) => b.rating - a.rating);
  const selected: SquadPlayer[] = [];
  let overseasCount = 0;

  const canAdd = (p: SquadPlayer) => {
    if (selected.some((s) => s.id === p.id)) return false;
    if (p.isOverseas && overseasCount >= MAX_OVERSEAS_PLAYING12) return false;
    return true;
  };

  const add = (p: SquadPlayer) => {
    selected.push(p);
    if (p.isOverseas) overseasCount++;
  };

  // Ensure at least 1 WK, 3 BAT, 2 AR, 3 BOWL if available
  const quotas: Array<{ role: Player['role']; count: number }> = [
    { role: 'WK', count: 1 },
    { role: 'BOWL', count: 3 },
    { role: 'BAT', count: 3 },
    { role: 'AR', count: 2 },
  ];

  for (const q of quotas) {
    let added = 0;
    for (const p of sorted) {
      if (added >= q.count) break;
      if (p.role === q.role && canAdd(p)) {
        add(p);
        added++;
      }
    }
  }

  // Fill remaining up to 12 by highest rating respecting overseas limit
  for (const p of sorted) {
    if (selected.length >= 12) break;
    if (canAdd(p)) {
      add(p);
    }
  }

  return selected;
}

export interface GCEvaluation {
  totalScore: number;
  avgRating: number;
  balanceBonus: number;
  purseBonus: number;
  overseasCount: number;
  roleCounts: Record<Player['role'], number>;
  valid12: boolean;
}

/**
 * Evaluates a Playing 12 for Grand Championship (GC) leaderboard ranking.
 */
export function evaluatePlaying12(
  playing12: SquadPlayer[],
  remainingPurse: number
): GCEvaluation {
  const roleCounts: Record<Player['role'], number> = {
    BAT: 0,
    BOWL: 0,
    AR: 0,
    WK: 0,
  };
  let ratingSum = 0;
  let overseasCount = 0;

  for (const p of playing12) {
    roleCounts[p.role]++;
    ratingSum += p.rating;
    if (p.isOverseas) overseasCount++;
  }

  const count = playing12.length;
  const avgRating = count > 0 ? ratingSum / count : 0;

  // Balance bonus (up to +6 pts)
  let balanceBonus = 0;
  if (roleCounts.WK >= 1) balanceBonus += 1.5;
  if (roleCounts.BAT >= 3) balanceBonus += 1.5;
  if (roleCounts.AR >= 2) balanceBonus += 1.5;
  if (roleCounts.BOWL >= 3) balanceBonus += 1.5;

  // Penalty if < 11 players or > 4 overseas
  const sizePenalty = count < 11 ? (11 - count) * 6 : 0;
  const overseasPenalty = overseasCount > MAX_OVERSEAS_PLAYING12 ? 10 : 0;

  // Small purse efficiency bonus (max +1.5 pts)
  const purseBonus = Math.min(1.5, Math.max(0, remainingPurse * 0.04));

  const totalScore = roundCr(
    Math.max(0, avgRating + balanceBonus + purseBonus - sizePenalty - overseasPenalty)
  );

  return {
    totalScore,
    avgRating: roundCr(avgRating),
    balanceBonus: roundCr(balanceBonus),
    purseBonus: roundCr(purseBonus),
    overseasCount,
    roleCounts,
    valid12: count >= 11 && overseasCount <= MAX_OVERSEAS_PLAYING12,
  };
}

/**
 * Generates a punchy 1-sentence AI Auctioneer Short Note immediately after a lot is resolved.
 */
export function generateAuctioneerShortNote(
  player: Player,
  soldPrice: number,
  buyerId: FranchiseId | null,
  purseBeforeBuy: number
): LastSaleNote {
  if (!buyerId) {
    return {
      playerId: player.id,
      playerName: player.name,
      teamId: null,
      soldPrice: 0,
      tag: 'UNSOLD',
      note: `${player.name} (${player.rating} OVR) goes unsold at ${formatCr(player.basePrice)} — potential accelerated-round bargain later.`,
      timestamp: Date.now(),
    };
  }

  const budgetShare = purseBeforeBuy > 0 ? soldPrice / purseBeforeBuy : 0;

  if (budgetShare > 0.35 && soldPrice >= 6) {
    return {
      playerId: player.id,
      playerName: player.name,
      teamId: buyerId,
      soldPrice,
      tag: 'PURSE_BREAKER',
      note: `Purse-breaker alert: ${buyerId} torched ${Math.round(budgetShare * 100)}% of their remaining war chest (${formatCr(soldPrice)}) to land ${player.name}!`,
      timestamp: Date.now(),
    };
  }

  if (player.isUncapped || player.pool === 'smat2027') {
    if (soldPrice >= 3) {
      return {
        playerId: player.id,
        playerName: player.name,
        teamId: buyerId,
        soldPrice,
        tag: 'SMAT_GEM',
        note: `SMAT scouting war: ${buyerId} outbid rivals at ${formatCr(soldPrice)} (${Math.round(soldPrice / Math.max(0.1, player.basePrice))}x base) for uncapped gem ${player.name}.`,
        timestamp: Date.now(),
      };
    }
    return {
      playerId: player.id,
      playerName: player.name,
      teamId: buyerId,
      soldPrice,
      tag: 'SMAT_GEM',
      note: `Smart domestic scouting by ${buyerId} — snapping up SMAT standout ${player.name} (${player.rating} form) for just ${formatCr(soldPrice)}.`,
      timestamp: Date.now(),
    };
  }

  if (player.rating >= 86 && soldPrice <= Math.max(player.basePrice * 1.5, 3.0)) {
    return {
      playerId: player.id,
      playerName: player.name,
      teamId: buyerId,
      soldPrice,
      tag: 'STEAL',
      note: `Steal of the session! ${buyerId} bagged ${player.rating}-rated ${player.name} for a bargain ${formatCr(soldPrice)}.`,
      timestamp: Date.now(),
    };
  }

  if (
    (soldPrice >= player.basePrice * 4 && player.rating < 88) ||
    (soldPrice >= 15 && player.rating < 89)
  ) {
    return {
      playerId: player.id,
      playerName: player.name,
      teamId: buyerId,
      soldPrice,
      tag: 'OVERPAY',
      note: `Overpay warning: ${buyerId} stretched to ${formatCr(soldPrice)} for ${player.name} (${player.rating} OVR) in a heated bidding duel.`,
      timestamp: Date.now(),
    };
  }

  return {
    playerId: player.id,
    playerName: player.name,
    teamId: buyerId,
    soldPrice,
    tag: 'MARQUEE',
    note: `Statement signing by ${buyerId}: ${player.name} (${player.rating} form) locks into the core for ${formatCr(soldPrice)}.`,
    timestamp: Date.now(),
  };
}
