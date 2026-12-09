export function getPeriod(events) {
  return [...events].reverse().find((event) => event.type === "period")?.period ?? "SCHEDULED";
}

export function getMatchStatus(events) {
  const period = getPeriod(events);
  if (period === "FT") return "completed";
  if (period === "1H" || period === "HT" || period === "2H") return "live";
  return "upcoming";
}

export function getScore(match) {
  const score = { home: 0, away: 0 };
  for (const event of match.events) {
    if (event.type !== "goal") continue;
    const creditedSide = event.kind === "og" ? (event.side === "home" ? "away" : "home") : event.side;
    score[creditedSide] += 1;
  }
  return score;
}

export function getStandings(groupCode, groupTeams, matches) {
  const rows = new Map(groupTeams.map((code) => [code, {
    code, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0,
  }]));

  for (const match of matches) {
    if (match.group !== groupCode || getMatchStatus(match.events) !== "completed") continue;
    const score = getScore(match);
    const home = rows.get(match.home);
    const away = rows.get(match.away);
    if (!home || !away) continue;
    home.played += 1;
    away.played += 1;
    home.goalsFor += score.home;
    home.goalsAgainst += score.away;
    away.goalsFor += score.away;
    away.goalsAgainst += score.home;
    if (score.home === score.away) {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    } else {
      const winner = score.home > score.away ? home : away;
      const loser = winner === home ? away : home;
      winner.won += 1;
      winner.points += 3;
      loser.lost += 1;
    }
  }

  return [...rows.values()]
    .map((row) => ({ ...row, goalDifference: row.goalsFor - row.goalsAgainst }))
    .sort((a, b) => b.points - a.points
      || b.goalDifference - a.goalDifference
      || b.goalsFor - a.goalsFor
      || a.code.localeCompare(b.code));
}

export function getScorers(matches, teams) {
  const totals = new Map();
  for (const match of matches) {
    for (const event of match.events) {
      if (event.type !== "goal" || event.kind === "og") continue;
      const teamCode = event.side === "home" ? match.home : match.away;
      const player = teams[teamCode].players.find((person) => person.no === event.no);
      if (!player) continue;
      const key = `${teamCode}:${player.no}`;
      const entry = totals.get(key) ?? { teamCode, no: player.no, name: player.name, goals: 0 };
      entry.goals += 1;
      totals.set(key, entry);
    }
  }
  return [...totals.values()].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
}

export function elapsedSeconds(events, now = Date.now()) {
  const latest = [...events].reverse().find((event) => event.type === "period");
  if (!latest || !["1H", "2H"].includes(latest.period)) return 0;
  return Math.max(0, Math.floor((now - latest.at) / 1000));
}
