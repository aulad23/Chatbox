// Theme management
const theme = {
  current: localStorage.getItem("theme") || "light",
  toggle() {
    this.current = this.current === "light" ? "dark" : "light";
    this.apply();
    localStorage.setItem("theme", this.current);
  },
  apply() {
    document.documentElement.setAttribute("data-theme", this.current);
    const btn = document.getElementById("themeToggle");
    btn.innerHTML = this.current === "dark"
      ? '<span>☀️</span><span>Light Mode</span>'
      : '<span>🌙</span><span>Dark Mode</span>';
  },
};
theme.apply();

// Chat state
let isLoading = false;
const messagesEl = document.getElementById("messages");
const inputEl = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const welcomeEl = document.getElementById("welcome");

// Auto-resize textarea
inputEl.addEventListener("input", () => {
  inputEl.style.height = "auto";
  inputEl.style.height = Math.min(inputEl.scrollHeight, 160) + "px";
});

// Enter to send (Shift+Enter for newline)
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

sendBtn.addEventListener("click", sendMessage);
document.getElementById("themeToggle").addEventListener("click", () => theme.toggle());
document.getElementById("newChatBtn").addEventListener("click", newChat);

// Suggestion chips
document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    inputEl.value = chip.textContent.trim();
    sendMessage();
  });
});

function showWelcome(show) {
  if (show) {
    welcomeEl.style.display = "flex";
    messagesEl.style.display = "none";
  } else {
    welcomeEl.style.display = "none";
    messagesEl.style.display = "flex";
  }
}

async function newChat() {
  await fetch("/clear", { method: "POST" });
  messagesEl.innerHTML = "";
  showWelcome(true);
  updateHistoryList();
}

function addMessage(role, content) {
  const div = document.createElement("div");
  div.className = `message ${role}`;

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "U" : "AI";

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  if (role === "assistant") {
    bubble.innerHTML = renderMarkdown(content);
    addCopyButtons(bubble);
    highlightCode(bubble);
  } else {
    bubble.textContent = content;
  }

  div.appendChild(avatar);
  div.appendChild(bubble);
  messagesEl.appendChild(div);
  scrollToBottom();
  return div;
}

function addTypingIndicator() {
  const div = document.createElement("div");
  div.className = "message assistant";
  div.id = "typing";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = "AI";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = `<div class="typing-indicator">
    <div class="typing-dot"></div>
    <div class="typing-dot"></div>
    <div class="typing-dot"></div>
  </div>`;

  div.appendChild(avatar);
  div.appendChild(bubble);
  messagesEl.appendChild(div);
  scrollToBottom();
  return div;
}

function removeTypingIndicator() {
  const el = document.getElementById("typing");
  if (el) el.remove();
}

function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function sendMessage() {
  const message = inputEl.value.trim();
  if (!message || isLoading) return;

  showWelcome(false);
  isLoading = true;
  sendBtn.disabled = true;

  inputEl.value = "";
  inputEl.style.height = "auto";

  addMessage("user", message);
  const typingEl = addTypingIndicator();

  try {
    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });

    const data = await res.json();
    removeTypingIndicator();

    if (data.error) {
      addMessage("assistant", `Error: ${data.error}`);
    } else {
      addMessage("assistant", data.response);
      updateHistoryList(message);
    }
  } catch (err) {
    removeTypingIndicator();
    addMessage("assistant", "Connection error. Please check if the server is running.");
  }

  isLoading = false;
  sendBtn.disabled = false;
  inputEl.focus();
}

// Simple markdown renderer
function renderMarkdown(text) {
  return text
    // Code blocks
    .replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const language = lang || "plaintext";
      return `<pre data-lang="${language}"><div class="code-header"><span>${language}</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div><code class="language-${language}">${escapeHtml(code.trim())}</code></pre>`;
    })
    // Inline code
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    // Bold
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    // Italic
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    // Headers
    .replace(/^### (.*)/gm, "<h3>$1</h3>")
    .replace(/^## (.*)/gm, "<h2>$1</h2>")
    .replace(/^# (.*)/gm, "<h1>$1</h1>")
    // Blockquotes
    .replace(/^> (.*)/gm, "<blockquote>$1</blockquote>")
    // Horizontal rule
    .replace(/^---$/gm, "<hr>")
    // Unordered lists
    .replace(/^\s*[-*] (.*)/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
    // Ordered lists
    .replace(/^\d+\. (.*)/gm, "<li>$1</li>")
    // Links
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    // Paragraphs
    .replace(/\n\n/g, "</p><p>")
    .replace(/\n/g, "<br>")
    .replace(/^(.+)$/, "<p>$1</p>");
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function addCopyButtons(container) {
  // Copy buttons already added in renderMarkdown
}

function copyCode(btn) {
  const pre = btn.closest("pre");
  const code = pre.querySelector("code").textContent;
  navigator.clipboard.writeText(code).then(() => {
    btn.textContent = "Copied!";
    btn.classList.add("copied");
    setTimeout(() => {
      btn.textContent = "Copy";
      btn.classList.remove("copied");
    }, 2000);
  });
}

function highlightCode(container) {
  if (typeof hljs !== "undefined") {
    container.querySelectorAll("pre code").forEach((block) => {
      hljs.highlightElement(block);
    });
  }
}

// History sidebar (session-based, simple labels)
let historyItems = JSON.parse(localStorage.getItem("chatHistory") || "[]");

function updateHistoryList(firstMessage) {
  if (firstMessage) {
    const label = firstMessage.length > 40 ? firstMessage.slice(0, 40) + "…" : firstMessage;
    if (historyItems.length === 0 || historyItems[0] !== label) {
      historyItems.unshift(label);
      if (historyItems.length > 20) historyItems.pop();
      localStorage.setItem("chatHistory", JSON.stringify(historyItems));
    }
  }
  renderHistory();
}

function renderHistory() {
  const list = document.getElementById("historyList");
  list.innerHTML = "";
  historyItems.forEach((item, i) => {
    const div = document.createElement("div");
    div.className = "history-item" + (i === 0 ? " active" : "");
    div.textContent = item;
    list.appendChild(div);
  });
}

renderHistory();
