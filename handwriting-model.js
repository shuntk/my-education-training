// DaKanji v2.0 single-character classifier. Nothing is loaded until writing opens.
let modelPromise;
export async function loadHandwritingModel() {
  if (!modelPromise) modelPromise = (async () => {
    const ort = await import("./vendor/onnxruntime/ort.wasm.min.mjs");
    ort.env.wasm.wasmPaths = new URL("./vendor/onnxruntime/", import.meta.url).href;
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    const [session, labels] = await Promise.all([
      ort.InferenceSession.create(new URL("./models/dakanji/char-classifier.onnx", import.meta.url).href, { executionProviders: ["wasm"] }),
      fetch(new URL("./models/dakanji/labels.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error("labels"); return r.json(); }),
    ]);
    return { ort, session, labels };
  })().catch((error) => { modelPromise = null; throw error; });
  return modelPromise;
}

export async function recognizeHandwriting(canvas) {
  const { ort, session, labels } = await loadHandwritingModel();
  const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  const side = canvas.width;
  let left = side, top = side, right = -1, bottom = -1;
  for (let y = 0; y < side; y += 1) for (let x = 0; x < side; x += 1) {
    if (pixels.data[(y * side + x) * 4] < 160) {
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < left) return { candidates: [], elapsedMs: 0 };
  // Keep proportions and some whitespace; the guide lines are CSS, never model input.
  const extent = Math.max(right - left + 1, bottom - top + 1);
  if (extent < 24) return { candidates: [], elapsedMs: 0 };
  const crop = document.createElement("canvas"); crop.width = 64; crop.height = 64;
  const ctx = crop.getContext("2d"); ctx.fillStyle = "white"; ctx.fillRect(0, 0, 64, 64);
  const size = 50;
  const width = (right - left + 1) / extent * size;
  const height = (bottom - top + 1) / extent * size;
  ctx.drawImage(canvas, left, top, right-left+1, bottom-top+1, (64-width)/2, (64-height)/2, width, height);
  const image = ctx.getImageData(0, 0, 64, 64).data;
  // DaKanji expects bright strokes on a dark background.
  const input = Float32Array.from({ length: 64 * 64 }, (_, i) => 255 - image[i * 4]);
  const started = performance.now();
  const output = await session.run({ image: new ort.Tensor("float32", input, [1, 1, 64, 64]) });
  const scores = output.probs.data;
  if (scores.length !== labels.length) throw new Error("label count mismatch");
  const candidates = labels.map((character, i) => ({ character, score: Number(scores[i]) }));
  candidates.sort((a, b) => b.score - a.score);
  return { candidates, elapsedMs: performance.now() - started };
}

const lookalikes = { "二": ["ニ"], "力": ["カ"], "夕": ["タ"], "口": ["ロ"], "一": ["ー"], "ニ": ["二"], "カ": ["力"], "タ": ["夕"], "ロ": ["口"], "ヘ": ["へ"] };
const katakanaCharacters = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン";
const kanaEquivalents = { "二": "ニ", "力": "カ", "夕": "タ", "口": "ロ", "へ": "ヘ", "厶": "ム" };
export function katakanaCandidates(candidates = []) {
  const scores = new Map();
  for (const candidate of candidates || []) {
    const character = kanaEquivalents[candidate.character] || candidate.character;
    if (!katakanaCharacters.includes(character) || [...character].length !== 1
      || !Number.isFinite(candidate.score) || candidate.score <= 0) continue;
    scores.set(character, (scores.get(character) || 0) + candidate.score);
  }
  const total = [...scores.values()].reduce((sum, score) => sum + score, 0);
  return [...scores].map(([character, score]) => ({ character, score, share: score / total }))
    .sort((a, b) => b.score - a.score);
}
// Trial thresholds, not calibrated probabilities or a penmanship assessment.
export function judgeHandwriting(candidates, expected) {
  if (!candidates?.length) return "uncertain";
  const equivalent = new Set([expected, ...(lookalikes[expected] || [])]);
  const best = candidates[0];
  if (katakanaCharacters.includes(expected)) {
    const kana = katakanaCandidates(candidates);
    const first = kana[0];
    const second = kana[1];
    // Both absolute evidence and separation within kana are required. Filtering
    // alone must not turn a tiny model output into a confident answer.
    if (!first || first.score < 0.08) return "uncertain";
    const clear = first.share >= 0.5 && first.score >= (second?.score || 0) * 1.4;
    if (first.character === expected && clear) return "correct";
    // Reported recognizer confusions stay ungraded; these are not equivalent letters.
    if ((expected === "コ" && first.character === "ロ")
      || (expected === "ロ" && first.character === "コ")
      || (expected === "フ" && first.character === "ワ")
      || (expected === "ワ" && first.character === "フ")) return "uncertain";
    const targetScore = kana.find((candidate) => candidate.character === expected)?.score || 0;
    if (first.character !== expected && first.score >= 0.18 && first.share >= 0.6
      && targetScore < first.score * 0.4) return "incorrect";
    return "uncertain";
  }
  if (equivalent.has(best.character) && best.score >= 0.4) return "correct";
  const target = candidates.find((candidate) => equivalent.has(candidate.character));
  if (!equivalent.has(best.character) && best.score >= 0.6 && (target?.score || 0) < 0.1) return "incorrect";
  return "uncertain";
}
