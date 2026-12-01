import { FRANCHISES } from '../data/franchises';
import {
  AuctionRoom,
  FranchiseId,
  Player,
  SquadPlayer,
  TournamentAward,
  TournamentMatch,
  TournamentResult,
  TournamentStanding,
} from '../types/auction';
import { autoSelectPlaying12, evaluatePlaying12, roundCr } from './scoring';

interface SimTeam {
  id: FranchiseId;
  owner: string;
  isAI: boolean;
  playing12: SquadPlayer[];
  formScore: number;
  played: number;
  won: number;
  lost: number;
  points: number;
  runsFor: number;
  oversFor: number;
  runsAgainst: number;
  oversAgainst: number;
}

interface PlayerTournamentStat {
  id: string;
  name: string;
  franchiseId: FranchiseId;
  managerName: string;
  isUncapped: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  wickets: number;
  mvpPoints: number;
}

function buildPlaying12ForTeam(
  room: AuctionRoom,
  teamId: FranchiseId,
  availablePool: Player[]
): { playing12: SquadPlayer[]; formScore: number } {
  const team = room.teams[teamId];
  let squad = [...(team?.squad ?? [])];

  // Auto-fill unclaimed/short squads so all 10 franchises can compete in the 1-10 league
  if (squad.length < 12) {
    const usedIds = new Set(squad.map((p) => p.id));
    let overseas = squad.filter((p) => p.isOverseas).length;
    for (const candidate of availablePool) {
      if (squad.length >= 12) break;
      if (usedIds.has(candidate.id)) continue;
      if (candidate.isOverseas && overseas >= 4) continue;
      squad.push({
        ...candidate,
        boughtFor: candidate.basePrice,
        acquiredVia: 'auction',
        boughtBy: teamId,
      });
      usedIds.add(candidate.id);
      if (candidate.isOverseas) overseas++;
    }
  }

  let playing12: SquadPlayer[];
  if (team?.playing12Ids && team.playing12Ids.length >= 11) {
    const idSet = new Set(team.playing12Ids);
    playing12 = squad.filter((p) => idSet.has(p.id)).slice(0, 12);
    if (playing12.length < 11) {
      playing12 = autoSelectPlaying12(squad);
    }
  } else {
    playing12 = autoSelectPlaying12(squad);
  }

  const evalRes = evaluatePlaying12(playing12, team?.purse ?? 0);
  const captainBonus = team?.captainId ? 0.8 : 0;
  return {
    playing12,
    formScore: roundCr(evalRes.totalScore + captainBonus),
  };
}

function simulateSingleMatch(
  teamA: SimTeam,
  teamB: SimTeam,
  stage: TournamentMatch['stage'],
  matchId: string,
  playerStats: Map<string, PlayerTournamentStat>
): TournamentMatch {
  const diff = teamA.formScore - teamB.formScore;
  const probA = 1 / (1 + Math.exp(-diff * 0.22));
  const aWins = Math.random() < probA;

  const winTeam = aWins ? teamA : teamB;
  const loseTeam = aWins ? teamB : teamA;

  const winRuns = 172 + Math.floor(Math.random() * 44); // 172 - 215
  const winWickets = 2 + Math.floor(Math.random() * 6); // 2 - 7
  const marginRuns = 4 + Math.floor(Math.random() * 32); // 4 - 35
  const loseRuns = Math.max(125, winRuns - marginRuns);
  const loseWickets = Math.min(10, winWickets + 1 + Math.floor(Math.random() * 4));

  const aRuns = aWins ? winRuns : loseRuns;
  const aWkts = aWins ? winWickets : loseWickets;
  const bRuns = aWins ? loseRuns : winRuns;
  const bWkts = aWins ? loseWickets : winWickets;

  const aOvers = aWkts === 10 ? 19.2 : 20.0;
  const bOvers = bWkts === 10 ? 19.3 : 20.0;

  if (stage === 'League') {
    teamA.played += 1;
    teamB.played += 1;
    teamA.runsFor += aRuns;
    teamA.oversFor += aOvers;
    teamA.runsAgainst += bRuns;
    teamA.oversAgainst += bOvers;

    teamB.runsFor += bRuns;
    teamB.oversFor += bOvers;
    teamB.runsAgainst += aRuns;
    teamB.oversAgainst += aOvers;

    if (aWins) {
      teamA.won += 1;
      teamA.points += 2;
      teamB.lost += 1;
    } else {
      teamB.won += 1;
      teamB.points += 2;
      teamA.lost += 1;
    }
  }

  // Distribute realistic individual runs/wickets/MVP points across Playing 12
  const distributeInnings = (team: SimTeam, totalRuns: number, oppWkts: number) => {
    const batters = team.playing12.filter(
      (p) => p.role === 'BAT' || p.role === 'WK' || p.role === 'AR'
    );
    const bowlers = team.playing12.filter(
      (p) => p.role === 'BOWL' || p.role === 'AR'
    );

    const activeBatters = (batters.length >= 4 ? batters : team.playing12).slice(0, 6);
    let remainingRuns = totalRuns;
    activeBatters.forEach((p, idx) => {
      const stat = playerStats.get(`${team.id}_${p.id}`);
      if (!stat) return;
      const weight = (p.rating / 90) * (idx < 3 ? 1.25 : 0.8);
      const share =
        idx === activeBatters.length - 1
          ? Math.max(0, remainingRuns)
          : Math.min(
              remainingRuns,
              Math.round((totalRuns / activeBatters.length) * weight * (0.6 + Math.random() * 0.8))
            );
      remainingRuns = Math.max(0, remainingRuns - share);
      const balls = Math.max(1, Math.round(share / (1.25 + Math.random() * 0.55)));
      const fours = Math.floor(share / 11);
      const sixes = Math.floor(share / 18);

      stat.runs += share;
      stat.balls += balls;
      stat.fours += fours;
      stat.sixes += sixes;
      stat.mvpPoints += fours * 2.5 + sixes * 3.5;
    });

    const activeBowlers = (bowlers.length >= 3 ? bowlers : team.playing12).slice(0, 5);
    let remainingWkts = oppWkts;
    activeBowlers.forEach((p, idx) => {
      if (remainingWkts <= 0) return;
      const stat = playerStats.get(`${team.id}_${p.id}`);
      if (!stat) return;
      const w =
        idx === activeBowlers.length - 1
          ? remainingWkts
          : Math.min(remainingWkts, Math.floor(Math.random() * 3));
      remainingWkts -= w;
      stat.wickets += w;
      stat.mvpPoints += w * 3.5 + (w >= 2 ? 2.5 : 0);
    });
  };

  distributeInnings(teamA, aRuns, bWkts);
  distributeInnings(teamB, bRuns, aWkts);

  return {
    id: matchId,
    stage,
    teamA: teamA.id,
    teamB: teamB.id,
    scoreA: `${aRuns}/${aWkts} (20.0)`,
    scoreB: `${bRuns}/${bWkts} (20.0)`,
    winner: winTeam.id,
    margin: `${winTeam.id} won by ${marginRuns} runs`,
  };
}

export function simulateIPLTournament(
  room: AuctionRoom,
  allPlayers: Player[]
): TournamentResult {
  // Collect all already-owned player IDs so AI auto-draft doesn't duplicate
  const ownedIds = new Set<string>();
  for (const f of FRANCHISES) {
    for (const p of room.teams[f.id]?.squad ?? []) {
      ownedIds.add(p.id);
    }
  }
  const unownedPool = [...allPlayers]
    .filter((p) => !ownedIds.has(p.id))
    .sort((a, b) => b.rating - a.rating);

  let poolCursor = 0;
  const simTeams: SimTeam[] = FRANCHISES.map((f) => {
    const t = room.teams[f.id];
    const isClaimed = Boolean(t?.owner);
    const slice = unownedPool.slice(poolCursor, poolCursor + 14);
    if ((t?.squad?.length ?? 0) < 12) poolCursor += 14;

    const { playing12, formScore } = buildPlaying12ForTeam(room, f.id, slice);
    return {
      id: f.id,
      owner: t?.owner ?? 'AI Auto-Draft',
      isAI: !isClaimed,
      playing12,
      formScore,
      played: 0,
      won: 0,
      lost: 0,
      points: 0,
      runsFor: 0,
      oversFor: 0,
      runsAgainst: 0,
      oversAgainst: 0,
    };
  });

  const playerStats = new Map<string, PlayerTournamentStat>();
  for (const st of simTeams) {
    for (const p of st.playing12) {
      playerStats.set(`${st.id}_${p.id}`, {
        id: p.id,
        name: p.name,
        franchiseId: st.id,
        managerName: st.owner,
        isUncapped: p.isUncapped || p.pool === 'smat2027',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        mvpPoints: 0,
      });
    }
  }

  // 1. League Stage: Single Round-Robin (45 matches)
  for (let i = 0; i < simTeams.length; i++) {
    for (let j = i + 1; j < simTeams.length; j++) {
      simulateSingleMatch(
        simTeams[i],
        simTeams[j],
        'League',
        `L_${i}_${j}`,
        playerStats
      );
    }
  }

  const calcNrr = (t: SimTeam) =>
    roundCr(
      t.runsFor / Math.max(1, t.oversFor) - t.runsAgainst / Math.max(1, t.oversAgainst)
    );

  const leagueSorted = [...simTeams].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const nrrDiff = calcNrr(b) - calcNrr(a);
    if (nrrDiff !== 0) return nrrDiff;
    return b.formScore - a.formScore;
  });

  // 2. Playoffs: Qualifier 1, Eliminator, Qualifier 2, Final
  const t1 = leagueSorted[0];
  const t2 = leagueSorted[1];
  const t3 = leagueSorted[2];
  const t4 = leagueSorted[3];

  const q1 = simulateSingleMatch(t1, t2, 'Qualifier 1', 'PO_Q1', playerStats);
  const q1Winner = q1.winner === t1.id ? t1 : t2;
  const q1Loser = q1.winner === t1.id ? t2 : t1;

  const elim = simulateSingleMatch(t3, t4, 'Eliminator', 'PO_ELIM', playerStats);
  const elimWinner = elim.winner === t3.id ? t3 : t4;
  const elimLoser = elim.winner === t3.id ? t4 : t3;

  const q2 = simulateSingleMatch(
    q1Loser,
    elimWinner,
    'Qualifier 2',
    'PO_Q2',
    playerStats
  );
  const q2Winner = q2.winner === q1Loser.id ? q1Loser : elimWinner;
  const q2Loser = q2.winner === q1Loser.id ? elimWinner : q1Loser;

  const finalMatch = simulateSingleMatch(
    q1Winner,
    q2Winner,
    'Final',
    'PO_FINAL',
    playerStats
  );
  const champion = finalMatch.winner === q1Winner.id ? q1Winner : q2Winner;
  const runnerUp = finalMatch.winner === q1Winner.id ? q2Winner : q1Winner;

  const finalScoreline = `${finalMatch.teamA} ${finalMatch.scoreA} vs ${finalMatch.teamB} ${finalMatch.scoreB} — ${finalMatch.margin}`;

  // 3. Build 1-10 Standings
  const top4Ids = new Set([champion.id, runnerUp.id, q2Loser.id, elimLoser.id]);
  const remaining6 = leagueSorted.filter((t) => !top4Ids.has(t.id));

  const orderedTeams: {
    team: SimTeam;
    stageReached: TournamentStanding['stageReached'];
  }[] = [
    { team: champion, stageReached: 'Champion' },
    { team: runnerUp, stageReached: 'Runner-Up' },
    { team: q2Loser, stageReached: 'Qualifier 2 (3rd)' },
    { team: elimLoser, stageReached: 'Eliminator (4th)' },
    ...remaining6.map((team) => ({
      team,
      stageReached: 'League Stage' as const,
    })),
  ];

  const standings: TournamentStanding[] = orderedTeams.map((entry, idx) => ({
    rank: idx + 1,
    franchiseId: entry.team.id,
    owner: entry.team.owner,
    isAI: entry.team.isAI,
    stageReached: entry.stageReached,
    played: entry.team.played,
    won: entry.team.won,
    lost: entry.team.lost,
    nrr: calcNrr(entry.team),
    points: entry.team.points,
    formScore: entry.team.formScore,
    playing12: entry.team.playing12.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      isOverseas: p.isOverseas,
      rating: p.rating,
      boughtFor: p.boughtFor,
    })),
  }));

  // 4. Calculate Official IPL End-of-Season Awards
  const allStats = Array.from(playerStats.values());

  const mvp = [...allStats].sort((a, b) => b.mvpPoints - a.mvpPoints)[0];
  const orange = [...allStats].sort((a, b) => b.runs - a.runs)[0];
  const purple = [...allStats].sort((a, b) => b.wickets - a.wickets)[0];

  const uncappedPool = allStats.filter((s) => s.isUncapped);
  const emerging = (uncappedPool.length > 0 ? uncappedPool : allStats).sort(
    (a, b) => b.mvpPoints - a.mvpPoints
  )[0];

  const strikerPool = allStats.filter((s) => s.runs >= 120 && s.balls > 0);
  const superStriker = (strikerPool.length > 0 ? strikerPool : allStats).sort(
    (a, b) =>
      b.runs / Math.max(1, b.balls) - a.runs / Math.max(1, a.balls)
  )[0];

  const awards: TournamentAward[] = [
    {
      title: 'MVP',
      playerName: mvp.name,
      franchiseId: mvp.franchiseId,
      managerName: mvp.managerName,
      statLine: `${mvp.mvpPoints.toFixed(1)} MVP Pts`,
    },
    {
      title: 'Orange Cap',
      playerName: orange.name,
      franchiseId: orange.franchiseId,
      managerName: orange.managerName,
      statLine: `${orange.runs} Runs`,
    },
    {
      title: 'Purple Cap',
      playerName: purple.name,
      franchiseId: purple.franchiseId,
      managerName: purple.managerName,
      statLine: `${purple.wickets} Wickets`,
    },
    {
      title: 'Emerging Player',
      playerName: emerging.name,
      franchiseId: emerging.franchiseId,
      managerName: emerging.managerName,
      statLine: `${emerging.runs}R • ${emerging.wickets}W`,
    },
    {
      title: 'Super Striker',
      playerName: superStriker.name,
      franchiseId: superStriker.franchiseId,
      managerName: superStriker.managerName,
      statLine: `SR ${((superStriker.runs / Math.max(1, superStriker.balls)) * 100).toFixed(1)}`,
    },
  ];

  return {
    simulatedAt: Date.now(),
    standings,
    playoffs: [q1, elim, q2, finalMatch],
    finalScoreline,
    awards,
  };
}
