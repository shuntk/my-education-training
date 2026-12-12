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

function shuffle(items) {
  const result = [...items];
  for (let i = result.length-1; i>0; i-=1) { const j=Math.floor(Math.random()*(i+1)); [result[i], result[j]]=[result[j], result[i]]; }
  return result;
}

export function writingProgress(data, playerId, mode = "learn") {
  if (!["learn", "test"].includes(mode)) throw new Error("Unknown writing mode");
  data.writingProgress ||= {};
  const player = data.writingProgress[playerId] ||= {};
  return player[mode] ||= { round: 0, order: [], completed: 0, session: null };
}

export function writingSession(data, playerId, mode = "learn") {
  const progress = writingProgress(data, playerId, mode);
  if (progress.session) return progress.session;
  if (progress.order.length === progress.completed) {
    // Learning keeps related characters together; testing mixes all 80 characters.
    const groups = progress.round === 0 ? writingGroups : shuffle(writingGroups);
    const grouped = groups.flatMap((group) => progress.round === 0 ? [...group.characters] : shuffle([...group.characters]));
    progress.order = mode === "test" ? shuffle(grouped) : grouped;
    progress.completed = 0; progress.round += 1;
  }
  const questions = progress.order.slice(progress.completed, progress.completed + 10).map((character) => {
    const group = writingGroups.find((item) => item.characters.includes(character));
    const variants = kanjiQuestions.filter((q) => q.answer === character);
    return { ...variants[(progress.round-1) % variants.length], group: group.name };
  });
  progress.session = { questions, answers: [], elapsedMs: 0 };
  return progress.session;
}

export function saveWritingAnswer(data, playerId, index, correct, mode = "learn") {
  const progress = writingProgress(data, playerId, mode);
  const session = progress.session;
  if (!session || index !== session.answers.length || index >= session.questions.length) return false;
  session.answers.push({ id: session.questions[index].id, correct });
  progress.completed += 1;
  return true;
}
