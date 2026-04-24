const http = require("http");
const path = require("path");
const fs = require("fs");
const { randomUUID } = require("crypto");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = path.join(__dirname, "public");

const MAX_BODY_SIZE = 1024 * 1024;
const SESSION_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const SESSION_CODE_LENGTH = 6;
const VALID_SPANISH_LEVELS = new Set(["A1", "A2", "B1", "B2", "C1", "C2"]);
const sessions = new Map();

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon"
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function sendText(res, statusCode, text) {
  res.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function normalizeSessionCode(rawValue) {
  if (typeof rawValue !== "string") {
    return "";
  }
  return rawValue.trim().toUpperCase().replace(/\s+/g, "");
}

function normalizeName(rawValue) {
  if (typeof rawValue !== "string") {
    return "";
  }
  return rawValue.trim().replace(/\s+/g, " ");
}

function normalizeSpanishLevel(rawValue) {
  if (typeof rawValue !== "string") {
    return "";
  }
  return rawValue.trim().toUpperCase();
}

function normalizeParticipantId(rawValue) {
  if (typeof rawValue !== "string") {
    return "";
  }
  return rawValue.trim();
}

function getActiveTurnParticipant(session) {
  if (!Array.isArray(session.participants) || session.participants.length === 0) {
    return null;
  }

  if (!Number.isInteger(session.turnIndex) || session.turnIndex < 0) {
    session.turnIndex = 0;
  }

  session.turnIndex = session.turnIndex % session.participants.length;
  return session.participants[session.turnIndex];
}

function advanceTurn(session) {
  if (!Array.isArray(session.participants) || session.participants.length === 0) {
    session.turnIndex = 0;
    return null;
  }

  if (!Number.isInteger(session.turnIndex) || session.turnIndex < 0) {
    session.turnIndex = 0;
  }

  session.turnIndex = (session.turnIndex + 1) % session.participants.length;
  return session.participants[session.turnIndex];
}

function generateSessionCode() {
  let code = "";
  for (let index = 0; index < SESSION_CODE_LENGTH; index += 1) {
    const charIndex = Math.floor(Math.random() * SESSION_CODE_CHARS.length);
    code += SESSION_CODE_CHARS[charIndex];
  }
  return code;
}

function createSession() {
  for (let attempts = 0; attempts < 100; attempts += 1) {
    const code = generateSessionCode();
    if (sessions.has(code)) {
      continue;
    }
    const session = {
      code,
      createdAt: new Date().toISOString(),
      turnIndex: 0,
      cardDrawCount: 0,
      participants: []
    };
    sessions.set(code, session);
    return session;
  }
  throw new Error("Unable to create a unique session code.");
}

function addParticipantToSession(session, payload) {
  const name = normalizeName(payload.name);
  if (name.length < 2 || name.length > 30) {
    throw new Error("Name must be 2 to 30 characters.");
  }

  const spanishLevel = normalizeSpanishLevel(payload.spanishLevel);
  if (!VALID_SPANISH_LEVELS.has(spanishLevel)) {
    throw new Error("Spanish level must be one of A1, A2, B1, B2, C1, C2.");
  }

  const participant = {
    id: randomUUID(),
    name,
    spanishLevel,
    score: 0,
    joinedAt: new Date().toISOString()
  };
  session.participants.push(participant);
  return participant;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_SIZE) {
        reject(new Error("Payload too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf-8"));
        resolve(parsed);
      } catch (error) {
        reject(new Error("Invalid JSON body."));
      }
    });

    req.on("error", () => reject(new Error("Request stream failed.")));
  });
}

function getStaticFilePath(pathname) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const safePath = path.normalize(requestedPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const filePath = path.resolve(PUBLIC_DIR, `.${safePath}`);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    return null;
  }
  return filePath;
}

function serveStaticFile(pathname, res) {
  const filePath = getStaticFilePath(pathname);
  if (!filePath) {
    sendText(res, 403, "Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      if (error.code === "ENOENT") {
        sendText(res, 404, "Not found");
        return;
      }
      sendText(res, 500, "Failed to load static file");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    const contentType = contentTypes[extension] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  });
}

async function handleApiRequest(req, pathname, res) {
  if (req.method === "GET" && pathname === "/api/health") {
    sendJson(res, 200, { ok: true, uptimeSeconds: Math.floor(process.uptime()) });
    return;
  }

  if (req.method === "POST" && pathname === "/api/sessions") {
    const session = createSession();
    sendJson(res, 201, {
      sessionCode: session.code,
      createdAt: session.createdAt
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/sessions/join") {
    let payload;
    try {
      payload = await readJsonBody(req);
    } catch (error) {
      sendJson(res, 400, { error: error.message });
      return;
    }

    const sessionCode = normalizeSessionCode(payload.sessionCode);
    if (!/^[A-Z0-9]{6}$/.test(sessionCode)) {
      sendJson(res, 400, { error: "Session code must be 6 letters/numbers." });
      return;
    }

    const session = sessions.get(sessionCode);
    if (!session) {
      sendJson(res, 404, { error: "Session not found." });
      return;
    }

    const hasParticipantPayload = payload.name !== undefined || payload.spanishLevel !== undefined;
    if (hasParticipantPayload) {
      let participant;
      try {
        participant = addParticipantToSession(session, payload);
      } catch (error) {
        sendJson(res, 400, { error: error.message });
        return;
      }

      sendJson(res, 201, {
        sessionCode: session.code,
        participantId: participant.id,
        name: participant.name,
        spanishLevel: participant.spanishLevel,
        score: participant.score,
        participantsCount: session.participants.length
      });
      return;
    }

    sendJson(res, 200, {
      sessionCode: session.code,
      participantsCount: session.participants.length
    });
    return;
  }

  if (req.method === "POST" && /^\/api\/sessions\/[^/]+\/participants$/.test(pathname)) {
    let payload;
    try {
      payload = await readJsonBody(req);
    } catch (error) {
      sendJson(res, 400, { error: error.message });
      return;
    }

    const rawCode = pathname.split("/")[3] || "";
    const sessionCode = normalizeSessionCode(decodeURIComponent(rawCode));
    if (!/^[A-Z0-9]{6}$/.test(sessionCode)) {
      sendJson(res, 400, { error: "Session code must be 6 letters/numbers." });
      return;
    }

    const session = sessions.get(sessionCode);
    if (!session) {
      sendJson(res, 404, { error: "Session not found." });
      return;
    }

    let participant;
    try {
      participant = addParticipantToSession(session, payload);
    } catch (error) {
      sendJson(res, 400, { error: error.message });
      return;
    }

    sendJson(res, 201, {
      sessionCode: session.code,
      participantId: participant.id,
      name: participant.name,
      spanishLevel: participant.spanishLevel,
      score: participant.score,
      participantsCount: session.participants.length
    });
    return;
  }

  if (req.method === "POST" && /^\/api\/sessions\/[^/]+\/draw-card$/.test(pathname)) {
    let payload;
    try {
      payload = await readJsonBody(req);
    } catch (error) {
      sendJson(res, 400, { error: error.message });
      return;
    }

    const rawCode = pathname.split("/")[3] || "";
    const sessionCode = normalizeSessionCode(decodeURIComponent(rawCode));
    if (!/^[A-Z0-9]{6}$/.test(sessionCode)) {
      sendJson(res, 400, { error: "Session code must be 6 letters/numbers." });
      return;
    }

    const session = sessions.get(sessionCode);
    if (!session) {
      sendJson(res, 404, { error: "Session not found." });
      return;
    }

    if (!Array.isArray(session.participants) || session.participants.length === 0) {
      sendJson(res, 400, { error: "No players in this session yet." });
      return;
    }

    const participantId = normalizeParticipantId(payload.participantId);
    if (!participantId) {
      sendJson(res, 400, { error: "participantId is required." });
      return;
    }

    const participant = session.participants.find((item) => item.id === participantId);
    if (!participant) {
      sendJson(res, 404, { error: "Player not found in this session." });
      return;
    }

    const activeParticipant = getActiveTurnParticipant(session);
    if (!activeParticipant) {
      sendJson(res, 400, { error: "No active player found." });
      return;
    }

    if (activeParticipant.id !== participant.id) {
      sendJson(res, 403, {
        error: `It is ${activeParticipant.name}'s turn.`,
        activeParticipantId: activeParticipant.id,
        activeParticipantName: activeParticipant.name
      });
      return;
    }

    session.cardDrawCount = Number.isInteger(session.cardDrawCount) ? session.cardDrawCount + 1 : 1;
    const nextParticipant = advanceTurn(session);

    sendJson(res, 200, {
      message: "Card dragged",
      draggedByParticipantId: activeParticipant.id,
      draggedByParticipantName: activeParticipant.name,
      drawCount: session.cardDrawCount,
      activeParticipantId: nextParticipant ? nextParticipant.id : null,
      activeParticipantName: nextParticipant ? nextParticipant.name : null
    });
    return;
  }

  if (req.method === "GET" && pathname.startsWith("/api/sessions/")) {
    const codeFromPath = decodeURIComponent(pathname.split("/").pop() || "");
    const sessionCode = normalizeSessionCode(codeFromPath);
    const session = sessions.get(sessionCode);

    if (!session) {
      sendJson(res, 404, { error: "Session not found." });
      return;
    }

    const activeParticipant = getActiveTurnParticipant(session);

    sendJson(res, 200, {
      sessionCode: session.code,
      createdAt: session.createdAt,
      cardDrawCount: Number.isInteger(session.cardDrawCount) ? session.cardDrawCount : 0,
      activeParticipantId: activeParticipant ? activeParticipant.id : null,
      activeParticipantName: activeParticipant ? activeParticipant.name : null,
      participantsCount: session.participants.length,
      participants: session.participants.map((participant) => ({
        id: participant.id,
        name: participant.name || "Anonymous",
        spanishLevel: participant.spanishLevel || "",
        score: Number.isFinite(participant.score) ? participant.score : 0,
        joinedAt: participant.joinedAt
      }))
    });
    return;
  }

  sendJson(res, 404, { error: "API route not found." });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    const pathname = url.pathname;

    if (pathname.startsWith("/api/")) {
      await handleApiRequest(req, pathname, res);
      return;
    }

    serveStaticFile(pathname, res);
  } catch (error) {
    sendJson(res, 500, { error: "Unexpected server error." });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
});
