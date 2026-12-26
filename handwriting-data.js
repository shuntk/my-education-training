import { kanjiQuestions } from "./kanji-data.js?v=44";

export const writingLevelId = (mode) => mode.startsWith("katakana-")
  ? `katakana-handwriting-${mode.slice(9)}-46-10` : `kanji-handwriting-${mode}-grade-one-10`;
export const katakanaGroups = [
  { name: "アぎょう", characters: "アイウエオ" },
  { name: "カぎょう", characters: "カキクケコ" },
  { name: "サぎょう", characters: "サシスセソ" },
  { name: "タぎょう", characters: "タチツテト" },
  { name: "ナぎょう", characters: "ナニヌネノ" },
  { name: "ハぎょう", characters: "ハヒフヘホ" },
  { name: "マぎょう", characters: "マミムメモ" },
  { name: "ヤぎょう", characters: "ヤユヨ" },
  { name: "ラぎょう", characters: "ラリルレロ" },
  { name: "ワぎょう・ン", characters: "ワヲン" },
];
export const writingGroups = [
  { name: "かず", characters: "一二三四五六七八九十百千円" },
  { name: "からだ・ひと", characters: "人子男女目耳口手足力" },
  { name: "しぜん・いきもの", characters: "日月火水木金土天気雨空夕山川石草花竹林森虫貝犬" },
  { name: "まち・くらし", characters: "学校先生年文字本名正田村町車王早糸出入" },
  { name: "ほうこう・おおきさ", characters: "上下左右大中小" },
  { name: "いろ・ようす", characters: "青赤白見立休音玉" },
];
const writingCharacters = writingGroups.flatMap((group) => [...group.characters]);

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Cumulative first-attempt counts, shared by writing modes and separate per player.
export function writingWeakCharacters(data, playerId, subject = "kanji") {
  const stats = data.writingStats?.[playerId] || {};
  const characters = subject === "katakana" ? katakanaGroups.flatMap((group) => [...group.characters]) : writingCharacters;
  return characters.map((character) => ({
    character, mistakes: stats[character]?.mistakes || 0, help: stats[character]?.help || 0,
  })).filter((item) => subject === "katakana" ? item.mistakes : item.mistakes || item.help)
    .sort((a, b) => b.mistakes - a.mistakes || b.help - a.help);
}

function characterStats(data, playerId, character) {
  data.writingStats ||= {};
  const stats = data.writingStats[playerId] ||= {};
  return stats[character] ||= { mistakes: 0, help: 0 };
}

export function writingProgress(data, playerId, mode = "learn") {
  if (!["learn", "test", "weak", "katakana-learn", "katakana-test", "katakana-weak"].includes(mode)) throw new Error("Unknown writing mode");
  data.writingProgress ||= {};
  const player = data.writingProgress[playerId] ||= {};
  return player[mode] ||= { round: 0, order: [], completed: 0, session: null };
}

function readingVariants(character) {
  const readings = new Set();
  return kanjiQuestions.filter((question) => {
    if (question.answer !== character) return false;
    const key = question.readingKey || question.reading;
    if (readings.has(key)) return false;
    readings.add(key);
    return true;
  });
}

export function writingSession(data, playerId, mode = "learn") {
  const progress = writingProgress(data, playerId, mode);
  const katakana = mode.startsWith("katakana-");
  const groupsForMode = katakana ? katakanaGroups : writingGroups;
  if (progress.session) return progress.session;
  // Finish any saved old session, then rebuild its next weak-practice pass using distinct readings.
  if (mode === "weak" && progress.questionVersion !== 2) {
    progress.order = [];
    progress.completed = 0;
  }
  if (progress.order.length === progress.completed) {
    if (mode === "katakana-weak") {
      progress.order = writingWeakCharacters(data, playerId, "katakana").map((item) => item.character);
      if (!progress.order.length) return null;
    } else if (mode === "weak") {
      // At most two different readings per character, rotated across passes when there are three or more.
      const selected = writingWeakCharacters(data, playerId).flatMap(({ character }) => {
        const variants = readingVariants(character);
        return Array.from({ length: Math.min(2, variants.length) }, (_, index) =>
          variants[(progress.round * 2 + index) % variants.length]);
      });
      progress.order = selected.map((question) => question.answer);
      progress.questionIds = selected.map((question) => question.id);
      progress.questionVersion = 2;
      if (!progress.order.length) return null;
    } else {
      const groups = progress.round === 0 ? groupsForMode : shuffle(groupsForMode);
      const grouped = groups.flatMap((group) => progress.round === 0 ? [...group.characters] : shuffle([...group.characters]));
      progress.order = mode.endsWith("test") ? shuffle(grouped) : grouped;
    }
    progress.completed = 0;
    progress.round += 1;
  }
  let end = Math.min(progress.completed + 10, progress.order.length);
  // Keep a character's two questions in the same session; a batch may therefore contain nine questions.
  if (mode === "weak" && end < progress.order.length && progress.order[end - 1] === progress.order[end]) end -= 1;
  const questions = progress.order.slice(progress.completed, end).map((character, index) => {
    const group = groupsForMode.find((item) => item.characters.includes(character));
    if (katakana) return {
      id: `katakana-${character}`, answer: character,
      reading: String.fromCharCode(character.charCodeAt(0) - 0x60),
      sentence: "{} を カタカナで かこう。", group: group.name,
    };
    const variants = readingVariants(character);
    const selected = mode === "weak"
      ? variants.find((q) => q.id === progress.questionIds[progress.completed + index])
      : variants[(progress.round - 1) % variants.length];
    return { ...selected, group: group.name };
  });
  progress.session = { questions, answers: [], elapsedMs: 0, hints: {} };
  return progress.session;
}

export function saveWritingHint(data, playerId, index, mode = "learn") {
  const session = writingProgress(data, playerId, mode).session;
  if (!session || index !== session.answers.length || index >= session.questions.length) return false;
  session.hints ||= {};
  if (session.hints[index]) return false;
  session.hints[index] = true;
  characterStats(data, playerId, session.questions[index].answer).help += 1;
  return true;
}

export function saveWritingAnswer(data, playerId, index, correct, mode = "learn", { deferred = false } = {}) {
  const progress = writingProgress(data, playerId, mode);
  const session = progress.session;
  if (!session || index !== session.answers.length || index >= session.questions.length) return false;
  if (deferred) saveWritingHint(data, playerId, index, mode);
  const assisted = Boolean(session.hints?.[index]);
  session.answers.push({ id: session.questions[index].id, correct, assisted, deferred });
  if (!correct && !deferred) characterStats(data, playerId, session.questions[index].answer).mistakes += 1;
  progress.completed += 1;
  return true;
}

// Correct only the current first attempt; retain earlier mistakes and hint history.
export function acceptWritingAnswer(data, playerId, index, mode) {
  if (!mode.startsWith("katakana-")) return false;
  const session = writingProgress(data, playerId, mode).session;
  if (!session || index < 0 || index >= session.questions.length) return false;
  if (index === session.answers.length) {
    saveWritingAnswer(data, playerId, index, true, mode);
  } else if (index === session.answers.length - 1) {
    const answer = session.answers[index];
    if (!answer.correct && !answer.deferred) {
      const stats = characterStats(data, playerId, session.questions[index].answer);
      stats.mistakes = Math.max(0, stats.mistakes - 1);
    }
    answer.correct = true;
  } else return false;
  session.answers[index].manual = true;
  return true;
}
