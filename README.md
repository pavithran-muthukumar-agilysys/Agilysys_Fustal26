# Agilysys Futsal Challenge

A dependency-free, mobile-friendly futsal tournament site built with HTML, CSS, and JavaScript modules. It currently lists the 20 teams from the event poster and the announced event dates and venue. Team groupings, women's team identities, and fixtures are not confirmed yet.

## Run locally

Open `index.html` in a modern browser, or serve this directory with any static file server. ES modules are used directly; no build step is required.

Run the scoring and tournament roster tests with:

```sh
npm test
```

## Event details and limitations

The event is scheduled for 19 and 21 December 2026 at Ramanujan Intellion Park Futsal Court. The event poster identifies 20 teams, including two women's teams, but does not indicate which two team names are the women's teams. No groups or fixtures have been set, so the site intentionally does not display sample matches or standings.

The Octa Warriors team sheet is available from the team list. It shows six on-court players and two alternates on a full-screen half-pitch, with supplied member names, jersey names, and numbers. Player statistics are reserved for a future update.

On the team sheet, drag a field player onto another to swap their positions, or drag an alternate onto a field player to substitute them; the replaced player returns to the bench. A confirmation appears if a player would move outside their listed positions. On touchscreens or with a keyboard, select an alternate and then activate the field player. Lineup changes are temporary and reset when the sheet is reopened.

Team logos are optional. Place a team's logo in `assets/img/teams/` and set its `logo` path in `src/data.js`; the logo appears on both the team list and team-sheet header. Teams without a logo display their team code instead.
