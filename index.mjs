// Minimal Mirror Machine (JS) — local LLM via Ollama
// Requires: Node 18+ (for fetch), Ollama running on localhost:11434

import fs from "fs/promises";
import path from "path";

const VAULT = "vault";
const INPUT_FILE = path.join(VAULT, "today.txt");
const CARDS_DIR = path.join(VAULT, "cards");

const promptTemplate = (text) => `
You are a gentle reflective assistant. Read the user's note and return:
1) A 2-line mirror summary (no fluff).
2) Three short tags (comma-separated).
3) One question to sleep on (one sentence).

User note:
"""${text.trim()}"""
`;

async function callOllama(prompt) {
  const res = await fetch("http://localhost:11434/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama3",
      prompt,
      stream: false,
      options: { temperature: 0.6, top_p: 0.9 }
    }),
  });
  if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
  const data = await res.json();
  return data.response?.trim() ?? "";
}

function todayStamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}

async function main() {
  await fs.mkdir(CARDS_DIR, { recursive: true });
  const note = await fs.readFile(INPUT_FILE, "utf8");
  const prompt = promptTemplate(note);
  const reply = await callOllama(prompt);

  const out = `# Reflection Card — ${todayStamp()}

${reply}

---
Source: vault/today.txt
`;
  const outPath = path.join(CARDS_DIR, `${todayStamp()}-card.md`);
  await fs.writeFile(outPath, out, "utf8");
  console.log(`Saved: ${outPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
