import { kanjiQuestions } from "./kanji-data.js?v=24";

export const writingLevelId = (mode) => `kanji-handwriting-${mode}-grade-one-10`;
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
export function writingWeakCharacters(data, playerId) {
  const stats = data.writingStats?.[playerId] || {};
  return writingCharacters.map((character) => ({
    character, mistakes: stats[character]?.mistakes || 0, help: stats[character]?.help || 0,
  })).filter((item) => item.mistakes || item.help)
    .sort((a, b) => b.mistakes - a.mistakes || b.help - a.help);
}

function characterStats(data, playerId, character) {
  data.writingStats ||= {};
  const stats = data.writingStats[playerId] ||= {};
  return stats[character] ||= { mistakes: 0, help: 0 };
}

export function writingProgress(data, playerId, mode = "learn") {
  if (!["learn", "test", "weak"].includes(mode)) throw new Error("Unknown writing mode");
  data.writingProgress ||= {};
  const player = data.writingProgress[playerId] ||= {};
  return player[mode] ||= { round: 0, order: [], completed: 0, session: null };
}

export function writingSession(data, playerId, mode = "learn") {
  const progress = writingProgress(data, playerId, mode);
  if (progress.session) return progress.session;
  if (progress.order.length === progress.completed) {
    if (mode === "weak") {
      // Cover every weak character before starting another pass, even with >10 characters.
      progress.order = writingWeakCharacters(data, playerId).map((item) => item.character);
      if (!progress.order.length) return null;
    } else {
      const groups = progress.round === 0 ? writingGroups : shuffle(writingGroups);
      const grouped = groups.flatMap((group) => progress.round === 0 ? [...group.characters] : shuffle([...group.characters]));
      progress.order = mode === "test" ? shuffle(grouped) : grouped;
    }
    progress.completed = 0;
    progress.round += 1;
  }
  const questions = progress.order.slice(progress.completed, progress.completed + 10).map((character) => {
    const group = writingGroups.find((item) => item.characters.includes(character));
    const variants = kanjiQuestions.filter((q) => q.answer === character);
    return { ...variants[(progress.round - 1) % variants.length], group: group.name };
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
