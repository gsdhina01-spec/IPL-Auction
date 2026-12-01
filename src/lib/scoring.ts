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

export type ReportGrade = 'S' | 'A' | 'B' | 'C';

export interface SquadReportCard {
  overallRating: number; // 0 - 100
  grades: {
    battingPower: ReportGrade;
    bowlingAttack: ReportGrade;
    allRoundBalance: ReportGrade;
    benchDepth: ReportGrade;
  };
  paceCount: number;
  spinCount: number;
  overseasCount: number;
  bestValueSteal: {
    name: string;
    role: Player['role'];
    rating: number;
    boughtFor: number;
    ratio: number;
  } | null;
  biggestOverpay: {
    name: string;
    role: Player['role'];
    rating: number;
    boughtFor: number;
  } | null;
}

function scoreToGrade(score: number): ReportGrade {
  if (score >= 88) return 'S';
  if (score >= 76) return 'A';
  if (score >= 62) return 'B';
  return 'C';
}

function isSpinPlayer(p: SquadPlayer): boolean {
  const text = `${p.stats?.specialty ?? ''} ${p.era ?? ''} ${p.name}`.toLowerCase();
  return /spin|leg|googly|wrong-un|mystery|wrist|carrom|chinaman|noor|varun|kuldeep|chahal|bishnoi|rashid|hasaranga|mishra|rathi|suyash|narine|axar|jadeja|sundar|ashwin/.test(
    text
  );
}

/**
 * Evaluates an entire franchise squad post-auction for the Squad Rating & Report Card view.
 */
export function evaluateSquadReportCard(
  squad: SquadPlayer[],
  remainingPurse: number
): SquadReportCard {
  if (squad.length === 0) {
    return {
      overallRating: 0,
      grades: {
        battingPower: 'C',
        bowlingAttack: 'C',
        allRoundBalance: 'C',
        benchDepth: 'C',
      },
      paceCount: 0,
      spinCount: 0,
      overseasCount: 0,
      bestValueSteal: null,
      biggestOverpay: null,
    };
  }

  const sorted = [...squad].sort((a, b) => b.rating - a.rating);
  const top12 = sorted.slice(0, 12);
  const top12Avg =
    top12.reduce((sum, p) => sum + p.rating, 0) / Math.max(1, top12.length);

  const batters = sorted.filter(
    (p) => p.role === 'BAT' || p.role === 'WK' || p.role === 'AR'
  );
  const bowlers = sorted.filter((p) => p.role === 'BOWL' || p.role === 'AR');
  const wkCount = squad.filter((p) => p.role === 'WK').length;
  const arCount = squad.filter((p) => p.role === 'AR').length;
  const overseasCount = squad.filter((p) => p.isOverseas).length;

  const spinCount = bowlers.filter((p) => isSpinPlayer(p)).length;
  const paceCount = bowlers.length - spinCount;

  // 1. Batting Power (0 - 100)
  const top6BatAvg =
    batters.slice(0, 6).reduce((s, p) => s + p.rating, 0) /
    Math.max(1, Math.min(6, batters.length));
  const batDepthScore = Math.min(10, batters.length * 1.3);
  const batScore = batters.length === 0 ? 40 : top6BatAvg * 0.9 + batDepthScore;

  // 2. Bowling Attack (0 - 100)
  const top5BowlAvg =
    bowlers.slice(0, 5).reduce((s, p) => s + p.rating, 0) /
    Math.max(1, Math.min(5, bowlers.length));
  const varietyBonus = (paceCount >= 2 ? 5 : paceCount * 2) + (spinCount >= 2 ? 5 : spinCount * 2);
  const bowlScore = bowlers.length === 0 ? 40 : top5BowlAvg * 0.9 + varietyBonus;

  // 3. All-Round Balance (0 - 100)
  let balanceScore = 52;
  if (wkCount >= 1) balanceScore += 12;
  if (batters.length >= 5) balanceScore += 10;
  if (arCount >= 2) balanceScore += 12;
  if (bowlers.length >= 5) balanceScore += 10;
  if (overseasCount >= 4 && overseasCount <= 8) balanceScore += 4;

  // 4. Bench Depth (0 - 100)
  const benchExtra = Math.max(0, squad.length - 12);
  const benchScore = Math.min(96, 54 + benchExtra * 7);

  // Overall Rating (0 - 100)
  const battingDepthPts = Math.min(10, batters.length * 1.4);
  const bowlingVarietyPts = Math.min(10, paceCount * 2 + spinCount * 2);
  const overseasUtilPts =
    overseasCount >= 4 && overseasCount <= 8
      ? 7
      : Math.min(6, overseasCount * 1.5);
  const purseEffPts = Math.min(8, 3 + Math.max(0, Math.min(5, remainingPurse * 0.2)));

  const rawOverall =
    top12Avg * 0.65 +
    battingDepthPts +
    bowlingVarietyPts +
    overseasUtilPts +
    purseEffPts;

  const overallRating = Math.min(99, Math.max(0, roundCr(rawOverall)));

  // Best Value Steal (highest OVR-to-price ratio)
  let bestSteal: SquadReportCard['bestValueSteal'] = null;
  let bestRatio = -1;
  for (const p of squad) {
    const ratio = roundCr(p.rating / Math.max(0.25, p.boughtFor));
    if (ratio > bestRatio) {
      bestRatio = ratio;
      bestSteal = {
        name: p.name,
        role: p.role,
        rating: p.rating,
        boughtFor: p.boughtFor,
        ratio,
      };
    }
  }

  // Biggest Overpay (highest price relative to OVR)
  let biggestOverpay: SquadReportCard['biggestOverpay'] = null;
  let worstScore = -1;
  for (const p of squad) {
    const expectedPrice = Math.max(1, (p.rating - 72) * 0.65);
    const overpayRatio = p.boughtFor / expectedPrice;
    if (overpayRatio > worstScore || (overpayRatio === worstScore && p.boughtFor > (biggestOverpay?.boughtFor ?? 0))) {
      worstScore = overpayRatio;
      biggestOverpay = {
        name: p.name,
        role: p.role,
        rating: p.rating,
        boughtFor: p.boughtFor,
      };
    }
  }

  return {
    overallRating,
    grades: {
      battingPower: scoreToGrade(batScore),
      bowlingAttack: scoreToGrade(bowlScore),
      allRoundBalance: scoreToGrade(balanceScore),
      benchDepth: scoreToGrade(benchScore),
    },
    paceCount,
    spinCount,
    overseasCount,
    bestValueSteal: bestSteal,
    biggestOverpay,
  };
}
