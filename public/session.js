const sessionCodeLabel = document.querySelector("#session-code-label");
const subtitle = document.querySelector("#session-subtitle");
const playersList = document.querySelector("#players-list");
const sessionResult = document.querySelector("#session-result");
const refreshButton = document.querySelector("#refresh-session-btn");
const drawCardButton = document.querySelector("#draw-card-btn");
const turnIndicator = document.querySelector("#turn-indicator");

let pollIntervalId = null;

function normalizeCode(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

function normalizeParticipantId(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim();
}

function setResultState(message, state) {
  sessionResult.textContent = message;
  sessionResult.classList.remove("muted", "success", "error");
  sessionResult.classList.add(state);
}

function renderPlayers(participants, participantsCount, activeParticipantId, currentParticipantId) {
  playersList.innerHTML = "";

  if (!Array.isArray(participants) || participants.length === 0) {
    if (Number.isInteger(participantsCount) && participantsCount > 0) {
      for (let index = 0; index < participantsCount; index += 1) {
        const item = document.createElement("li");
        item.className = "player-item player-empty";
        item.textContent = `Player ${index + 1} - Score: 0`;
        playersList.append(item);
      }
      return;
    }

    const emptyItem = document.createElement("li");
    emptyItem.className = "player-item player-empty";
    emptyItem.textContent = "No players yet.";
    playersList.append(emptyItem);
    return;
  }

  participants.forEach((player) => {
    const item = document.createElement("li");
    item.className = "player-item";
    const score = Number.isFinite(player.score) ? player.score : 0;
    const labels = [];
    const isActiveTurn = player.id === activeParticipantId;
    const isCurrentPlayer = player.id === currentParticipantId;

    if (isActiveTurn) {
      item.classList.add("player-active");
      labels.push("Turn");
    }
    if (isCurrentPlayer) {
      item.classList.add("player-self");
      labels.push("You");
    }

    item.textContent = `${player.name} (${player.spanishLevel || "N/A"}) - Score: ${score}${labels.length > 0 ? ` - ${labels.join(" | ")}` : ""}`;
    playersList.append(item);
  });
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || "Request failed.");
  }
  return body;
}

const urlParams = new URLSearchParams(window.location.search);
const sessionCode = normalizeCode(urlParams.get("sessionCode") || "");
const participantId = normalizeParticipantId(urlParams.get("participantId") || "");
sessionCodeLabel.textContent = sessionCode || "invalid";

function updateTurnUi(activeParticipantId, activeParticipantName) {
  if (!activeParticipantId) {
    turnIndicator.textContent = "Waiting for players to start turn order.";
    drawCardButton.disabled = true;
    return;
  }

  const isMyTurn = participantId && participantId === activeParticipantId;
  const activeName = activeParticipantName || "Unknown player";
  turnIndicator.textContent = `Current turn: ${activeName}${isMyTurn ? " (You)" : ""}`;

  if (!participantId) {
    drawCardButton.disabled = true;
    return;
  }
  drawCardButton.disabled = !isMyTurn;
}

async function loadSession() {
  if (!/^[A-Z0-9]{6}$/.test(sessionCode)) {
    setResultState("Invalid session code. Go back and try again.", "error");
    subtitle.textContent = "Invalid session.";
    refreshButton.disabled = true;
    drawCardButton.disabled = true;
    turnIndicator.textContent = "Invalid session.";
    return;
  }

  refreshButton.disabled = true;
  try {
    const data = await fetchJson(`/api/sessions/${encodeURIComponent(sessionCode)}`);
    const cardDrawCount = Number.isFinite(data.cardDrawCount) ? data.cardDrawCount : 0;
    subtitle.textContent = `${data.participantsCount} player(s) currently in this session. Cards dragged: ${cardDrawCount}.`;
    updateTurnUi(data.activeParticipantId, data.activeParticipantName);
    renderPlayers(data.participants, data.participantsCount, data.activeParticipantId, participantId);
    setResultState("Session updated.", "success");
  } catch (error) {
    setResultState(error.message, "error");
    drawCardButton.disabled = true;
    turnIndicator.textContent = "Turn unavailable.";
  } finally {
    refreshButton.disabled = false;
  }
}

async function handleDrawCard() {
  if (!participantId) {
    setResultState("Join through the player page before dragging cards.", "error");
    return;
  }

  drawCardButton.disabled = true;
  setResultState("Dragging card...", "muted");

  try {
    const data = await fetchJson(`/api/sessions/${encodeURIComponent(sessionCode)}/draw-card`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId })
    });
    setResultState(data.message || "Card dragged", "success");
  } catch (error) {
    setResultState(error.message, "error");
  } finally {
    await loadSession();
  }
}

refreshButton.addEventListener("click", () => {
  loadSession();
});

drawCardButton.addEventListener("click", () => {
  handleDrawCard();
});

loadSession();
pollIntervalId = setInterval(loadSession, 3000);

window.addEventListener("beforeunload", () => {
  if (pollIntervalId !== null) {
    clearInterval(pollIntervalId);
  }
});
