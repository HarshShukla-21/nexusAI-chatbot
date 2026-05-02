// ============================================================
//  NexusAI — server.js
//  Node.js + Express Backend
//  - Stores chat history in chats.json
//  - Proxies requests to Groq API (keeps API key safe)
// ============================================================

const express = require("express");
const fs      = require("fs");
const path    = require("path");

const app  = express();
const PORT = 3000;

// ---- YOUR GROQ API KEY (safe here, not exposed to browser) ----
const GROQ_API_KEY = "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";
const GROQ_URL     = "https://api.groq.com/openai/v1/chat/completions";
const MODEL        = "llama-3.3-70b-versatile";

// ---- File where all chats will be saved ----
const CHATS_FILE = path.join(__dirname, "chats.json");

// ---- Middleware ----
app.use(express.json());
app.use(express.static(path.join(__dirname, "public"))); // serves HTML/CSS/JS

// ---- Helper: read chats from JSON file ----
function readChats() {
  if (!fs.existsSync(CHATS_FILE)) {
    fs.writeFileSync(CHATS_FILE, JSON.stringify([]));
  }
  const data = fs.readFileSync(CHATS_FILE, "utf-8");
  return JSON.parse(data);
}

// ---- Helper: write chats to JSON file ----
function writeChats(chats) {
  fs.writeFileSync(CHATS_FILE, JSON.stringify(chats, null, 2));
}

// ============================================================
//  ROUTES
// ============================================================

// POST /api/chat — Send message to Groq, save to JSON, return reply
app.post("/api/chat", async (req, res) => {
  const { messages, topic, systemPrompt } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Invalid request. messages array required." });
  }

  try {
    // Call Groq API
    const groqResponse = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt || "You are a helpful assistant." },
          ...messages
        ],
        max_tokens: 1024,
        temperature: 0.7
      })
    });

    if (!groqResponse.ok) {
      const err = await groqResponse.json();
      return res.status(500).json({ error: err?.error?.message || "Groq API error" });
    }

    const groqData  = await groqResponse.json();
    const reply     = groqData.choices[0].message.content;
    const userMsg   = messages[messages.length - 1].content;
    const timestamp = new Date().toISOString();

    // Save conversation to chats.json
    const chats = readChats();
    chats.push({
      id:        Date.now(),
      timestamp: timestamp,
      topic:     topic || "general",
      user:      userMsg,
      bot:       reply
    });
    writeChats(chats);

    // Send reply back to frontend
    res.json({ reply, timestamp });

  } catch (err) {
    console.error("Server error:", err.message);
    res.status(500).json({ error: "Internal server error: " + err.message });
  }
});

// GET /api/history — Get all saved chat history
app.get("/api/history", (req, res) => {
  const chats = readChats();
  res.json(chats);
});

// DELETE /api/history — Clear all chat history
app.delete("/api/history", (req, res) => {
  writeChats([]);
  res.json({ message: "Chat history cleared." });
});

// ---- Start server ----
app.listen(PORT, () => {
  console.log(`✅ NexusAI server running at http://localhost:${PORT}`);
  console.log(`📁 Chat history saved in: chats.json`);
});
