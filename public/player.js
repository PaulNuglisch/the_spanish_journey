const playerForm = document.querySelector("#player-form");
const nameInput = document.querySelector("#player-name");
const levelSelect = document.querySelector("#spanish-level");
const submitButton = document.querySelector("#player-submit-btn");
const resultBox = document.querySelector("#player-result");
const sessionCodeLabel = document.querySelector("#session-code-label");

const validLevels = new Set(["A1", "A2", "B1", "B2", "C1", "C2"]);

function normalizeCode(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

function normalizeName(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/\s+/g, " ");
}

function setResultState(message, state) {
  resultBox.textContent = message;
  resultBox.classList.remove("muted", "success", "error");
  resultBox.classList.add(state);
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

async function verifySession() {
  if (!/^[A-Z0-9]{6}$/.test(sessionCode)) {
    setResultState("Invalid session code. Go back and try again.", "error");
    submitButton.disabled = true;
    return;
  }

  setResultState("Checking session...", "muted");
  try {
    const session = await fetchJson(`/api/sessions/${encodeURIComponent(sessionCode)}`);
    setResultState(
      `Session ${session.sessionCode} found. Enter your name and level to join.`,
      "muted"
    );
  } catch (error) {
    setResultState(error.message, "error");
    submitButton.disabled = true;
  }
}

playerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = normalizeName(nameInput.value);
  const spanishLevel = levelSelect.value;

  if (name.length < 2 || name.length > 30) {
    setResultState("Name must be 2 to 30 characters.", "error");
    return;
  }

  if (!validLevels.has(spanishLevel)) {
    setResultState("Select a valid Spanish level.", "error");
    return;
  }

  submitButton.disabled = true;
  setResultState("Joining session...", "muted");

  try {
    const data = await fetchJson("/api/sessions/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionCode, name, spanishLevel })
    });

    const joinedName = data.name || name;
    const joinedLevel = data.spanishLevel || spanishLevel;

    setResultState(
      `Welcome ${joinedName}. You joined ${data.sessionCode} as ${joinedLevel}.`,
      "success"
    );
    nameInput.disabled = true;
    levelSelect.disabled = true;
    setTimeout(() => {
      const participantId = data.participantId || "";
      const nextUrl = `/session.html?sessionCode=${encodeURIComponent(sessionCode)}&participantId=${encodeURIComponent(participantId)}`;
      window.location.href = nextUrl;
    }, 550);
  } catch (error) {
    setResultState(error.message, "error");
    submitButton.disabled = false;
  }
});

verifySession();
