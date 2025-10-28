// Mirror Machine — Llama (Ollama) — plain JS
// Run examples:
//   node index.mjs
//   node index.mjs --tone poetic
//   node index.mjs --model llama3
//   node index.mjs --input vault/another.txt

import fs from "fs/promises";
import path from "path";
import url from "url";

// --- tiny CLI parser ---
const args = process.argv.slice(2);
const getArg = (k, def) => {
  const i = args.findIndex(a => a === `--${k}`);
  return i !== -1 ? args[i + 1] : def;
};

// load config.json if present
let cfg = {
  model: "llama4:scout",
  temperature: 0.6,
  top_p: 0.9,
  tone: "neutral",
  input: "vault/today.txt",
  outDir: "vault/cards"
};
try {
  const c = JSON.parse(await fs.readFile("config.json", "utf8"));
  cfg = { ...cfg, ...c };
} catch { /* optional */ }

// override via CLI
cfg.model = getArg("model", cfg.model);
cfg.tone = getArg("tone", cfg.tone);
cfg.input = getArg("input", cfg.input);
cfg.outDir = getArg("outDir", cfg.outDir);

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

function todayStamp() {
  const d = new Date();
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}

function toneGuide(tone) {
  switch ((tone || "neutral").toLowerCase()) {
    case "calm":
      return "Speak softly, grounded, reassuring.";
    case "bold":
      return "Speak direct, action-oriented, energetic.";
    case "poetic":
      return "Use vivid, minimal imagery. Short lines.";
    case "playful":
      return "Light, humorous, curious tone.";
    default:
      return "Neutral, concise, warm.";
  }
}

const promptTemplate = (text, tone) => `
You are a private, local reflective assistant. Read the user's note
and produce exactly this structure:

Mirror Summary (2 short lines, ${toneGuide(tone)})
Tags (exactly 3, comma-separated, lowercase, no '#')
Question to Sleep On (1 sentence, practical)

User note:
"""${text.trim()}"""
`;

async function callOllama({ model, prompt, temperature, top_p }) {
  const res = await fetch("http://localhost:11434/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, prompt, stream: false, options: { temperature, top_p } }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Ollama error ${res.status}: ${txt}`);
  }
  const data = await res.json();
  return (data.response || "").trim();
}

async function main() {
  const inputPath = path.join(__dirname, cfg.input);
  const outDir = path.join(__dirname, cfg.outDir);
  await fs.mkdir(outDir, { recursive: true });

  const note = await fs.readFile(inputPath, "utf8");
  const prompt = promptTemplate(note, cfg.tone);
  const reply = await callOllama({
    model: cfg.model,
    prompt,
    temperature: cfg.temperature,
    top_p: cfg.top_p
  });

  const outMd = `# Reflection Card — ${todayStamp()}

${reply}

---
Source: ${cfg.input}
Model: ${cfg.model} | Tone: ${cfg.tone}
`;
  const outPath = path.join(outDir, `${todayStamp()}-card.md`);
  await fs.writeFile(outPath, outMd, "utf8");
  console.log(`Saved: ${path.relative(__dirname, outPath)}`);
}

main().catch(e => {
  console.error("\n[Mirror Machine] Error:", e.message);
  console.error("Tips: ensure 'ollama serve' is running and the model is pulled.");
  process.exit(1);
});
