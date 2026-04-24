const sessionCodeLabel = document.querySelector("#session-code-label");
const subtitle = document.querySelector("#session-subtitle");
const playersList = document.querySelector("#players-list");
const sessionResult = document.querySelector("#session-result");
const refreshButton = document.querySelector("#refresh-session-btn");

let pollIntervalId = null;

function normalizeCode(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

function setResultState(message, state) {
  sessionResult.textContent = message;
  sessionResult.classList.remove("muted", "success", "error");
  sessionResult.classList.add(state);
}

function renderPlayers(participants, participantsCount) {
  playersList.innerHTML = "";

  if (!Array.isArray(participants) || participants.length === 0) {
    if (Number.isInteger(participantsCount) && participantsCount > 0) {
      for (let index = 0; index < participantsCount; index += 1) {
        const item = document.createElement("li");
        item.className = "player-item player-empty";
        item.textContent = `Player ${index + 1}`;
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
    item.textContent = `${player.name} (${player.spanishLevel || "N/A"})`;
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
sessionCodeLabel.textContent = sessionCode || "invalid";

async function loadSession() {
  if (!/^[A-Z0-9]{6}$/.test(sessionCode)) {
    setResultState("Invalid session code. Go back and try again.", "error");
    subtitle.textContent = "Invalid session.";
    refreshButton.disabled = true;
    return;
  }

  refreshButton.disabled = true;
  try {
    const data = await fetchJson(`/api/sessions/${encodeURIComponent(sessionCode)}`);
    subtitle.textContent = `${data.participantsCount} player(s) currently in this session.`;
    renderPlayers(data.participants, data.participantsCount);
    setResultState("Session updated.", "success");
  } catch (error) {
    setResultState(error.message, "error");
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener("click", () => {
  loadSession();
});

loadSession();
pollIntervalId = setInterval(loadSession, 3000);

window.addEventListener("beforeunload", () => {
  if (pollIntervalId !== null) {
    clearInterval(pollIntervalId);
  }
});
