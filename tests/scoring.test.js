import test from "node:test";
import assert from "node:assert/strict";
import { getMatchStatus, getScore, getScorers, getStandings } from "../src/scoring.js";
import { EVENT, TEAMS } from "../src/data.js";

test("event roster matches the announced tournament details", () => {
  assert.equal(TEAMS.length, 20);
  assert.equal(EVENT.teamCount, 20);
  assert.equal(EVENT.womensTeamCount, 2);
  assert.deepEqual(EVENT.dates, ["Saturday, 19 December 2026", "Monday, 21 December 2026"]);
  assert.equal(EVENT.venue, "Ramanujan Intellion Park - Futsal Court");
});

test("Octa Warriors has six starters and two alternates with the supplied jersey details", () => {
  const octaWarriors = TEAMS.find((team) => team.code === "OCT");
  assert.ok(octaWarriors);
  assert.equal(octaWarriors.logo, "./assets/img/teams/octa-warriors.png");
  assert.equal(octaWarriors.captain, "Abishek");
  assert.equal(octaWarriors.starters.length, 6);
  assert.equal(octaWarriors.alternates.length, 2);
  assert.deepEqual(octaWarriors.starters.map(({ name, jerseyName, number, position }) => [name, jerseyName, number, position]), [
    ["Abishek", "AB", 17, "GK/DF"],
    ["Bharath", "BHAWIK", 18, "MF/AT"],
    ["Pavithran", "PAVI", 12, "GK/DF"],
    ["SivaRanjith", "SIVA", 30, "DF/MF"],
    ["Pon Madhavan", "MADDY", 7, "MF/AT"],
    ["Gangadharan", "SATHISH", 25, "MF/AT"],
  ]);
  assert.deepEqual(octaWarriors.alternates.map(({ name, jerseyName, number }) => [name, jerseyName, number]), [
    ["Ram Kumar", "RAM", 10],
    ["Vijay", "VIJAY", 66],
  ]);
});

const teams = {
  AAA: { players: [{ no: 9, name: "Alex" }] },
  BBB: { players: [{ no: 10, name: "Sam" }] },
  CCC: { players: [{ no: 8, name: "Lee" }] },
};

test("credits own goals to the opposing side and excludes them from scorer stats", () => {
  const matches = [{
    id: "A-01", group: "A", home: "AAA", away: "BBB",
    events: [
      { type: "goal", side: "home", no: 9, kind: "open" },
      { type: "goal", side: "away", no: 10, kind: "og" },
    ],
  }];
  assert.deepEqual(getScore(matches[0]), { home: 2, away: 0 });
  assert.deepEqual(getScorers(matches, teams), [{ teamCode: "AAA", no: 9, name: "Alex", goals: 1 }]);
});

test("only full-time matches count in group standings", () => {
  const matches = [
    { group: "A", home: "AAA", away: "BBB", events: [{ type: "goal", side: "home", no: 9, kind: "open" }, { type: "period", period: "FT" }] },
    { group: "A", home: "AAA", away: "CCC", events: [{ type: "goal", side: "away", no: 8, kind: "open" }, { type: "period", period: "1H" }] },
  ];
  const table = getStandings("A", ["AAA", "BBB", "CCC"], matches);
  assert.equal(table.find((row) => row.code === "AAA").points, 3);
  assert.equal(table.find((row) => row.code === "AAA").played, 1);
  assert.equal(table.find((row) => row.code === "BBB").points, 0);
  assert.equal(getMatchStatus(matches[1].events), "live");
});
