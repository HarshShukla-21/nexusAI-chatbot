// ============================================================
//  NexusAI — script.js (Frontend)
//  Now talks to our OWN backend (server.js) — not Groq directly
//  Backend is at http://localhost:3000
// ============================================================

// ---- App State ----
let currentTopic = "general";
let conversation = [];
let isLoading    = false;

// ---- DOM ----
const messagesEl      = document.getElementById("messages");
const emptyStateEl    = document.getElementById("emptyState");
const userInputEl     = document.getElementById("userInput");
const sendBtnEl       = document.getElementById("sendBtn");
const typingRowEl     = document.getElementById("typingRow");
const clearBtnEl      = document.getElementById("clearBtn");
const topbarTitle     = document.getElementById("topbarTitle");
const topbarSub       = document.getElementById("topbarSub");
const viewHistoryBtn  = document.getElementById("viewHistoryBtn");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

// ---- Topic config ----
const TOPICS = {
  general: {
    title: "General Assistant",
    system: `You are NexusAI, a professional and knowledgeable AI assistant.
Respond clearly and concisely in English. Use markdown formatting where appropriate.
Be helpful, accurate, and professional in tone.`
  },
  technical: {
    title: "Technical Assistant",
    system: `You are NexusAI, a technical AI assistant specialized in computer science and software engineering.
Help with programming, DSA, system design, debugging, and software concepts.
Always provide clean, well-commented code examples with proper markdown code blocks.`
  },
  academic: {
    title: "Academic Assistant",
    system: `You are NexusAI, an academic AI assistant for computer science students.
Help with OS, DBMS, Computer Networks, Algorithms, TOC and other CSE subjects.
Explain concepts clearly with examples. Structure answers logically.`
  },
  career: {
    title: "Career Assistant",
    system: `You are NexusAI, a career guidance assistant for computer science graduates.
Help with resume writing, interview prep, job searching, and career planning.
Give practical, actionable advice.`
  }
};

// ============================================================
//  INIT
// ============================================================
function init() {
  setupTopicNav();
  setupSendButton();
  setupSuggestions();
  setupTextarea();
  setupClearButton();
  setupHistoryButtons();
}

function setupTopicNav() {
  document.querySelectorAll(".topic-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!btn.dataset.topic) return;
      document.querySelectorAll(".topic-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentTopic = btn.dataset.topic;
      topbarTitle.textContent = TOPICS[currentTopic].title;
      conversation = [];
    });
  });
}

function setupSendButton() {
  sendBtnEl.addEventListener("click", sendMessage);
}

function setupSuggestions() {
  document.querySelectorAll(".suggestion").forEach(btn => {
    btn.addEventListener("click", () => {
      userInputEl.value = btn.dataset.msg;
      sendMessage();
    });
  });
}

function setupTextarea() {
  userInputEl.addEventListener("input", () => {
    userInputEl.style.height = "auto";
    userInputEl.style.height = Math.min(userInputEl.scrollHeight, 140) + "px";
  });
  userInputEl.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
}

function setupClearButton() {
  clearBtnEl.addEventListener("click", () => {
    conversation = [];
    messagesEl.querySelectorAll(".msg-row").forEach(el => el.remove());
    if (emptyStateEl) emptyStateEl.style.display = "";
    topbarSub.textContent = "Ready to help";
  });
}

function setupHistoryButtons() {
  // View saved chat history from backend
  viewHistoryBtn.addEventListener("click", async () => {
    try {
      const res  = await fetch("/api/history");
      const data = await res.json();

      if (data.length === 0) {
        alert("No chat history saved yet.");
        return;
      }

      // Show last 5 chats in a simple alert (good enough for viva demo)
      const last5 = data.slice(-5).reverse();
      let text = `=== Last ${last5.length} saved chats ===\n\n`;
      last5.forEach((c, i) => {
        text += `[${i + 1}] ${new Date(c.timestamp).toLocaleString()}\n`;
        text += `Topic: ${c.topic}\n`;
        text += `You: ${c.user.substring(0, 80)}...\n`;
        text += `Bot: ${c.bot.substring(0, 80)}...\n\n`;
      });
      alert(text);
    } catch (err) {
      alert("Could not fetch history. Is server running?");
    }
  });

  // Clear all history from backend
  clearHistoryBtn.addEventListener("click", async () => {
    if (!confirm("Clear all saved chat history?")) return;
    try {
      await fetch("/api/history", { method: "DELETE" });
      alert("Chat history cleared successfully.");
    } catch (err) {
      alert("Could not clear history. Is server running?");
    }
  });
}

// ============================================================
//  SEND MESSAGE
// ============================================================
async function sendMessage() {
  const text = userInputEl.value.trim();
  if (!text || isLoading) return;

  if (emptyStateEl) emptyStateEl.style.display = "none";

  appendMessage("user", text);
  conversation.push({ role: "user", content: text });

  userInputEl.value = "";
  userInputEl.style.height = "auto";

  isLoading = true;
  sendBtnEl.disabled = true;
  setTyping(true);
  topbarSub.textContent = "Thinking...";

  try {
    const reply = await callBackend(text);
    appendMessage("bot", reply);
    conversation.push({ role: "assistant", content: reply });
    topbarSub.textContent = "Ready to help";
  } catch (err) {
    console.error("Error:", err);
    appendMessage("bot", `**Error:** ${err.message}`, true);
    topbarSub.textContent = "Error occurred";
  } finally {
    isLoading = false;
    sendBtnEl.disabled = false;
    setTyping(false);
    userInputEl.focus();
  }
}

// ============================================================
//  CALL OUR OWN BACKEND — server.js handles Groq API
// ============================================================
async function callBackend(userMessage) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages:     conversation,
      topic:        currentTopic,
      systemPrompt: TOPICS[currentTopic].system
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error || `Server error: HTTP ${response.status}`);
  }

  const data = await response.json();
  return data.reply;
}

// ============================================================
//  RENDER MESSAGES
// ============================================================
function appendMessage(role, text, isError = false) {
  const row = document.createElement("div");
  row.className = `msg-row ${role}`;

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = role === "bot" ? "N" : "U";

  const body = document.createElement("div");
  body.className = "msg-body";

  const bubble = document.createElement("div");
  bubble.className = `bubble${isError ? " error" : ""}`;
  bubble.innerHTML = parseMarkdown(text);

  const time = document.createElement("span");
  time.className = "msg-time";
  time.textContent = getTime();

  body.appendChild(bubble);
  body.appendChild(time);
  row.appendChild(avatar);
  row.appendChild(body);
  messagesEl.appendChild(row);
  scrollDown();
}

function parseMarkdown(text) {
  let s = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  s = s.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) =>
    `<pre><code class="lang-${lang}">${code.trim()}</code></pre>`
  );
  s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  s = s.replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>");
  s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*(.+?)\*/g, "<em>$1</em>");
  s = s.replace(/^### (.+)$/gm, "<h4>$1</h4>");
  s = s.replace(/^## (.+)$/gm, "<h3>$1</h3>");
  s = s.replace(/^# (.+)$/gm, "<h2>$1</h2>");
  s = s.replace(/^\s*[-*] (.+)$/gm, "<li>$1</li>");
  s = s.replace(/(<li>[\s\S]*?<\/li>)/g, "<ul>$1</ul>");
  s = s.replace(/^\d+\. (.+)$/gm, "<li>$1</li>");

  const blocks = s.split(/\n{2,}/);
  s = blocks.map(block => {
    if (/^<(pre|ul|ol|h[2-4])/.test(block.trim())) return block;
    return `<p>${block.split("\n").join("<br/>")}</p>`;
  }).join("");

  return s;
}

function setTyping(show) {
  typingRowEl.classList.toggle("show", show);
  if (show) scrollDown();
}

function scrollDown() {
  setTimeout(() => { messagesEl.scrollTop = messagesEl.scrollHeight; }, 40);
}

function getTime() {
  return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

init();
