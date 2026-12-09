import { EVENT, TEAMS } from "./data.js";

const teamsGrid = document.querySelector("#teams-grid");
const fullTeamsGrid = document.querySelector("#teams-grid-full");
const teamSheetDialog = document.querySelector("#team-sheet-dialog");
const teamSheetContent = document.querySelector("#team-sheet-content");
const SLOT_LABELS = {
  attacker: "ATTACK",
  "midfield-left": "MIDFIELD",
  "midfield-right": "MIDFIELD",
  "defender-left": "DEFENCE",
  "defender-right": "DEFENCE",
  goalkeeper: "GOALKEEPER",
};
const SLOT_POSITIONS = {
  attacker: "AT",
  "midfield-left": "MF",
  "midfield-right": "MF",
  "defender-left": "DF",
  "defender-right": "DF",
  goalkeeper: "GK",
};
let activeLineup = null;
let selectedAlternateIndex = null;
let pointerDrag = null;
let suppressDraggedClick = false;
let pendingPositionAction = null;

function renderTeamLogo(team, variant) {
  const className = `team-logo team-logo-${variant}`;
  return team.logo
    ? `<img class="${className}" src="${team.logo}" alt="${team.name} logo">`
    : `<span class="${className} team-logo-placeholder" aria-hidden="true">${team.code}</span>`;
}

function renderTeams() {
  const cards = TEAMS.map((team, index) => `
    <button class="team-card" type="button" data-team="${team.code}" aria-haspopup="dialog" aria-label="View ${team.name} team sheet">
      <span class="team-card-number">${String(index + 1).padStart(2, "0")}</span>
      ${renderTeamLogo(team, "card")}
      <span class="team-card-name">${team.name}</span>
      <span class="team-card-arrow" aria-hidden="true">↗</span>
    </button>
  `).join("");
  teamsGrid.innerHTML = cards;
  fullTeamsGrid.innerHTML = cards;
}

function renderPlayerSlots(starters) {
  return starters.length
    ? starters.map((player) => `
        <button class="field-player-slot ${player.fieldSlot}" type="button" data-field-slot="${player.fieldSlot}" aria-label="${player.name}, ${SLOT_LABELS[player.fieldSlot] ?? "player"}. Drag to swap positions, or activate to replace with a selected alternate.">
          <span class="player-role">${SLOT_LABELS[player.fieldSlot] ?? "PLAYER"}</span>
          <strong class="player-name">${player.jerseyName ?? player.name}</strong>
          <span class="player-member-name">${player.name}</span>
          <span class="player-meta">${player.number ? `#${player.number}` : "NO. TBD"} · ${player.position}</span>
          ${player.captain ? '<span class="captain-label">C</span>' : ""}
        </button>
      `).join("")
    : '<div class="field-empty"><strong>Team sheet coming soon</strong><span>Player details will appear here when the roster is ready.</span></div>';
}

function renderAlternateCards(alternates) {
  return alternates.length
    ? alternates.map((player, index) => `
        <button class="alternate-card" type="button" data-alternate-index="${index}" aria-pressed="false" aria-label="Select ${player.name} as an alternate">
          <span class="alternate-number">${player.number ? `#${player.number}` : "NO. TBD"}</span>
          <span class="alternate-identity">
            <strong>${player.jerseyName ?? player.name}</strong>
            <small>${player.name}</small>
          </span>
          <span>${player.position}</span>
        </button>
      `).join("")
    : '<div class="alternate-pending">Alternates to be announced</div>';
}

function renderLineup() {
  const fieldPlayers = teamSheetContent.querySelector(".field-players");
  const alternateList = teamSheetContent.querySelector(".alternate-list");
  if (!activeLineup || !fieldPlayers || !alternateList) return;

  fieldPlayers.innerHTML = renderPlayerSlots(activeLineup.starters);
  alternateList.innerHTML = renderAlternateCards(activeLineup.alternates);
}

function selectAlternate(index, message) {
  selectedAlternateIndex = index;
  teamSheetContent.classList.toggle("awaiting-substitution", index !== null);
  teamSheetContent.querySelectorAll("[data-alternate-index]").forEach((card) => {
    const selected = Number(card.dataset.alternateIndex) === index;
    card.classList.toggle("is-selected", selected);
    card.setAttribute("aria-pressed", String(selected));
  });
  const actionNote = teamSheetContent.querySelector(".sheet-action-note");
  if (actionNote && message) actionNote.textContent = message;
}

function playerIsOutOfPosition(player, fieldSlot) {
  const requiredPosition = SLOT_POSITIONS[fieldSlot];
  if (!requiredPosition) return false;
  const positions = String(player.position ?? "").split("/").map((position) => position.trim().toUpperCase());
  return !positions.includes(requiredPosition);
}

function requestPositionConfirmation(moves, action) {
  const outOfPosition = moves.filter(({ player, fieldSlot }) => playerIsOutOfPosition(player, fieldSlot));
  if (!outOfPosition.length) {
    action();
    return;
  }

  const dialog = teamSheetContent.querySelector(".position-confirmation");
  const message = outOfPosition.map(({ player, fieldSlot }) => {
    const position = player.position ?? "position not listed";
    const destination = SLOT_LABELS[fieldSlot]?.toLowerCase() ?? "this position";
    return `${player.name} (${position}) would move to ${destination}`;
  }).join("; ");
  dialog.querySelector(".position-confirmation-message").textContent = `${message}. Are you sure?`;
  pendingPositionAction = action;
  dialog.showModal();
}

function substitutePlayer(alternateIndex, fieldSlot) {
  if (!activeLineup) return;
  const starterIndex = activeLineup.starters.findIndex((player) => player.fieldSlot === fieldSlot);
  const incoming = activeLineup.alternates[alternateIndex];
  if (starterIndex === -1 || !incoming) return;

  const outgoing = activeLineup.starters[starterIndex];
  requestPositionConfirmation([{ player: incoming, fieldSlot }], () => {
    const outgoingAlternate = { ...outgoing };
    delete outgoingAlternate.fieldSlot;
    activeLineup.starters[starterIndex] = { ...incoming, fieldSlot };
    activeLineup.alternates[alternateIndex] = outgoingAlternate;
    selectAlternate(null, `${incoming.name} replaced ${outgoing.name}.`);
    renderLineup();
    teamSheetContent.querySelector(`[data-alternate-index="${alternateIndex}"]`)?.focus();
  });
}

function swapFieldPlayers(sourceSlot, destinationSlot) {
  if (!activeLineup || sourceSlot === destinationSlot) return;
  const sourceIndex = activeLineup.starters.findIndex((player) => player.fieldSlot === sourceSlot);
  const destinationIndex = activeLineup.starters.findIndex((player) => player.fieldSlot === destinationSlot);
  if (sourceIndex === -1 || destinationIndex === -1) return;

  const sourcePlayer = activeLineup.starters[sourceIndex];
  const destinationPlayer = activeLineup.starters[destinationIndex];
  requestPositionConfirmation([
    { player: sourcePlayer, fieldSlot: destinationSlot },
    { player: destinationPlayer, fieldSlot: sourceSlot },
  ], () => {
    activeLineup.starters[sourceIndex] = { ...destinationPlayer, fieldSlot: sourceSlot };
    activeLineup.starters[destinationIndex] = { ...sourcePlayer, fieldSlot: destinationSlot };
    selectAlternate(null, `${sourcePlayer.name} and ${destinationPlayer.name} swapped positions.`);
    renderLineup();
    teamSheetContent.querySelector(`[data-field-slot="${destinationSlot}"]`)?.focus();
  });
}

function renderTeamSheet(teamCode) {
  const team = TEAMS.find((entry) => entry.code === teamCode);
  if (!team) return;

  activeLineup = {
    starters: (team.starters ?? []).map((player) => ({ ...player })),
    alternates: (team.alternates ?? []).map((player) => ({ ...player })),
  };
  const { starters, alternates } = activeLineup;
  selectedAlternateIndex = null;
  pendingPositionAction = null;

  teamSheetContent.innerHTML = `
    <div class="team-sheet">
      <header class="sheet-header">
        <div class="sheet-title">
          <div class="sheet-brand-row">
            ${renderTeamLogo(team, "sheet")}
            <div class="sheet-title-copy">
              <span class="sheet-kicker">TEAM SHEET · ${team.name.toUpperCase()}</span>
              <h2>${team.name}</h2>
            </div>
          </div>
          <span class="sheet-captain">${team.captain ? `CAPTAIN · ${team.captain}` : "SQUAD DETAILS TO BE CONFIRMED"}</span>
        </div>
        <div class="sheet-meta">
          <span>${starters.length ? `${starters.length} ON COURT` : "ROSTER PENDING"}</span>
          <span>${alternates.length ? `${alternates.length} ALTERNATES` : " "}</span>
          <span class="sheet-action-note" aria-live="polite">Drag players to swap; tap an alternate to substitute.</span>
        </div>
        <button class="sheet-close" type="button" aria-label="Close team sheet">CLOSE <span aria-hidden="true">×</span></button>
      </header>
      <section class="sheet-pitch" aria-label="${team.name} half-court team sheet">
        <div class="pitch-lines" aria-hidden="true"><span class="pitch-box"></span><span class="pitch-arc"></span><span class="pitch-half-line"></span></div>
        <div class="field-players">${renderPlayerSlots(activeLineup.starters)}</div>
        <section class="bench-panel">
          <div class="bench-heading"><span>ALTERNATES</span><span>${String(alternates.length).padStart(2, "0")}</span></div>
          <div class="alternate-list">${renderAlternateCards(activeLineup.alternates)}</div>
        </section>
      </section>
      <dialog class="position-confirmation" aria-labelledby="position-confirmation-title" aria-describedby="position-confirmation-message">
        <span class="confirmation-kicker">POSITION CHANGE</span>
        <h3 id="position-confirmation-title">Are you sure?</h3>
        <p class="position-confirmation-message" id="position-confirmation-message"></p>
        <div class="position-confirmation-actions">
          <button type="button" data-position-decision="cancel">Keep current positions</button>
          <button type="button" data-position-decision="confirm">Confirm change</button>
        </div>
      </dialog>
    </div>`;
  teamSheetContent.querySelector(".position-confirmation").addEventListener("cancel", () => {
    pendingPositionAction = null;
    selectAlternate(null, "Position change canceled.");
  });
  document.body.classList.add("team-sheet-open");
  teamSheetDialog.showModal();
}

teamSheetContent.addEventListener("click", (event) => {
  if (suppressDraggedClick) {
    event.preventDefault();
    suppressDraggedClick = false;
    return;
  }

  const positionDecision = event.target.closest("[data-position-decision]");
  if (positionDecision) {
    const accepted = positionDecision.dataset.positionDecision === "confirm";
    const action = pendingPositionAction;
    pendingPositionAction = null;
    teamSheetContent.querySelector(".position-confirmation").close();
    if (accepted) {
      action?.();
    } else {
      selectAlternate(null, "Position change canceled.");
    }
    return;
  }

  const alternate = event.target.closest("[data-alternate-index]");
  if (alternate) {
    const index = Number(alternate.dataset.alternateIndex);
    if (selectedAlternateIndex === index) {
      selectAlternate(null, "Substitution canceled.");
    } else {
      selectAlternate(index, `${activeLineup.alternates[index].name} selected. Choose a player to replace.`);
    }
    return;
  }

  const fieldPlayer = event.target.closest("[data-field-slot]");
  if (fieldPlayer && selectedAlternateIndex !== null) {
    substitutePlayer(selectedAlternateIndex, fieldPlayer.dataset.fieldSlot);
  }
});

teamSheetContent.addEventListener("pointerdown", (event) => {
  const alternate = event.target.closest("[data-alternate-index]");
  const fieldPlayer = event.target.closest("[data-field-slot]");
  if ((!alternate && !fieldPlayer) || event.button !== 0) return;
  pointerDrag = {
    kind: alternate ? "alternate" : "field-player",
    index: alternate ? Number(alternate.dataset.alternateIndex) : null,
    fieldSlot: fieldPlayer?.dataset.fieldSlot ?? null,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    dragging: false,
  };
});

teamSheetContent.addEventListener("pointermove", (event) => {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
  const distance = Math.hypot(event.clientX - pointerDrag.startX, event.clientY - pointerDrag.startY);
  if (!pointerDrag.dragging && distance < 8) return;

  if (!pointerDrag.dragging) {
    pointerDrag.dragging = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (pointerDrag.kind === "alternate") {
      selectAlternate(pointerDrag.index, "Drop the alternate onto a player to substitute.");
    } else {
      selectAlternate(null, "Drop a player onto another player to swap positions.");
    }
  }
  event.preventDefault();
  teamSheetContent.querySelectorAll(".is-drop-target").forEach((target) => target.classList.remove("is-drop-target"));
  const fieldPlayer = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-field-slot]");
  fieldPlayer?.classList.add("is-drop-target");
});

teamSheetContent.addEventListener("pointerup", (event) => {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
  const drag = pointerDrag;
  pointerDrag = null;
  if (!drag.dragging) return;

  event.preventDefault();
  suppressDraggedClick = true;
  window.setTimeout(() => { suppressDraggedClick = false; }, 0);
  const fieldPlayer = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-field-slot]");
  if (fieldPlayer) {
    if (drag.kind === "alternate") {
      substitutePlayer(drag.index, fieldPlayer.dataset.fieldSlot);
    } else {
      swapFieldPlayers(drag.fieldSlot, fieldPlayer.dataset.fieldSlot);
    }
  } else {
    selectAlternate(null, "Move canceled. Drop onto a player to continue.");
  }
});

teamSheetContent.addEventListener("pointercancel", () => {
  pointerDrag = null;
  teamSheetContent.querySelectorAll(".is-drop-target").forEach((target) => target.classList.remove("is-drop-target"));
  selectAlternate(null, "Drag canceled.");
});

document.querySelectorAll(".nav-tab").forEach((button) => {
  button.addEventListener("click", () => {
    const activeView = button.dataset.view;
    document.querySelectorAll(".nav-tab").forEach((tab) => tab.classList.toggle("active", tab === button));
    document.querySelectorAll(".content-view").forEach((panel) => panel.classList.toggle("active", panel.id === `view-${activeView}`));
  });
});

document.querySelectorAll(".teams-grid").forEach((grid) => {
  grid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-team]");
    if (card) renderTeamSheet(card.dataset.team);
  });
});

teamSheetDialog.addEventListener("click", (event) => {
  if (event.target === teamSheetDialog || event.target.closest(".sheet-close")) {
    teamSheetDialog.close();
  }
});
teamSheetDialog.addEventListener("close", () => document.body.classList.remove("team-sheet-open"));

document.querySelector("#stat-teams").textContent = String(EVENT.teamCount);
document.querySelector("#stat-womens").textContent = String(EVENT.womensTeamCount);
document.title = `${EVENT.name} 2026`;
renderTeams();
