const createButton = document.querySelector("#create-session-btn");
const createResult = document.querySelector("#create-result");
const joinForm = document.querySelector("#join-form");
const joinInput = document.querySelector("#session-code");
const joinResult = document.querySelector("#join-result");

function setResultState(element, message, state) {
  element.textContent = message;
  element.classList.remove("muted", "success", "error");
  element.classList.add(state);
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMessage = body.error || "Request failed.";
    throw new Error(errorMessage);
  }

  return body;
}

function normalizeCode(value) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

createButton.addEventListener("click", async () => {
  createButton.disabled = true;
  setResultState(createResult, "Creating session...", "muted");

  try {
    const data = await fetchJson("/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    });

    setResultState(
      createResult,
      `Session created: ${data.sessionCode}. Share this code.`,
      "success"
    );
    joinInput.value = data.sessionCode;
  } catch (error) {
    setResultState(createResult, error.message, "error");
  } finally {
    createButton.disabled = false;
  }
});

joinForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const sessionCode = normalizeCode(joinInput.value);
  joinInput.value = sessionCode;

  if (sessionCode.length !== 6) {
    setResultState(joinResult, "Enter a valid 6-character session code.", "error");
    return;
  }

  const submitButton = joinForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  setResultState(joinResult, "Checking session...", "muted");

  try {
    const data = await fetchJson("/api/sessions/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionCode })
    });

    setResultState(
      joinResult,
      `Session ${data.sessionCode} found. Redirecting...`,
      "success"
    );
    window.location.href = `/player.html?sessionCode=${encodeURIComponent(sessionCode)}`;
  } catch (error) {
    setResultState(joinResult, error.message, "error");
    submitButton.disabled = false;
  }
});
