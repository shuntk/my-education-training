import { kanjiLevel, kanjiQuestions } from "./kanji-data.js?v=43";
import { writingWeakCharacters } from "./handwriting-data.js?v=43";
import { createTypingGame } from "./typing.js?v=43";

const QUESTIONS_PER_RUN = 10;
const KANJI_QUESTIONS_PER_RUN = 20;
const REACTION_ROUNDS = 10;
const REACTION_CELL_COUNT = 64;
const SEQUENCE_CELL_COUNT = 9;
const SEQUENCE_START_LENGTH = 3;
const SEQUENCE_MAX_LENGTH = 8;
const FLASH_ROUNDS = 5;
const FLASH_CELL_COUNT = 9;
const flashLevels = [
  { id: "easy", label: "初級", revealMs: 1200 },
  { id: "normal", label: "中級", revealMs: 850 },
  { id: "hard", label: "上級", revealMs: 600 },
];
// 九九の唱え方。×10は通常の式の読み方を使う。
const multiplicationChants = {
  2: [
    ["にいちが", "に"], ["ににんが", "し"], ["にさんが", "ろく"],
    ["にしが", "はち"], ["にご", "じゅう"], ["にろく", "じゅうに"],
    ["にしち", "じゅうし"], ["にはち", "じゅうろく"], ["にく", "じゅうはち"],
    ["に かける じゅうは", "にじゅう"],
  ],
  3: [
    ["さんいちが", "さん"], ["さんにが", "ろく"], ["さざんが", "く"],
    ["さんし", "じゅうに"], ["さんご", "じゅうご"], ["さぶろく", "じゅうはち"],
    ["さんしち", "にじゅういち"], ["さんぱ", "にじゅうし"], ["さんく", "にじゅうしち"],
    ["さん かける じゅうは", "さんじゅう"],
  ],
  5: [
    ["ごいちが", "ご"], ["ごに", "じゅう"], ["ごさん", "じゅうご"],
    ["ごし", "にじゅう"], ["ごご", "にじゅうご"], ["ごろく", "さんじゅう"],
    ["ごしち", "さんじゅうご"], ["ごは", "しじゅう"], ["ごっく", "しじゅうご"],
    ["ご かける じゅうは", "ごじゅう"],
  ],
};
let handwritingGame;
let handwritingImport;
let typingGame;
const STORAGE_KEY = "math10-progress-v1";
const levels = [
  ...[2, 3, 5].map((table) => ({
    id: `multiply-learn-${table}`,
    title: `${table}のだんを おぼえよう`,
    short: `九九（${table}のだん・じゅんばん）`,
    description: "ずで みてから、×1〜×10を じゅんばんに れんしゅう。",
    digits: 1,
    modes: ["mul"],
    learningTable: table,
  })),
  {
    id: "multiply-2-3-5",
    title: "2・3・5のだん",
    short: "九九（2・3・5のだん）",
    description: "2・3・5のだんから、ランダムに10問れんしゅう。",
    digits: 1,
    modes: ["mul"],
    tables: [2, 3, 5],
  },
  {
    id: "one-multiply",
    title: "すべてのだん",
    short: "九九（すべてのだん）",
    description: "1から9のかけ算。九九をランダムに10問れんしゅう。",
    digits: 1,
    modes: ["mul"],
  },
  {
    id: "one-no-carry",
    title: "1けた",
    short: "1けた",
    description: "答えが10まで。指や数のまとまりで考えやすい入門。",
    digits: 1,
    carry: false,
  },
  {
    id: "one-carry",
    title: "1けた くり上がり",
    short: "1けた+",
    description: "10のまとまりを作る練習。1・2年生の大事な土台。",
    digits: 1,
    carry: true,
  },
  {
    id: "two-no-carry",
    title: "2けた",
    short: "2けた",
    description: "十の位と一の位を分けて見る練習。",
    digits: 2,
    carry: false,
  },
  {
    id: "two-carry",
    title: "2けた くり上がり",
    short: "2けた+",
    description: "筆算につながる、くり上がり・くり下がり。",
    digits: 2,
    carry: true,
  },
  {
    id: "three-no-carry",
    title: "3けた",
    short: "3けた",
    description: "位をそろえて、大きい数にも落ち着いて挑戦。",
    digits: 3,
    carry: false,
  },
  // {
  //   id: "three-carry",
  //   title: "3けた くり上がり",
  //   short: "3けた+",
  //   description: "発展チャレンジ。ゆっくり正確に解ければ十分すごい。",
  //   digits: 3,
  //   carry: true,
  // },
];

const state = {
  data: loadData(),
  screen: "home",
  screenHistory: [],
  mode: "mix",
  currentLevel: levels.find((level) => level.id === "one-no-carry"),
  currentQuestions: [],
  currentIndex: 0,
  answers: [],
  correctionQuestion: null,
  reviewing: false,
  mainQuestions: [],
  reviewElapsedMs: 0,
  reviewCompleted: false,
  resultStats: null,
  lessonTable: 2,
  lessonGroups: 1,
  startedAt: 0,
  activeQuestionStartedAt: 0,
  elapsedMs: 0,
  timer: null,
  acceptingAnswer: false,
  sound: true,
  visionNumbers: [],
  visionNext: 1,
  visionStartedAt: 0,
  visionElapsedMs: 0,
  visionTimer: null,
  visionRunning: false,
  reactionRound: 0,
  reactionTotalMs: 0,
  reactionLitIndex: -1,
  reactionCueAt: 0,
  reactionTimer: null,
  reactionRunning: false,
  reactionWaiting: false,
  sequencePattern: [],
  sequenceInputIndex: 0,
  sequenceLength: SEQUENCE_START_LENGTH,
  sequenceBestLength: 0,
  sequenceLitIndex: -1,
  sequenceRunning: false,
  sequenceShowing: false,
  sequenceTimer: null,
  flashRound: 0,
  flashScore: 0,
  flashTargets: [],
  flashInputNumber: 1,
  flashShowing: false,
  flashRunning: false,
  flashTimer: null,
  flashLevel: flashLevels[0],
};

const screens = {
  home: document.querySelector("#homeScreen"),
  kanjiHome: document.querySelector("#kanjiHomeScreen"),
  mathHome: document.querySelector("#mathHomeScreen"),
  lesson: document.querySelector("#lessonScreen"),
  katakanaHome: document.querySelector("#katakanaHomeScreen"),
  writingHome: document.querySelector("#writingHomeScreen"),
  writing: document.querySelector("#writingScreen"),
  vision: document.querySelector("#visionScreen"),
  reaction: document.querySelector("#reactionScreen"),
  sequence: document.querySelector("#sequenceScreen"),
  flash: document.querySelector("#flashScreen"),
  typing: document.querySelector("#typingScreen"),
  quiz: document.querySelector("#quizScreen"),
  result: document.querySelector("#resultScreen"),
  ranking: document.querySelector("#rankingScreen"),
};

const els = {
  homeButton: document.querySelector("#homeButton"),
  backButton: document.querySelector("#backButton"),
  topEyebrow: document.querySelector("#topEyebrow"),
  topTitle: document.querySelector("#topTitle"),
  soundButton: document.querySelector("#soundButton"),
  playerSelect: document.querySelector("#playerSelect"),
  addPlayerButton: document.querySelector("#addPlayerButton"),
  openRankingButton: document.querySelector("#openRankingButton"),
  openMathButton: document.querySelector("#openMathButton"),
  openKanjiButton: document.querySelector("#openKanjiButton"),
  openKanjiReadingButton: document.querySelector("#openKanjiReadingButton"),
  writingWeakButton: document.querySelector("#writingWeakButton"),
  writingWeakSummary: document.querySelector("#writingWeakSummary"),
  writingWeakList: document.querySelector("#writingWeakList"),
  openWritingButton: document.querySelector("#openWritingButton"),
  kanjiChoices: document.querySelector("#kanjiChoices"),
  openVisionButton: document.querySelector("#openVisionButton"),
  openReactionButton: document.querySelector("#openReactionButton"),
  openSequenceButton: document.querySelector("#openSequenceButton"),
  openFlashButton: document.querySelector("#openFlashButton"),
  levelGrid: document.querySelector("#levelGrid"),
  tabs: [...document.querySelectorAll(".tab")],
  visionPlayerLabel: document.querySelector("#visionPlayerLabel"),
  visionTimerDisplay: document.querySelector("#visionTimerDisplay"),
  visionBoard: document.querySelector("#visionBoard"),
  startVisionButton: document.querySelector("#startVisionButton"),
  resetVisionButton: document.querySelector("#resetVisionButton"),
  visionResultPanel: document.querySelector("#visionResultPanel"),
  reactionPlayerLabel: document.querySelector("#reactionPlayerLabel"),
  reactionRoundLabel: document.querySelector("#reactionRoundLabel"),
  reactionTimerDisplay: document.querySelector("#reactionTimerDisplay"),
  reactionBoard: document.querySelector("#reactionBoard"),
  startReactionButton: document.querySelector("#startReactionButton"),
  resetReactionButton: document.querySelector("#resetReactionButton"),
  reactionResultPanel: document.querySelector("#reactionResultPanel"),
  sequencePlayerLabel: document.querySelector("#sequencePlayerLabel"),
  sequenceLevelLabel: document.querySelector("#sequenceLevelLabel"),
  sequenceStatusLabel: document.querySelector("#sequenceStatusLabel"),
  sequenceBoard: document.querySelector("#sequenceBoard"),
  startSequenceButton: document.querySelector("#startSequenceButton"),
  resetSequenceButton: document.querySelector("#resetSequenceButton"),
  sequenceResultPanel: document.querySelector("#sequenceResultPanel"),
  flashPlayerLabel: document.querySelector("#flashPlayerLabel"),
  flashRoundLabel: document.querySelector("#flashRoundLabel"),
  flashStatusLabel: document.querySelector("#flashStatusLabel"),
  flashBoard: document.querySelector("#flashBoard"),
  flashLevelTabs: [...document.querySelectorAll(".difficulty-tab")],
  startFlashButton: document.querySelector("#startFlashButton"),
  resetFlashButton: document.querySelector("#resetFlashButton"),
  flashResultPanel: document.querySelector("#flashResultPanel"),
  lessonTitle: document.querySelector("#lessonTitle"),
  lessonDemo: document.querySelector("#lessonDemo"),
  lessonEquation: document.querySelector("#lessonEquation"),
  lessonMessage: document.querySelector("#lessonMessage"),
  lessonNextButton: document.querySelector("#lessonNextButton"),
  lessonBackButton: document.querySelector("#lessonBackButton"),
  lessonPracticeButton: document.querySelector("#lessonPracticeButton"),
  learningHint: document.querySelector("#learningHint"),
  reviewMistakesButton: document.querySelector("#reviewMistakesButton"),
  quizTitle: document.querySelector("#quizTitle"),
  quizLevelLabel: document.querySelector("#quizLevelLabel"),
  questionCounter: document.querySelector("#questionCounter"),
  timerDisplay: document.querySelector("#timerDisplay"),
  progressFill: document.querySelector("#progressFill"),
  problemText: document.querySelector("#problemText"),
  answerInput: document.querySelector("#answerInput"),
  submitAnswerButton: document.querySelector("#submitAnswerButton"),
  feedbackText: document.querySelector("#feedbackText"),
  visualHint: document.querySelector("#visualHint"),
  keypad: document.querySelector("#keypad"),
  resultPlayer: document.querySelector("#resultPlayer"),
  resultTitle: document.querySelector("#resultTitle"),
  resultSummary: document.querySelector("#resultSummary"),
  retryButton: document.querySelector("#retryButton"),
  rankingButton: document.querySelector("#rankingButton"),
  reviewPanel: document.querySelector("#reviewPanel"),
  rankingLevelSelect: document.querySelector("#rankingLevelSelect"),
  rankingList: document.querySelector("#rankingList"),
  celebration: document.querySelector("#celebration"),
  playerDialog: document.querySelector("#playerDialog"),
  newPlayerName: document.querySelector("#newPlayerName"),
  savePlayerButton: document.querySelector("#savePlayerButton"),
};

init();

function init() {
  if (state.data.players.length === 0) {
    state.data.players.push({ id: createId(), name: "チャレンジャー" });
    state.data.currentPlayerId = state.data.players[0].id;
    saveData();
  }

  renderPlayers();
  renderLevels();
  renderRankingOptions();
  resetVisionBoard();
  resetReactionGame();
  resetSequenceGame();
  resetFlashGame();
  wireEvents();
  typingGame = createTypingGame({
    root: screens.typing, getData: () => state.data, saveData,
    getPlayerId: () => state.data.currentPlayerId,
    isActive: () => state.screen === "typing",
  });
  document.querySelector("#openTypingButton").addEventListener("click", () => showScreen("typing"));
  renderRanking();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

function configureAnswerInput() {
  const touchInput = window.matchMedia("(pointer: coarse)");
  const updateInput = () => {
    // readonly は iOS のキーボードを確実に抑止し、画面内キーからの代入は許可する。
    els.answerInput.readOnly = touchInput.matches;
    els.answerInput.inputMode = touchInput.matches ? "none" : "numeric";
    if (touchInput.matches) els.answerInput.blur();
  };
  updateInput();
  touchInput.addEventListener("change", updateInput);
}

function focusAnswerInput() {
  if (!els.answerInput.readOnly) els.answerInput.focus();
}

function wireEvents() {
  configureAnswerInput();
  els.homeButton.addEventListener("click", () => showScreen("home"));
  els.backButton.addEventListener("click", goBack);
  els.openMathButton.addEventListener("click", () => {
    state.mode = els.tabs.find((tab) => tab.classList.contains("active")).dataset.mode;
    renderLevels();
    showScreen("mathHome");
  });
  els.openKanjiButton.addEventListener("click", () => showScreen("kanjiHome"));
  els.openKanjiReadingButton.addEventListener("click", () => {
    state.mode = "kanji";
    startQuiz(kanjiLevel.id);
  });
  document.querySelector("#openKatakanaButton").addEventListener("click", () => showScreen("katakanaHome"));
  els.openWritingButton.addEventListener("click", () => showScreen("writingHome"));
  document.querySelectorAll("[data-writing-mode]").forEach((button) => {
    button.addEventListener("click", () => openHandwriting(button.dataset.writingMode));
  });
  els.openVisionButton.addEventListener("click", () => {
    resetVisionBoard();
    showScreen("vision");
  });
  els.openReactionButton.addEventListener("click", () => {
    resetReactionGame();
    showScreen("reaction");
  });
  els.openSequenceButton.addEventListener("click", () => {
    resetSequenceGame();
    showScreen("sequence");
  });
  els.openFlashButton.addEventListener("click", () => {
    resetFlashGame();
    showScreen("flash");
  });
  els.soundButton.addEventListener("click", () => {
    state.sound = !state.sound;
    els.soundButton.style.opacity = state.sound ? "1" : "0.45";
  });
  els.addPlayerButton.addEventListener("click", () => {
    els.newPlayerName.value = "";
    if (typeof els.playerDialog.showModal === "function") {
      els.playerDialog.showModal();
      setTimeout(() => els.newPlayerName.focus(), 50);
    } else {
      const name = window.prompt("なまえを入力してね");
      addPlayerByName(name);
    }
  });
  els.openRankingButton.addEventListener("click", () => {
    renderRanking();
    showScreen("ranking");
  });
  els.savePlayerButton.addEventListener("click", addPlayer);
  els.playerSelect.addEventListener("change", () => {
    state.data.currentPlayerId = els.playerSelect.value;
    saveData();
    renderLevels();
    renderRanking();
  });
  els.tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.mode = tab.dataset.mode;
      els.tabs.forEach((item) => item.classList.toggle("active", item === tab));
      renderLevels();
    });
  });
  els.submitAnswerButton.addEventListener("click", submitAnswer);
  els.answerInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") submitAnswer();
  });
  els.retryButton.addEventListener("click", () => startQuiz(state.currentLevel.id));
  els.reviewMistakesButton.addEventListener("click", startMistakeReview);
  els.lessonNextButton.addEventListener("click", () => {
    if (state.lessonGroups < 10) state.lessonGroups += 1;
    renderLesson();
  });
  els.lessonBackButton.addEventListener("click", () => {
    if (state.lessonGroups > 1) state.lessonGroups -= 1;
    renderLesson();
  });
  els.lessonPracticeButton.addEventListener("click", () => beginQuiz(`multiply-learn-${state.lessonTable}`));
  els.rankingButton.addEventListener("click", () => {
    renderRanking();
    showScreen("ranking");
  });
  els.rankingLevelSelect.addEventListener("change", renderRanking);
  els.startVisionButton.addEventListener("click", startVision);
  els.resetVisionButton.addEventListener("click", resetVisionBoard);
  els.startReactionButton.addEventListener("click", startReactionGame);
  els.resetReactionButton.addEventListener("click", resetReactionGame);
  els.startSequenceButton.addEventListener("click", startSequenceGame);
  els.resetSequenceButton.addEventListener("click", resetSequenceGame);
  els.startFlashButton.addEventListener("click", startFlashGame);
  els.resetFlashButton.addEventListener("click", resetFlashGame);
  els.flashLevelTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      if (state.flashRunning) return;
      state.flashLevel = flashLevels.find((level) => level.id === tab.dataset.flashLevel) || flashLevels[0];
      els.flashLevelTabs.forEach((item) => item.classList.toggle("active", item === tab));
      resetFlashGame();
    });
  });
  renderKeypad();
}

function loadData() {
  try {
    const savedData = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return savedData || defaultData();
  } catch {
    return defaultData();
  }
}

function defaultData() {
  return { players: [], currentPlayerId: "", records: [] };
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
}

function currentPlayer() {
  return state.data.players.find((player) => player.id === state.data.currentPlayerId);
}

function renderPlayers() {
  els.playerSelect.innerHTML = "";
  state.data.players.forEach((player) => {
    const option = document.createElement("option");
    option.value = player.id;
    option.textContent = player.name;
    els.playerSelect.append(option);
  });
  els.playerSelect.value = state.data.currentPlayerId;
  renderVisionLabels();
  renderReactionLabels();
  renderSequenceLabels();
  renderFlashLabels();
}

function addPlayer() {
  addPlayerByName(els.newPlayerName.value);
}

function addPlayerByName(rawName) {
  const name = String(rawName || "").trim();
  if (!name) return;
  const player = { id: createId(), name };
  state.data.players.push(player);
  state.data.currentPlayerId = player.id;
  saveData();
  renderPlayers();
  renderLevels();
  renderVisionLabels();
  renderReactionLabels();
  renderSequenceLabels();
  renderFlashLabels();
  if (typeof els.playerDialog.close === "function" && els.playerDialog.open) {
    els.playerDialog.close();
  }
}

function levelModes(level) {
  return level.modes || ["mix", "add", "sub"];
}

function renderLevels() {
  els.levelGrid.innerHTML = "";
  levels.filter((level) => levelModes(level).includes(state.mode)).forEach((level) => {
    const best = bestRecord(level.id, state.mode, state.data.currentPlayerId);
    const card = document.createElement("button");
    card.className = "level-card";
    card.type = "button";
    card.innerHTML = `
      <div>
        <strong>${level.title}</strong>
        <span>${level.description}</span>
      </div>
      <div class="level-meta">
        <span>${modeLabel(state.mode)}</span>
        <span>${best ? `${best.score}/10・${formatTime(best.seconds)}` : "まだ記録なし"}</span>
      </div>
    `;
    card.addEventListener("click", () => startQuiz(level.id));
    els.levelGrid.append(card);
  });
}

function renderWritingHome() {
  const characters = writingWeakCharacters(state.data, currentPlayer().id);
  els.writingWeakButton.disabled = characters.length === 0;
  els.writingWeakSummary.textContent = characters.length
    ? `まちがえた・わからなかった ${characters.length}字を、1字に 1〜2もんずつ やりなおそう。`
    : "まだ きろくは ないよ。おぼえる・テストに ちょうせんしよう。";
  els.writingWeakList.innerHTML = "";
  characters.forEach(({ character, mistakes, help }) => {
    const item = document.createElement("li");
    item.textContent = `${character}：まちがい ${mistakes}かい・わからない ${help}かい`;
    els.writingWeakList.append(item);
  });
}

function renderKatakanaHome() {
  const characters = writingWeakCharacters(state.data, currentPlayer().id, "katakana");
  document.querySelector("#katakanaWeakButton").disabled = characters.length === 0;
  document.querySelector("#katakanaWeakSummary").textContent = characters.length
    ? `まちがえた ${characters.length}字を やりなおそう。`
    : "まちがえた 字は まだ ないよ。";
}

async function openHandwriting(mode) {
  state.writingSubject = mode.startsWith("katakana-") ? "カタカナ" : "1年生の かん字";
  showScreen("writing");
  if (mode.startsWith("katakana-")) {
    screens.writing.setAttribute("aria-label", "カタカナを かこう");
  } else {
    screens.writing.setAttribute("aria-label", "かん字を かこう");
  }
  screens.writing.setAttribute("aria-busy", "true");
  try {
    handwritingImport ||= import("./handwriting.js?v=43").catch((error) => { handwritingImport=null; throw error; });
    const { createHandwritingGame } = await handwritingImport;
    if (state.screen !== "writing") return;
    handwritingGame ||= createHandwritingGame({
      root: screens.writing, getData: () => state.data, saveData, currentPlayer,
      isActive: () => state.screen === "writing", onRanking: (levelId) => {
        els.rankingLevelSelect.value = `${levelId}:writing`;
        showScreen("ranking");
      },
    });
    await handwritingGame.start(mode);
  } catch (error) {
    screens.writing.textContent = "じゅんびが できなかったよ。ホームから もういちど ためしてね。";
    console.error(error);
  } finally { screens.writing.removeAttribute("aria-busy"); }
}

function renderRankingOptions() {
  els.rankingLevelSelect.innerHTML = "";
  levels.forEach((level) => {
    levelModes(level).forEach((mode) => {
      const option = document.createElement("option");
      option.value = `${level.id}:${mode}`;
      option.textContent = `${level.short}・${modeLabel(mode)}`;
      els.rankingLevelSelect.append(option);
    });
  });
  for (const [mode, label] of [["learn", "おぼえる"], ["test", "テスト"]]) {
    const option = document.createElement("option");
    option.value = `kanji-handwriting-${mode}-grade-one-10:writing`;
    option.textContent = `かん字を かこう・${label}・10もん`;
    els.rankingLevelSelect.append(option);
  }
  for (const [mode, label] of [["learn", "おぼえる"], ["test", "テスト"]]) {
    const option = document.createElement("option");
    option.value = `katakana-handwriting-${mode}-46-10:writing`;
    option.textContent = `カタカナを かこう・${label}・10もん（さいごは6もん）`;
    els.rankingLevelSelect.append(option);
  }
  const legacyKanjiOption = document.createElement("option");
  legacyKanjiOption.value = "kanji-grade-one:kanji";
  legacyKanjiOption.textContent = "かん字・これまでの10もん";
  els.rankingLevelSelect.append(legacyKanjiOption);
  const kanjiOption = document.createElement("option");
  kanjiOption.value = `${kanjiLevel.id}:kanji`;
  kanjiOption.textContent = "1年生の かん字・20もん";
  els.rankingLevelSelect.append(kanjiOption);
  const visionOption = document.createElement("option");
  visionOption.value = "vision-grid:vision";
  visionOption.textContent = "数字タップ・1から25";
  els.rankingLevelSelect.append(visionOption);

  const reactionOption = document.createElement("option");
  reactionOption.value = "reaction-tap:reaction";
  reactionOption.textContent = "反射タップ・平均タイム";
  els.rankingLevelSelect.append(reactionOption);

  const sequenceOption = document.createElement("option");
  sequenceOption.value = "sequence-memory:sequence";
  sequenceOption.textContent = "順番記憶・最高の長さ";
  els.rankingLevelSelect.append(sequenceOption);

  flashLevels.forEach((level) => {
    const flashOption = document.createElement("option");
    flashOption.value = `flash-memory-${level.id}:flash`;
    flashOption.textContent = `フラッシュ記憶${level.label}・正解数`;
    els.rankingLevelSelect.append(flashOption);
  });
}

function startQuiz(levelId) {
  const level = levels.find((item) => item.id === levelId);
  if (level?.learningTable) {
    state.lessonTable = level.learningTable;
    state.lessonGroups = 1;
    renderLesson();
    showScreen("lesson");
    return;
  }
  beginQuiz(levelId);
}

function multiplicationGroups(a, b, highlightLast = false) {
  return `<div class="multiplication-groups" aria-label="${a}こずつ、${b}くみぶん">${Array.from({ length: b }, (_, index) =>
    `<div class="multiplication-group${highlightLast && index === b - 1 ? " new-group" : ""}"><span aria-hidden="true">${"●".repeat(a)}</span><span>${a}こ</span></div>`,
  ).join("")}</div>`;
}

function multiplicationReading(a, b, withAnswer = false) {
  const chant = multiplicationChants[a]?.[b - 1];
  if (!chant) return "";
  return withAnswer ? `${chant[0]} ${chant[1]}` : chant[0];
}

function learningEquation(a, b, withAnswer = false) {
  const equation = `${a} × ${b}${withAnswer ? ` = ${a * b}` : ""}`;
  return `<ruby>${equation}<rt>${multiplicationReading(a, b, withAnswer)}</rt></ruby>`;
}

function learningSuccess(question) {
  return state.currentLevel.learningTable
    ? `できたね！ ${multiplicationReading(question.a, question.b, true)}` : "できたね！";
}

function renderLesson() {
  const a = state.lessonTable;
  const b = state.lessonGroups;
  els.lessonTitle.textContent = `${a}のだんを みてみよう`;
  els.lessonDemo.innerHTML = multiplicationGroups(a, b, true);
  els.lessonEquation.innerHTML = learningEquation(a, b, true);
  els.lessonMessage.textContent = b === 1 ? `${a}こずつ、1くみぶん。` : `${a}こずつ、${b}くみぶん。${a * (b - 1)}こに ${a}こ たすと ${a * b}こ。`;
  els.lessonNextButton.disabled = b === 10;
  els.lessonBackButton.disabled = b === 1;
  els.lessonNextButton.textContent = b === 10 ? "10まで できた！" : "もう1つ ふやす";
}

function beginQuiz(levelId) {
  const level = levelId === kanjiLevel.id ? kanjiLevel : levels.find((item) => item.id === levelId);
  state.currentLevel = level;
  state.currentQuestions = state.mode === "kanji" ? makeKanjiQuestionSet() : makeQuestionSet(level, state.mode);
  state.currentIndex = 0;
  state.answers = [];
  state.correctionQuestion = null;
  state.reviewing = false;
  state.reviewCompleted = false;
  state.resultStats = null;
  state.mainQuestions = state.currentQuestions;
  state.elapsedMs = 0;
  state.activeQuestionStartedAt = 0;
  state.acceptingAnswer = false;
  if (state.mode === "kanji") {
    const session = kanjiProgress().session;
    state.answers = [...session.answers];
    state.currentIndex = session.answers.length;
    state.elapsedMs = session.elapsedMs;
  }
  clearInterval(state.timer);
  state.timer = setInterval(updateTimer, 250);
  els.quizLevelLabel.textContent = `${currentPlayer().name} / ${level.title} / ${modeLabel(state.mode)}`;
  showScreen("quiz");
  if (state.currentIndex === state.currentQuestions.length) {
    finishQuiz();
    return;
  }
  renderQuestion();
  updateTimer();
}

function kanjiProgress() {
  state.data.kanjiProgress ||= {};
  const playerId = state.data.currentPlayerId;
  if (!state.data.kanjiProgress[playerId]) {
    state.data.kanjiProgress[playerId] = { order: [], completed: 0, round: 0, lastQuestions: {}, session: null };
  }
  return state.data.kanjiProgress[playerId];
}

function kanjiProgressLabel() {
  const progress = kanjiProgress();
  return `${progress.round}しゅうめ・${progress.completed} / 80字`;
}

function makeKanjiQuestionSet() {
  const progress = kanjiProgress();
  if (progress.session) return progress.session.questions;
  if (progress.completed === progress.order.length) {
    progress.order = shuffle([...new Set(kanjiQuestions.map((question) => question.answer))]);
    progress.completed = 0;
    progress.round += 1;
  }
  const questions = progress.order.slice(progress.completed, progress.completed + KANJI_QUESTIONS_PER_RUN).map((answer) => {
    const candidates = kanjiQuestions.filter((question) => question.answer === answer);
    const different = candidates.filter((question) => question.id !== progress.lastQuestions[answer]);
    const question = shuffle(different.length ? different : candidates)[0];
    return { ...question, choices: shuffle([question.answer, ...question.distractors]) };
  });
  progress.session = { questions, answers: [], elapsedMs: 0 };
  saveData();
  return questions;
}

function quizQuestionCount() {
  return state.currentQuestions.length;
}

function makeQuestionSet(level, mode) {
  if (level.learningTable) {
    return Array.from({ length: 10 }, (_, index) => ({
      a: level.learningTable, b: index + 1, operation: "×", answer: level.learningTable * (index + 1),
    }));
  }
  const questions = [];
  const usedKeys = new Set();
  for (let i = 0; i < 2000 && questions.length < QUESTIONS_PER_RUN; i += 1) {
    const question = makeQuestion(level, mode);
    const key = questionKey(question);
    if (usedKeys.has(key)) continue;
    usedKeys.add(key);
    questions.push(question);
  }

  while (questions.length < QUESTIONS_PER_RUN) {
    questions.push(makeQuestion(level, mode));
  }
  return questions;
}

function makeQuestion(level, mode) {
  if (mode === "mul") {
    const a = level.tables ? level.tables[rand(0, level.tables.length - 1)] : rand(1, 9);
    const b = rand(1, 9);
    return { a, b, operation: "×", answer: a * b };
  }
  const operation = mode === "mix" ? (Math.random() < 0.5 ? "add" : "sub") : mode;
  return operation === "add" ? makeAddition(level) : makeSubtraction(level);
}

function questionKey(question) {
  return `${question.a}${question.operation}${question.b}`;
}

function makeAddition(level) {
  for (let i = 0; i < 800; i += 1) {
    const a = randomNumber(level.digits);
    const b = randomNumber(level.digits);
    const hasCarry = additionHasCarry(a, b);
    const withinStarterRange = level.digits !== 1 || a + b <= 18;
    if (hasCarry === level.carry && withinStarterRange) {
      return { a, b, operation: "+", answer: a + b };
    }
  }
  return { a: 8, b: 7, operation: "+", answer: 15 };
}

function makeSubtraction(level) {
  if (level.digits === 1 && level.carry) {
    for (let i = 0; i < 800; i += 1) {
      const a = rand(10, 18);
      const b = rand(1, 9);
      if (subtractionHasBorrow(a, b)) {
        return { a, b, operation: "-", answer: a - b };
      }
    }
    return { a: 15, b: 8, operation: "-", answer: 7 };
  }

  for (let i = 0; i < 1000; i += 1) {
    let a = randomNumber(level.digits);
    let b = randomNumber(level.digits);
    if (b > a) [a, b] = [b, a];
    const hasBorrow = subtractionHasBorrow(a, b);
    const withinStarterRange = level.digits !== 1 || a <= 18;
    if (hasBorrow === level.carry && withinStarterRange && a !== b) {
      return { a, b, operation: "-", answer: a - b };
    }
  }
  return { a: 15, b: 8, operation: "-", answer: 7 };
}

function randomNumber(digits) {
  if (digits === 1) return rand(1, 9);
  const min = 10 ** (digits - 1);
  const max = 10 ** digits - 1;
  return rand(min, max);
}

function additionHasCarry(a, b) {
  while (a > 0 || b > 0) {
    if ((a % 10) + (b % 10) >= 10) return true;
    a = Math.floor(a / 10);
    b = Math.floor(b / 10);
  }
  return false;
}

function subtractionHasBorrow(a, b) {
  while (a > 0 || b > 0) {
    if (a % 10 < b % 10) return true;
    a = Math.floor(a / 10);
    b = Math.floor(b / 10);
  }
  return false;
}

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function renderQuestion() {
  const question = state.currentQuestions[state.currentIndex];
  const isKanji = state.mode === "kanji";
  state.correctionQuestion = null;
  els.quizTitle.textContent = state.reviewing ? "まちがえた もんだいを もういちど" : "もんだい";
  els.learningHint.hidden = !state.currentLevel.learningTable || state.reviewing;
  els.learningHint.innerHTML = "";
  if (!els.learningHint.hidden) {
    els.learningHint.innerHTML = `<p>${question.b === 1 ? `${question.a}こずつ、1くみぶん。` : `さっきは ${question.a} × ${question.b - 1} = ${question.a * (question.b - 1)}。${question.a}こ ふえると？`}</p>${multiplicationGroups(question.a, question.b, true)}`;
  }
  els.problemText.classList.toggle("kanji-problem", isKanji);
  document.querySelector("#kanjiInstructions").hidden = !isKanji;
  els.answerInput.closest(".answer-row").hidden = isKanji;
  els.keypad.hidden = isKanji;
  els.kanjiChoices.hidden = !isKanji;
  els.kanjiChoices.innerHTML = "";
  if (isKanji) {
    const [before, after] = question.sentence.split("{}");
    els.problemText.innerHTML = `${before}<ruby class="kanji-blank">□<rt>${question.reading}</rt></ruby>${after}`;
    question.choices.forEach((choice) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "kanji-choice";
      button.textContent = choice;
      button.addEventListener("click", () => submitKanjiAnswer(choice));
      els.kanjiChoices.append(button);
    });
  } else if (state.currentLevel.learningTable) {
    els.problemText.classList.add("learning-problem");
    els.problemText.innerHTML = learningEquation(question.a, question.b);
  } else {
    els.problemText.textContent = `${question.a} ${question.operation} ${question.b}`;
  }
  els.problemText.classList.toggle("learning-problem", Boolean(state.currentLevel.learningTable));
  if (isKanji) els.quizLevelLabel.textContent = `${currentPlayer().name} / ${kanjiLevel.title} / ${kanjiProgressLabel()}`;
  els.questionCounter.textContent = `${state.reviewing ? "ふくしゅう " : ""}${state.currentIndex + 1} / ${quizQuestionCount()}`;
  els.progressFill.style.width = `${(state.currentIndex / quizQuestionCount()) * 100}%`;
  els.feedbackText.textContent = "";
  els.visualHint.innerHTML = "";
  els.visualHint.classList.remove("active");
  els.answerInput.value = "";
  state.activeQuestionStartedAt = performance.now();
  state.acceptingAnswer = true;
  els.submitAnswerButton.disabled = false;
  const questions = state.currentQuestions;
  const index = state.currentIndex;
  setTimeout(() => {
    if (!screens.quiz.classList.contains("active") || state.currentQuestions !== questions || state.currentIndex !== index) return;
    if (state.mode === "kanji") els.kanjiChoices.querySelector("button")?.focus();
    else focusAnswerInput();
  }, 30);
}

function submitKanjiAnswer(userAnswer) {
  if (!state.acceptingAnswer || state.mode !== "kanji") return;
  if (state.reviewing) {
    submitReviewAnswer(userAnswer);
    return;
  }
  state.acceptingAnswer = false;
  state.elapsedMs += performance.now() - state.activeQuestionStartedAt;
  const question = state.currentQuestions[state.currentIndex];
  const correct = userAnswer === question.answer;
  state.answers.push({ ...question, userAnswer, correct });
  const progress = kanjiProgress();
  progress.completed += 1;
  progress.lastQuestions[question.answer] = question.id;
  progress.session.answers = [...state.answers];
  progress.session.elapsedMs = state.elapsedMs;
  saveData();
  els.quizLevelLabel.textContent = `${currentPlayer().name} / ${kanjiLevel.title} / ${kanjiProgressLabel()}`;
  [...els.kanjiChoices.children].forEach((button) => { button.disabled = true; });
  state.currentIndex += 1;
  els.progressFill.style.width = `${state.currentIndex / quizQuestionCount() * 100}%`;
  if (correct) {
    playCorrectSound();
    els.feedbackText.textContent = "せいかい！";
  } else {
    playWrongSound();
    els.feedbackText.textContent = `せいかいは「${question.answer}」`;
  }
  els.visualHint.classList.add("active");
  els.visualHint.innerHTML = `<p>${question.sentence.replace("{}", `<ruby>${question.answer}<rt>${question.reading}</rt></ruby>`)}</p>
    <button class="primary-button hint-next-button" id="nextAfterHintButton" type="button">${state.currentIndex === quizQuestionCount() ? "けっかを みる" : "つぎへ"}</button>`;
  document.querySelector("#nextAfterHintButton").addEventListener("click", goNextAfterHint);
}

function submitAnswer() {
  if (state.mode === "kanji") return;
  if (!state.acceptingAnswer) return;
  const raw = els.answerInput.value.trim();
  if (raw === "") {
    els.feedbackText.textContent = "数字を入れてね";
    return;
  }
  if (state.reviewing) {
    submitReviewAnswer(Number(raw));
    return;
  }
  if (state.correctionQuestion) {
    submitCorrection(Number(raw));
    return;
  }
  state.acceptingAnswer = false;
  els.submitAnswerButton.disabled = true;
  state.elapsedMs += performance.now() - state.activeQuestionStartedAt;
  const question = state.currentQuestions[state.currentIndex];
  const answer = Number(raw);
  const correct = answer === question.answer;
  state.answers.push({ ...question, userAnswer: answer, correct });
  if (correct) {
    playCorrectSound();
  } else {
    playWrongSound();
  }

  state.currentIndex += 1;
  els.progressFill.style.width = `${(state.currentIndex / quizQuestionCount()) * 100}%`;
  if (correct) {
    if (state.currentLevel.learningTable) {
      els.feedbackText.textContent = learningSuccess(question);
      showNextQuestionButton();
    } else if (state.currentIndex >= quizQuestionCount()) {
      finishQuiz();
    } else {
      els.feedbackText.textContent = state.currentLevel.learningTable ? learningSuccess(question) : "いいね！";
      const questions = state.currentQuestions;
      const nextIndex = state.currentIndex;
      setTimeout(() => {
        if (screens.quiz.classList.contains("active") && state.currentQuestions === questions && state.currentIndex === nextIndex) renderQuestion();
      }, 260);
    }
  } else {
    state.correctionQuestion = question;
    state.acceptingAnswer = true;
    els.submitAnswerButton.disabled = false;
    els.answerInput.value = "";
    els.feedbackText.textContent = "ずを みて、もういちど こたえてね。";
    els.learningHint.hidden = true;
    renderVisualHint(question);
  }
}

function goNextAfterHint() {
  if (state.correctionQuestion || state.acceptingAnswer) return;
  if (state.currentIndex >= quizQuestionCount()) {
    if (state.reviewing) finishMistakeReview();
    else finishQuiz();
  } else {
    renderQuestion();
  }
}

function renderVisualHint(question) {
  const hint = buildHint(question);
  const demo = buildVisualDemo(question);
  els.visualHint.classList.add("active");
  els.visualHint.innerHTML = `
    <div class="hint-message">${hint.message}</div>
    ${demo}
  `;
}

function showNextQuestionButton() {
  els.visualHint.classList.add("active");
  els.visualHint.innerHTML = `<button class="primary-button hint-next-button" id="nextAfterHintButton" type="button">${state.currentIndex === quizQuestionCount() ? (state.reviewing ? "ふくしゅう おしまい" : "けっかを みる") : "つぎへ"}</button>`;
  document.querySelector("#nextAfterHintButton").addEventListener("click", goNextAfterHint);
}

function submitCorrection(answer) {
  const question = state.correctionQuestion;
  if (answer !== question.answer) {
    playWrongSound();
    els.answerInput.value = "";
    els.feedbackText.textContent = "ずを みながら、もういちど。";
    return;
  }
  playCorrectSound();
  state.correctionQuestion = null;
  state.acceptingAnswer = false;
  els.submitAnswerButton.disabled = true;
  els.feedbackText.textContent = learningSuccess(question);
  showNextQuestionButton();
}

function startMistakeReview() {
  if (!state.resultStats) return;
  const mistakes = state.answers.filter((answer) => !answer.correct);
  if (!mistakes.length) return;
  state.reviewing = true;
  state.currentQuestions = mistakes.map((question) => state.mode === "kanji"
    ? { ...question, choices: shuffle([question.answer, ...question.distractors]) } : question);
  state.currentIndex = 0;
  state.reviewElapsedMs = 0;
  state.correctionQuestion = null;
  showScreen("quiz");
  state.timer = setInterval(updateTimer, 250);
  renderQuestion();
  updateTimer();
}

function submitReviewAnswer(answer) {
  const question = state.currentQuestions[state.currentIndex];
  state.reviewElapsedMs += performance.now() - state.activeQuestionStartedAt;
  state.activeQuestionStartedAt = performance.now();
  if (answer !== question.answer) {
    playWrongSound();
    els.feedbackText.textContent = state.mode === "kanji" ? "よみを みて、もういちど えらんでね。" : "ずを みて、もういちど こたえてね。";
    if (state.mode === "kanji") {
      els.visualHint.classList.add("active");
      els.visualHint.innerHTML = `<p>${question.sentence.replace("{}", `<ruby>${question.answer}<rt>${question.reading}</rt></ruby>`)}</p>`;
    } else {
      els.answerInput.value = "";
      renderVisualHint(question);
    }
    return;
  }
  playCorrectSound();
  state.acceptingAnswer = false;
  els.submitAnswerButton.disabled = true;
  [...els.kanjiChoices.children].forEach((button) => { button.disabled = true; });
  state.currentIndex += 1;
  els.progressFill.style.width = `${state.currentIndex / quizQuestionCount() * 100}%`;
  els.feedbackText.textContent = learningSuccess(question);
  showNextQuestionButton();
}

function finishMistakeReview() {
  clearInterval(state.timer);
  state.reviewing = false;
  state.reviewCompleted = true;
  state.currentQuestions = state.mainQuestions;
  state.currentIndex = state.currentQuestions.length;
  const { score, seconds, isNewRecord } = state.resultStats;
  renderResult(score, seconds, isNewRecord);
  showScreen("result");
}

function buildVisualDemo(question) {
  if (question.operation === "×") return multiplicationGroups(question.a, question.b);
  if (question.operation === "+" && shouldShowCarryDemo(question)) {
    return renderAdditionCarryDemo(question);
  }
  if (question.operation === "-" && shouldShowBorrowDemo(question)) {
    return renderSubtractionBorrowDemo(question);
  }
  return renderPlaceValueTable(question);
}

function shouldShowCarryDemo(question) {
  return question.a < 100 && question.b < 100 && additionHasCarry(question.a, question.b);
}

function shouldShowBorrowDemo(question) {
  return subtractionHasBorrow(question.a, question.b);
}

function renderAdditionCarryDemo(question) {
  const maxDigits = Math.max(String(question.a).length, String(question.b).length, String(question.answer).length);
  const placeNames = ["一の位", "十の位", "百の位"];
  const placeClasses = ["eq-ones-cell", "eq-tens-cell", "eq-hundreds-cell"];
  const colorAs = ["color-a", "color-a-tens", "color-a-hundreds"];
  const colorBs = ["color-b", "color-b-tens", "color-b-hundreds"];

  const aDigits = [];
  const bDigits = [];
  const ansDigits = [];
  for (let p = 0; p < maxDigits; p += 1) {
    aDigits.push(Math.floor(question.a / 10 ** p) % 10);
    bDigits.push(Math.floor(question.b / 10 ** p) % 10);
    ansDigits.push(Math.floor(question.answer / 10 ** p) % 10);
  }

  const carries = [];
  let carry = 0;
  for (let p = 0; p < maxDigits; p += 1) {
    const sum = aDigits[p] + bDigits[p] + carry;
    carries.push(sum >= 10);
    carry = sum >= 10 ? 1 : 0;
  }

  const headerCells = placeNames.slice(0, maxDigits).reverse()
    .map((name) => `<span class="eq-place-label">${name}</span>`).join("");

  const rowACells = aDigits.slice().reverse().map((d, i) => {
    const p = maxDigits - 1 - i;
    return `<div class="eq-cell ${placeClasses[p]}">${renderEquationBoxes(10, d, colorAs[p])}</div>`;
  }).join("");

  const rowBCells = bDigits.slice().reverse().map((d, i) => {
    const p = maxDigits - 1 - i;
    return `<div class="eq-cell ${placeClasses[p]}">${renderEquationBoxes(10, d, colorBs[p])}</div>`;
  }).join("");

  let carryAcc = 0;
  const resultCells = aDigits.slice().reverse().map((_, i) => {
    const p = maxDigits - 1 - i;
    const hasCarryFromRight = p > 0 && carries[p - 1];
    const hasCarryToLeft = carries[p];
    const aVal = aDigits[p] + (hasCarryFromRight ? 1 : 0);
    const bVal = bDigits[p];
    const placeDelay = p * 3500;
    const carryArriveDelay = hasCarryFromRight ? (p - 1) * 3500 + 2600 : 0;

    if (hasCarryToLeft) {
      return `<div class="eq-cell ${placeClasses[p]} eq-ones-result" style="--place-delay:${placeDelay}ms">
        ${renderAnimatedOnesBoxes(aVal, bVal, ansDigits[p], hasCarryFromRight, colorAs[p], colorBs[p], carryArriveDelay)}
      </div>`;
    }
    return `<div class="eq-cell ${placeClasses[p]} eq-ones-result" style="--place-delay:${placeDelay}ms">
      ${renderAnimatedNoCarry(aVal, bVal, hasCarryFromRight, colorAs[p], colorBs[p], carryArriveDelay)}
    </div>`;
  }).join("");

  const carryPlaces = carries.map((c, i) => c ? placeNames[i] : null).filter(Boolean);
  const stepsHtml = carryPlaces.map((name, i) => {
    const p = carries.indexOf(true, i > 0 ? carries.indexOf(true) + 1 : 0);
    return `<span>${i + 1}. ${name}: ${aDigits[carries.indexOf(true, i === 0 ? 0 : undefined)]} + ${bDigits[carries.indexOf(true, i === 0 ? 0 : undefined)]} = 10こ以上 → くり上げ</span>`;
  });

  const gridCols = `3.2rem repeat(${maxDigits}, minmax(0, 1fr))`;

  return `
    <div class="equation-demo addition-demo">
      <div class="eq-table" style="--eq-cols: ${maxDigits}">
        <div class="eq-header" style="grid-template-columns: ${gridCols}">
          <span class="eq-num-col"></span>
          ${headerCells}
        </div>
        <div class="eq-row" style="grid-template-columns: ${gridCols}">
          <span class="eq-num-col eq-number">${question.a}</span>
          ${rowACells}
        </div>
        <div class="eq-operator">＋</div>
        <div class="eq-row" style="grid-template-columns: ${gridCols}">
          <span class="eq-num-col eq-number">${question.b}</span>
          ${rowBCells}
        </div>
        <div class="eq-operator">=</div>
        <div class="eq-row eq-row-result" style="grid-template-columns: ${gridCols}">
          <span class="eq-num-col eq-number eq-number-final">${question.answer}</span>
          ${resultCells}
        </div>
      </div>
      <div class="demo-steps">
        ${carryPlaces.map((name) => `<span>${name}で10こ のまとまりを左の位へくり上げる</span>`).join("")}
        <span>答え: ${question.answer}</span>
      </div>
    </div>
  `;
}

function renderSubtractionBorrowDemo(question) {
  const maxDigits = Math.max(String(question.a).length, String(question.b).length);
  const placeNames = ["一の位", "十の位", "百の位"];
  const placeClasses = ["eq-ones-cell", "eq-tens-cell", "eq-hundreds-cell"];

  const aDigits = [];
  const bDigits = [];
  const ansDigits = [];
  for (let p = 0; p < maxDigits; p += 1) {
    aDigits.push(Math.floor(question.a / 10 ** p) % 10);
    bDigits.push(Math.floor(question.b / 10 ** p) % 10);
    ansDigits.push(Math.floor(question.answer / 10 ** p) % 10);
  }

  const borrows = [];
  let borrow = 0;
  for (let p = 0; p < maxDigits; p += 1) {
    const diff = aDigits[p] - borrow - bDigits[p];
    borrows.push(diff < 0);
    borrow = diff < 0 ? 1 : 0;
  }

  const gridCols = `3.2rem repeat(${maxDigits}, minmax(0, 1fr))`;
  const headerCells = placeNames.slice(0, maxDigits).reverse()
    .map((name) => `<span class="eq-place-label">${name}</span>`).join("");

  const rowACells = aDigits.slice().reverse().map((d, i) => {
    const p = maxDigits - 1 - i;
    const givesToRight = p > 0 && borrows[p - 1];
    const receivesFromLeft = borrows[p];
    if (givesToRight && receivesFromLeft) {
      return `<div class="eq-cell ${placeClasses[p]} eq-tens-borrow-src eq-sub-ones-result">
        ${renderEquationBoxesWithBorrow(10, d, "color-a")}
        ${renderSubARowOnesOnly()}
      </div>`;
    }
    if (givesToRight) {
      return `<div class="eq-cell ${placeClasses[p]} eq-tens-borrow-src">
        ${renderEquationBoxesWithBorrow(10, d, "color-a")}
      </div>`;
    }
    if (receivesFromLeft) {
      return `<div class="eq-cell ${placeClasses[p]} eq-sub-ones-result">
        ${renderSubARowOnes(d)}
      </div>`;
    }
    return `<div class="eq-cell ${placeClasses[p]}">
      ${renderEquationBoxes(10, d, "color-a")}
    </div>`;
  }).join("");

  const rowBCells = bDigits.slice().reverse().map((d, i) => {
    const p = maxDigits - 1 - i;
    return `<div class="eq-cell ${placeClasses[p]}">${renderEquationBoxes(10, d, "color-b")}</div>`;
  }).join("");

  const resultCells = aDigits.slice().reverse().map((_, i) => {
    const p = maxDigits - 1 - i;
    const receivesFromLeft = borrows[p];
    const givesToRight = p > 0 && borrows[p - 1];
    const aEffective = aDigits[p] - (givesToRight ? 1 : 0);

    if (receivesFromLeft) {
      return `<div class="eq-cell ${placeClasses[p]} eq-sub-ones-result">
        ${renderSubResultBoxes(aDigits[p], bDigits[p])}
      </div>`;
    }
    return `<div class="eq-cell ${placeClasses[p]}">
      ${renderSubResultTensBoxes(aEffective, bDigits[p])}
    </div>`;
  }).join("");

  const borrowPlaces = borrows.map((b, i) => b ? placeNames[i] : null).filter(Boolean);

  return `
    <div class="equation-demo subtraction-demo">
      <div class="eq-table" style="--eq-cols: ${maxDigits}">
        <div class="eq-header" style="grid-template-columns: ${gridCols}">
          <span class="eq-num-col"></span>
          ${headerCells}
        </div>
        <div class="eq-row" style="grid-template-columns: ${gridCols}">
          <span class="eq-num-col eq-number">${question.a}</span>
          ${rowACells}
        </div>
        <div class="eq-operator">ー</div>
        <div class="eq-row" style="grid-template-columns: ${gridCols}">
          <span class="eq-num-col eq-number">${question.b}</span>
          ${rowBCells}
        </div>
        <div class="eq-operator">=</div>
        <div class="eq-row eq-row-result" style="grid-template-columns: ${gridCols}">
          <span class="eq-num-col eq-number eq-number-final">${question.answer}</span>
          ${resultCells}
        </div>
      </div>
      <div class="demo-steps">
        ${borrowPlaces.map((name) => `<span>${name}で足りないので左の位から10こもらう</span>`).join("")}
        <span>答え: ${question.answer}</span>
      </div>
    </div>
  `;
}

function renderPlaceValueTable(question) {
  return `
    <div class="place-board">
      ${renderPlaceRow(question.a, "上の数")}
      ${renderPlaceRow(question.b, question.operation === "+" ? "たす数" : "ひく数")}
      ${renderPlaceRow(question.answer, "答え")}
    </div>
    <div class="block-legend">
      <span><i class="hundreds-swatch"></i>百の位</span>
      <span><i class="tens-swatch"></i>十の位</span>
      <span><i class="ones-swatch"></i>一の位</span>
    </div>
  `;
}

function renderEquationBoxes(total, filled, colorClass) {
  return `<div class="eq-boxes">${Array.from({ length: total }, (_, i) =>
    `<i class="eq-box ${i < filled ? colorClass : "eq-box-empty"}"></i>`
  ).join("")}</div>`;
}

function renderEquationBoxesWithCarry(total, filled, colorClass) {
  return `<div class="eq-boxes">${Array.from({ length: total }, (_, i) => {
    if (i < filled) return `<i class="eq-box ${colorClass}"></i>`;
    if (i === filled) return `<i class="eq-box ${colorClass} eq-carry-land"></i>`;
    return `<i class="eq-box eq-box-empty"></i>`;
  }).join("")}</div>`;
}

function renderAnimatedNoCarry(aVal, bVal, hasCarryFromRight, colorA, colorB, carryArriveDelay) {
  const total = aVal + bVal;
  const boxes = [];
  let idx = 0;
  if (hasCarryFromRight) {
    boxes.push(`<i class="eq-box ${colorA} eq-carry-land-early" style="animation-delay:${carryArriveDelay}ms"></i>`);
  }
  const aCount = hasCarryFromRight ? aVal - 1 : aVal;
  for (let i = 0; i < aCount; i += 1) {
    boxes.push(`<i class="eq-box ${colorA} eq-carry-slide" style="--i:${idx}"></i>`);
    idx += 1;
  }
  for (let i = 0; i < bVal; i += 1) {
    boxes.push(`<i class="eq-box ${colorB} eq-carry-slide" style="--i:${idx}"></i>`);
    idx += 1;
  }
  for (let i = total; i < 10; i += 1) {
    boxes.push(`<i class="eq-box eq-box-empty eq-empty-appear" style="--i:${i}"></i>`);
  }
  return `<div class="eq-remain-row">${boxes.join("")}</div>`;
}

function renderEquationLooseBoxes(count, colorClass) {
  if (count === 0) return "";
  return `<div class="eq-loose">${Array.from({ length: count }, () =>
    `<i class="eq-box ${colorClass}"></i>`
  ).join("")}</div>`;
}

function renderAnimatedOnesBoxes(aOnes, bOnes, resultOnes, hasCarryFromRight, colorA, colorB, carryArriveDelay) {
  const carryBoxes = [];
  const remainBoxes = [];
  let idx = 0;
  if (hasCarryFromRight) {
    carryBoxes.push(`<i class="eq-box ${colorA} eq-carry-land-early" style="animation-delay:${carryArriveDelay}ms"></i>`);
    idx += 1;
  }
  const aCount = hasCarryFromRight ? aOnes - 1 : aOnes;
  for (let i = 0; i < aCount; i += 1) {
    if (idx < 10) {
      carryBoxes.push(`<i class="eq-box ${colorA} eq-carry-slide" style="--i:${idx}"></i>`);
    } else {
      remainBoxes.push(`<i class="eq-box ${colorA} eq-remain" style="--i:${idx - 10}"></i>`);
    }
    idx += 1;
  }
  for (let i = 0; i < bOnes; i += 1) {
    if (idx < 10) {
      carryBoxes.push(`<i class="eq-box ${colorB} eq-carry-slide" style="--i:${idx}"></i>`);
    } else {
      remainBoxes.push(`<i class="eq-box ${colorB} eq-remain" style="--i:${idx - 10}"></i>`);
    }
    idx += 1;
  }
  const remainCount = remainBoxes.length;
  for (let i = remainCount; i < 10; i += 1) {
    remainBoxes.push(`<i class="eq-box eq-box-empty eq-empty-appear" style="--i:${i}"></i>`);
  }
  return `
    <div class="eq-carry-row">${carryBoxes.join("")}</div>
    <div class="eq-remain-row">${remainBoxes.join("")}</div>
  `;
}

function renderSubARowOnes(onesBefore) {
  const onesRow = [];
  for (let i = 0; i < 10; i += 1) {
    if (i < onesBefore) {
      onesRow.push(`<i class="eq-box color-a"></i>`);
    } else {
      onesRow.push(`<i class="eq-box eq-box-empty"></i>`);
    }
  }
  const borrowRow = [];
  for (let i = 0; i < 10; i += 1) {
    borrowRow.push(`<i class="eq-box color-a eq-borrow-slide-in" style="--i:${i}"></i>`);
  }
  return `
    <div class="eq-sub-ones-row">${onesRow.join("")}</div>
    <div class="eq-borrow-in-row">${borrowRow.join("")}</div>
  `;
}

function renderSubARowOnesOnly() {
  const borrowRow = [];
  for (let i = 0; i < 10; i += 1) {
    borrowRow.push(`<i class="eq-box color-a eq-borrow-slide-in" style="--i:${i}"></i>`);
  }
  return `<div class="eq-borrow-in-row">${borrowRow.join("")}</div>`;
}

function renderSubResultTensBoxes(tensAfterBorrow, bTens) {
  const resultTens = tensAfterBorrow - bTens;
  const boxes = [];
  for (let i = 0; i < 10; i += 1) {
    if (i < resultTens) {
      boxes.push(`<i class="eq-box color-a eq-sub-result-stay" style="--i:${i}"></i>`);
    } else if (i < tensAfterBorrow) {
      boxes.push(`<i class="eq-box color-a eq-sub-remove-tens" style="--r:${i - resultTens}"></i>`);
    } else {
      boxes.push(`<i class="eq-box eq-box-empty"></i>`);
    }
  }
  return `<div class="eq-boxes">${boxes.join("")}</div>`;
}

function renderSubResultBoxes(onesBefore, subtractOnes) {
  const total = onesBefore + 10;
  const resultOnes = total - subtractOnes;
  const removeFromOnes = Math.min(onesBefore, subtractOnes);
  const removeFromBorrow = subtractOnes - removeFromOnes;
  const onesRow = [];
  for (let i = 0; i < 10; i += 1) {
    if (i < onesBefore - removeFromOnes) {
      onesRow.push(`<i class="eq-box color-a eq-sub-result-stay" style="--i:${i}"></i>`);
    } else if (i < onesBefore) {
      onesRow.push(`<i class="eq-box color-a eq-sub-remove" style="--r:${i - (onesBefore - removeFromOnes) + removeFromBorrow}"></i>`);
    } else {
      onesRow.push(`<i class="eq-box eq-box-empty"></i>`);
    }
  }
  const borrowRow = [];
  for (let i = 0; i < 10; i += 1) {
    if (i < 10 - removeFromBorrow) {
      borrowRow.push(`<i class="eq-box color-a eq-sub-result-stay" style="--i:${i}"></i>`);
    } else {
      borrowRow.push(`<i class="eq-box color-a eq-sub-remove" style="--r:${i - (10 - removeFromBorrow)}"></i>`);
    }
  }
  return `
    <div class="eq-sub-ones-row">${borrowRow.join("")}</div>
    <div class="eq-sub-ones-row">${onesRow.join("")}</div>
  `;
}

function renderEquationBoxesWithBorrow(total, filled, colorClass) {
  return `<div class="eq-boxes">${Array.from({ length: total }, (_, i) => {
    if (i < filled - 1) return `<i class="eq-box ${colorClass}"></i>`;
    if (i === filled - 1) return `<i class="eq-box ${colorClass} eq-borrow-leave"></i>`;
    return `<i class="eq-box eq-box-empty"></i>`;
  }).join("")}</div>`;
}

function renderTenBlocks(count) {
  if (count === 0) return "";
  return Array.from({ length: count }, () => '<i class="ten-block"></i>').join("");
}

function renderFinalTenBlocks(carryTens, totalTens) {
  const count = Math.max(0, totalTens - carryTens);
  return Array.from({ length: carryTens }, () => '<i class="ten-block final-carry-ten"></i>').join("")
    + Array.from({ length: count }, () => '<i class="ten-block final-existing-ten"></i>').join("");
}

function renderVerticalNumberRow(label, value, rowType) {
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `
    <div class="flow-row ${rowType}-row">
      <span class="flow-label">${label}</span>
      <div class="flow-cell tens-cell">${renderTenBlocks(tens)}</div>
      <div class="flow-cell ones-cell">${renderUnitBlocks(ones, rowType)}</div>
    </div>
  `;
}

function renderUnitBlocks(count, type) {
  return Array.from({ length: count }, (_, index) => `<i class="unit-block ${type}" style="--i:${index}"></i>`).join("");
}

function renderBorrowedUnits(count) {
  return Array.from(
    { length: count },
    (_, index) => `<i class="unit-block borrowed" style="--i:${index}"></i>`,
  ).join("");
}

function renderGroupedCarryUnits(count) {
  return Array.from(
    { length: count },
    (_, index) => `<i class="unit-block carry-piece" style="--i:${index}"></i>`,
  ).join("");
}

function renderRemovedUnits(count) {
  return Array.from(
    { length: count },
    (_, index) => `<i class="unit-block removed" style="--i:${index}"></i>`,
  ).join("");
}

function renderMovingCarryGroup() {
  return '<span class="carry-group" aria-hidden="true">10こ</span>';
}

function buildHint(question) {
  if (question.operation === "×") {
    return { message: `${question.a}こずつの まとまりが ${question.b}くみ。${question.a}を ${question.b}回たしてみよう。` };
  }
  if (question.operation === "+") {
    const carryPlaces = carryPlaceLabels(question.a, question.b);
    if (carryPlaces.length > 0) {
      return { message: `${carryPlaces.join("と")}で10のまとまりを作ろう。くり上がりを忘れずに。` };
    }
    return { message: "位をそろえて、同じ色どうしをたしてみよう。" };
  }

  const borrowPlaces = borrowPlaceLabels(question.a, question.b);
  if (borrowPlaces.length > 0) {
    return { message: `${borrowPlaces.join("と")}で足りない時は、左の位から10をもらおう。` };
  }
  return { message: "位をそろえて、同じ色どうしをひいてみよう。" };
}

function carryPlaceLabels(a, b) {
  const labels = [];
  const placeLabels = ["一の位", "十の位", "百の位"];
  for (let i = 0; i < 3; i += 1) {
    if (Math.floor(a / 10 ** i) % 10 + (Math.floor(b / 10 ** i) % 10) >= 10) {
      labels.push(placeLabels[i]);
    }
  }
  return labels;
}

function borrowPlaceLabels(a, b) {
  const labels = [];
  const placeLabels = ["一の位", "十の位", "百の位"];
  for (let i = 0; i < 3; i += 1) {
    if (Math.floor(a / 10 ** i) % 10 < (Math.floor(b / 10 ** i) % 10)) {
      labels.push(placeLabels[i]);
    }
  }
  return labels;
}

function renderPlaceRow(value, label) {
  const digits = splitDigits(value);
  return `
    <div class="place-row">
      <span class="place-label">${label}</span>
      ${renderPlace("hundreds", "百", digits.hundreds)}
      ${renderPlace("tens", "十", digits.tens)}
      ${renderPlace("ones", "一", digits.ones)}
    </div>
  `;
}

function renderPlace(type, label, count) {
  return `
    <div class="place-cell ${type}">
      <strong>${label}</strong>
      <div class="blocks">${renderBlocks(type, count)}</div>
      <span>${count}</span>
    </div>
  `;
}

function renderBlocks(type, count) {
  if (count === 0) return '<i class="empty-block"></i>';
  return Array.from({ length: count }, () => `<i class="math-block ${type}"></i>`).join("");
}

function splitDigits(value) {
  return {
    hundreds: Math.floor(value / 100) % 10,
    tens: Math.floor(value / 10) % 10,
    ones: value % 10,
  };
}

function finishQuiz() {
  if (state.resultStats) return;
  if (state.mode === "kanji" && !kanjiProgress().session) return;
  clearInterval(state.timer);
  const seconds = Math.max(1, Math.round(state.elapsedMs / 1000));
  const score = state.answers.filter((answer) => answer.correct).length;
  const previous = bestRecord(state.currentLevel.id, state.mode, state.data.currentPlayerId);
  const isNewRecord = !previous || score > previous.score || (score === previous.score && seconds < previous.seconds);
  const record = {
    id: createId(),
    playerId: state.data.currentPlayerId,
    playerName: currentPlayer().name,
    levelId: state.currentLevel.id,
    mode: state.mode,
    questionCount: quizQuestionCount(),
    score,
    seconds,
    createdAt: new Date().toISOString(),
  };
  state.data.records.push(record);
  if (state.mode === "kanji") kanjiProgress().session = null;
  saveData();
  renderLevels();
  state.resultStats = { score, seconds, isNewRecord };
  renderResult(score, seconds, isNewRecord);
  if (isNewRecord) celebrate();
  showScreen("result");
}

function resetVisionBoard() {
  clearInterval(state.visionTimer);
  state.visionNumbers = shuffle(Array.from({ length: 25 }, (_, index) => index + 1));
  state.visionNext = 1;
  state.visionStartedAt = 0;
  state.visionElapsedMs = 0;
  state.visionRunning = false;
  els.startVisionButton.disabled = false;
  els.startVisionButton.textContent = "スタート";
  els.resetVisionButton.disabled = false;
  renderVisionLabels();
  renderVisionBoard();
  renderVisionIntro();
}

function startVision() {
  state.visionNumbers = shuffle(Array.from({ length: 25 }, (_, index) => index + 1));
  state.visionNext = 1;
  state.visionStartedAt = performance.now();
  state.visionElapsedMs = 0;
  state.visionRunning = true;
  els.startVisionButton.disabled = true;
  els.startVisionButton.textContent = "チャレンジ中";
  els.resetVisionButton.disabled = true;
  renderVisionLabels();
  renderVisionBoard();
  updateVisionTimer();
  clearInterval(state.visionTimer);
  state.visionTimer = setInterval(updateVisionTimer, 100);
}

function renderVisionBoard() {
  els.visionBoard.innerHTML = "";
  state.visionNumbers.forEach((number) => {
    const button = document.createElement("button");
    button.className = "vision-cell";
    button.type = "button";
    button.textContent = state.visionRunning || number < state.visionNext ? number : "";
    button.dataset.number = String(number);
    button.disabled = !state.visionRunning;
    button.setAttribute("aria-label", `${number}`);
    if (!state.visionRunning) button.classList.add("hidden-number");
    if (number < state.visionNext) button.classList.add("done");
    button.addEventListener("click", () => pressVisionNumber(number, button));
    els.visionBoard.append(button);
  });
}

function pressVisionNumber(number, button) {
  if (!state.visionRunning) return;
  if (number !== state.visionNext) {
    button.classList.remove("miss");
    void button.offsetWidth;
    button.classList.add("miss");
    playWrongSound();
    return;
  }

  button.classList.add("done");
  playCorrectSound();
  state.visionNext += 1;
  if (state.visionNext > 25) {
    finishVision();
    return;
  }
  renderVisionLabels();
  renderVisionBoard();
}

function finishVision() {
  clearInterval(state.visionTimer);
  state.visionElapsedMs = performance.now() - state.visionStartedAt;
  state.visionRunning = false;
  const seconds = Math.max(0.1, Math.round(state.visionElapsedMs / 100) / 10);
  const previous = bestVisionRecord(state.data.currentPlayerId);
  const isNewRecord = !previous || seconds < previous.seconds;
  const record = {
    id: createId(),
    playerId: state.data.currentPlayerId,
    playerName: currentPlayer().name,
    levelId: "vision-grid",
    mode: "vision",
    score: 25,
    seconds,
    createdAt: new Date().toISOString(),
  };
  state.data.records.push(record);
  saveData();
  els.startVisionButton.disabled = false;
  els.startVisionButton.textContent = "もういちど";
  els.resetVisionButton.disabled = false;
  renderVisionLabels();
  renderVisionBoard();
  renderVisionResult(seconds, isNewRecord, previous);
  renderRanking();
  if (isNewRecord) celebrate();
}

function renderVisionLabels() {
  const player = currentPlayer();
  const best = bestVisionRecord(state.data.currentPlayerId);
  els.visionPlayerLabel.textContent = `${player ? player.name : ""} / ベスト ${best ? formatSeconds(best.seconds) : "まだ記録なし"}`;
  updateVisionTimer();
}

function renderVisionIntro() {
  const best = bestVisionRecord(state.data.currentPlayerId);
  els.visionResultPanel.innerHTML = `
    <h3>${best ? "ベストタイム" : "あそび方"}</h3>
    <p>${
      best
        ? `${currentPlayer().name}のベストは ${formatSeconds(best.seconds)} です。まん中あたりを見ながら数字を探してみよう。`
        : "まん中あたりを見ながら、1から25まで順番に押します。押し間違えても続けられます。"
    }</p>
  `;
}

function renderVisionResult(seconds, isNewRecord, previous) {
  els.visionResultPanel.innerHTML = `
    <h3>${isNewRecord ? "New Record!" : "ゴール！"}</h3>
    <p>${formatSeconds(seconds)}でクリア。${isNewRecord ? "自分のベストを更新しました。" : `ベストは ${formatSeconds(previous.seconds)} です。`}</p>
  `;
}

function updateVisionTimer() {
  const elapsed = state.visionRunning ? performance.now() - state.visionStartedAt : state.visionElapsedMs;
  els.visionTimerDisplay.textContent = formatSeconds(Math.round(elapsed / 100) / 10);
}

function resetReactionGame() {
  clearTimeout(state.reactionTimer);
  state.reactionRound = 0;
  state.reactionTotalMs = 0;
  state.reactionLitIndex = -1;
  state.reactionCueAt = 0;
  state.reactionRunning = false;
  state.reactionWaiting = false;
  els.startReactionButton.disabled = false;
  els.startReactionButton.textContent = "スタート";
  els.resetReactionButton.disabled = false;
  renderReactionLabels();
  renderReactionBoard();
  renderReactionIntro();
}

function startReactionGame() {
  clearTimeout(state.reactionTimer);
  state.reactionRound = 0;
  state.reactionTotalMs = 0;
  state.reactionLitIndex = -1;
  state.reactionCueAt = 0;
  state.reactionRunning = true;
  state.reactionWaiting = false;
  els.startReactionButton.disabled = true;
  els.startReactionButton.textContent = "チャレンジ中";
  els.resetReactionButton.disabled = false;
  renderReactionLabels();
  renderReactionBoard();
  queueReactionCue();
}

function queueReactionCue() {
  if (!state.reactionRunning) return;
  state.reactionWaiting = true;
  state.reactionLitIndex = -1;
  renderReactionBoard();
  const delay = rand(650, 1450);
  state.reactionTimer = setTimeout(showReactionCue, delay);
}

function showReactionCue() {
  if (!state.reactionRunning) return;
  state.reactionWaiting = false;
  state.reactionLitIndex = rand(0, REACTION_CELL_COUNT - 1);
  state.reactionCueAt = performance.now();
  renderReactionLabels();
  renderReactionBoard();
  playCorrectSound();
}

function renderReactionBoard() {
  els.reactionBoard.innerHTML = "";
  for (let index = 0; index < REACTION_CELL_COUNT; index += 1) {
    const button = document.createElement("button");
    button.className = "reaction-cell";
    button.type = "button";
    button.dataset.index = String(index);
    button.disabled = !state.reactionRunning;
    button.setAttribute("aria-label", `マス ${index + 1}`);
    if (state.reactionLitIndex === index) button.classList.add("lit");
    button.addEventListener("click", () => pressReactionCell(index, button));
    els.reactionBoard.append(button);
  }
}

function pressReactionCell(index, button) {
  if (!state.reactionRunning) return;
  if (state.reactionWaiting || state.reactionLitIndex === -1 || index !== state.reactionLitIndex) {
    button.classList.remove("miss");
    void button.offsetWidth;
    button.classList.add("miss");
    playWrongSound();
    return;
  }

  const reactionMs = performance.now() - state.reactionCueAt;
  state.reactionTotalMs += reactionMs;
  state.reactionRound += 1;
  state.reactionLitIndex = -1;
  renderReactionLabels();
  renderReactionBoard();
  if (state.reactionRound >= REACTION_ROUNDS) {
    finishReactionGame();
  } else {
    queueReactionCue();
  }
}

function finishReactionGame() {
  clearTimeout(state.reactionTimer);
  state.reactionRunning = false;
  state.reactionWaiting = false;
  const averageSeconds = Math.max(0.1, Math.round((state.reactionTotalMs / REACTION_ROUNDS) / 100) / 10);
  const previous = bestReactionRecord(state.data.currentPlayerId);
  const isNewRecord = !previous || averageSeconds < previous.seconds;
  const record = {
    id: createId(),
    playerId: state.data.currentPlayerId,
    playerName: currentPlayer().name,
    levelId: "reaction-tap",
    mode: "reaction",
    score: REACTION_ROUNDS,
    seconds: averageSeconds,
    createdAt: new Date().toISOString(),
  };
  state.data.records.push(record);
  saveData();
  els.startReactionButton.disabled = false;
  els.startReactionButton.textContent = "もういちど";
  renderReactionLabels();
  renderReactionBoard();
  renderReactionResult(averageSeconds, isNewRecord, previous);
  renderRanking();
  if (isNewRecord) celebrate();
}

function renderReactionLabels() {
  const player = currentPlayer();
  const best = bestReactionRecord(state.data.currentPlayerId);
  els.reactionPlayerLabel.textContent = `${player ? player.name : ""} / ベスト ${best ? formatSeconds(best.seconds) : "まだ記録なし"}`;
  els.reactionRoundLabel.textContent = `${state.reactionRound} / ${REACTION_ROUNDS}`;
  const average = state.reactionRound > 0 ? state.reactionTotalMs / state.reactionRound / 1000 : 0;
  els.reactionTimerDisplay.textContent = `平均 ${formatSeconds(Math.round(average * 10) / 10)}`;
}

function renderReactionIntro() {
  const best = bestReactionRecord(state.data.currentPlayerId);
  els.reactionResultPanel.innerHTML = `
    <h3>${best ? "ベストタイム" : "あそび方"}</h3>
    <p>${
      best
        ? `${currentPlayer().name}のベスト平均は ${formatSeconds(best.seconds)} です。光ったマスだけをすばやく押そう。`
        : "光ったマスをできるだけ早く押します。10回の平均タイムを記録します。"
    }</p>
  `;
}

function renderReactionResult(seconds, isNewRecord, previous) {
  els.reactionResultPanel.innerHTML = `
    <h3>${isNewRecord ? "New Record!" : "ゴール！"}</h3>
    <p>平均 ${formatSeconds(seconds)}。${isNewRecord ? "自分のベストを更新しました。" : `ベスト平均は ${formatSeconds(previous.seconds)} です。`}</p>
  `;
}

function resetSequenceGame() {
  clearTimeout(state.sequenceTimer);
  state.sequencePattern = [];
  state.sequenceInputIndex = 0;
  state.sequenceLength = SEQUENCE_START_LENGTH;
  state.sequenceBestLength = 0;
  state.sequenceLitIndex = -1;
  state.sequenceRunning = false;
  state.sequenceShowing = false;
  els.startSequenceButton.disabled = false;
  els.startSequenceButton.textContent = "スタート";
  els.resetSequenceButton.disabled = false;
  renderSequenceLabels();
  renderSequenceBoard();
  renderSequenceIntro();
}

function startSequenceGame() {
  clearTimeout(state.sequenceTimer);
  state.sequenceLength = SEQUENCE_START_LENGTH;
  state.sequenceBestLength = 0;
  state.sequenceRunning = true;
  els.startSequenceButton.disabled = true;
  els.startSequenceButton.textContent = "チャレンジ中";
  nextSequenceRound();
}

function nextSequenceRound() {
  state.sequencePattern = [];
  for (let i = 0; i < state.sequenceLength; i += 1) {
    let next = rand(0, SEQUENCE_CELL_COUNT - 1);
    while (next === state.sequencePattern[i - 1]) {
      next = rand(0, SEQUENCE_CELL_COUNT - 1);
    }
    state.sequencePattern.push(next);
  }
  state.sequenceInputIndex = 0;
  state.sequenceShowing = true;
  state.sequenceLitIndex = -1;
  renderSequenceLabels();
  renderSequenceBoard();
  showSequenceStep(0);
}

function showSequenceStep(stepIndex) {
  if (!state.sequenceRunning) return;
  if (stepIndex >= state.sequencePattern.length) {
    state.sequenceLitIndex = -1;
    state.sequenceShowing = false;
    renderSequenceLabels();
    renderSequenceBoard();
    return;
  }

  state.sequenceLitIndex = state.sequencePattern[stepIndex];
  renderSequenceBoard();
  state.sequenceTimer = setTimeout(() => {
    state.sequenceLitIndex = -1;
    renderSequenceBoard();
    state.sequenceTimer = setTimeout(() => showSequenceStep(stepIndex + 1), 170);
  }, 520);
}

function renderSequenceBoard() {
  els.sequenceBoard.innerHTML = "";
  for (let index = 0; index < SEQUENCE_CELL_COUNT; index += 1) {
    const button = document.createElement("button");
    button.className = "memory-cell";
    button.type = "button";
    button.dataset.index = String(index);
    button.disabled = !state.sequenceRunning || state.sequenceShowing;
    button.setAttribute("aria-label", `マス ${index + 1}`);
    if (state.sequenceLitIndex === index) button.classList.add("lit");
    button.addEventListener("click", () => pressSequenceCell(index, button));
    els.sequenceBoard.append(button);
  }
}

function pressSequenceCell(index, button) {
  if (!state.sequenceRunning || state.sequenceShowing) return;
  if (index !== state.sequencePattern[state.sequenceInputIndex]) {
    button.classList.add("miss");
    playWrongSound();
    finishSequenceGame(false);
    return;
  }

  button.classList.add("done");
  playCorrectSound();
  state.sequenceInputIndex += 1;
  if (state.sequenceInputIndex < state.sequencePattern.length) {
    return;
  }

  state.sequenceBestLength = Math.max(state.sequenceBestLength, state.sequenceLength);
  if (state.sequenceLength >= SEQUENCE_MAX_LENGTH) {
    finishSequenceGame(true);
    return;
  }

  state.sequenceLength += 1;
  renderSequenceLabels();
  els.sequenceResultPanel.innerHTML = "<h3>いいね！</h3><p>次は少し長い順番です。</p>";
  state.sequenceTimer = setTimeout(nextSequenceRound, 850);
}

function finishSequenceGame(clearedMax) {
  clearTimeout(state.sequenceTimer);
  state.sequenceRunning = false;
  state.sequenceShowing = false;
  state.sequenceLitIndex = -1;
  const score = state.sequenceBestLength;
  const previous = bestSequenceRecord(state.data.currentPlayerId);
  const isNewRecord = !previous || score > previous.score;
  const record = {
    id: createId(),
    playerId: state.data.currentPlayerId,
    playerName: currentPlayer().name,
    levelId: "sequence-memory",
    mode: "sequence",
    score,
    seconds: 0,
    createdAt: new Date().toISOString(),
  };
  if (score > 0) {
    state.data.records.push(record);
    saveData();
  }
  els.startSequenceButton.disabled = false;
  els.startSequenceButton.textContent = "もういちど";
  renderSequenceLabels();
  renderSequenceBoard();
  renderSequenceResult(score, isNewRecord, previous, clearedMax);
  renderRanking();
  if (score > 0 && isNewRecord) celebrate();
}

function renderSequenceLabels() {
  const player = currentPlayer();
  const best = bestSequenceRecord(state.data.currentPlayerId);
  els.sequencePlayerLabel.textContent = `${player ? player.name : ""} / ベスト ${best ? `${best.score}こ` : "まだ記録なし"}`;
  els.sequenceLevelLabel.textContent = `${state.sequenceLength}こ`;
  els.sequenceStatusLabel.textContent = state.sequenceShowing ? "見て覚える" : state.sequenceRunning ? "順番に押す" : "スタート前";
}

function renderSequenceIntro() {
  const best = bestSequenceRecord(state.data.currentPlayerId);
  els.sequenceResultPanel.innerHTML = `
    <h3>${best ? "ベスト" : "あそび方"}</h3>
    <p>${best ? `${currentPlayer().name}のベストは ${best.score}こ です。` : "光った順番を覚えて、同じ順番で押します。正解すると次は少し長くなります。"}</p>
  `;
}

function renderSequenceResult(score, isNewRecord, previous, clearedMax) {
  const title = isNewRecord && score > 0 ? "New Record!" : clearedMax ? "クリア！" : "そこまで！";
  const detail = score > 0
    ? `${score}こまで覚えました。${isNewRecord ? "自分のベストを更新しました。" : previous ? `ベストは ${previous.score}こ です。` : ""}`
    : "まずは3この順番から、もう一度やってみよう。";
  els.sequenceResultPanel.innerHTML = `<h3>${title}</h3><p>${detail}</p>`;
}

function resetFlashGame() {
  clearTimeout(state.flashTimer);
  state.flashRound = 0;
  state.flashScore = 0;
  state.flashTargets = [];
  state.flashInputNumber = 1;
  state.flashShowing = false;
  state.flashRunning = false;
  els.startFlashButton.disabled = false;
  els.startFlashButton.textContent = "スタート";
  els.resetFlashButton.disabled = false;
  renderFlashLabels();
  renderFlashBoard();
  renderFlashIntro();
}

function startFlashGame() {
  clearTimeout(state.flashTimer);
  state.flashRound = 0;
  state.flashScore = 0;
  state.flashRunning = true;
  els.startFlashButton.disabled = true;
  els.startFlashButton.textContent = "チャレンジ中";
  nextFlashRound();
}

function nextFlashRound() {
  state.flashRound += 1;
  state.flashInputNumber = 1;
  const count = Math.min(3 + state.flashRound, FLASH_CELL_COUNT);
  const cells = shuffle(Array.from({ length: FLASH_CELL_COUNT }, (_, index) => index)).slice(0, count);
  state.flashTargets = cells.map((cell, index) => ({ cell, number: index + 1 }));
  state.flashShowing = true;
  renderFlashLabels();
  renderFlashBoard();
  state.flashTimer = setTimeout(() => {
    state.flashShowing = false;
    renderFlashLabels();
    renderFlashBoard();
  }, state.flashLevel.revealMs);
}

function renderFlashBoard() {
  els.flashBoard.innerHTML = "";
  for (let index = 0; index < FLASH_CELL_COUNT; index += 1) {
    const target = state.flashTargets.find((item) => item.cell === index);
    const button = document.createElement("button");
    button.className = "memory-cell flash-cell";
    button.type = "button";
    button.dataset.index = String(index);
    button.disabled = !state.flashRunning || state.flashShowing;
    button.setAttribute("aria-label", `マス ${index + 1}`);
    if (target && state.flashShowing) {
      button.textContent = target.number;
      button.classList.add("flash-show");
    }
    if (target && target.number < state.flashInputNumber && !state.flashShowing) button.classList.add("done");
    button.addEventListener("click", () => pressFlashCell(index, button));
    els.flashBoard.append(button);
  }
}

function pressFlashCell(index, button) {
  if (!state.flashRunning || state.flashShowing) return;
  const target = state.flashTargets.find((item) => item.number === state.flashInputNumber);
  if (!target || target.cell !== index) {
    button.classList.add("miss");
    playWrongSound();
    finishFlashGame();
    return;
  }

  button.classList.add("done");
  playCorrectSound();
  state.flashInputNumber += 1;
  if (state.flashInputNumber <= state.flashTargets.length) {
    renderFlashLabels();
    renderFlashBoard();
    return;
  }

  state.flashScore += 1;
  if (state.flashRound >= FLASH_ROUNDS) {
    finishFlashGame();
  } else {
    els.flashResultPanel.innerHTML = "<h3>正解！</h3><p>次は数字が少し増えます。</p>";
    state.flashTimer = setTimeout(nextFlashRound, 850);
  }
}

function finishFlashGame() {
  clearTimeout(state.flashTimer);
  state.flashRunning = false;
  state.flashShowing = false;
  const previous = bestFlashRecord(state.data.currentPlayerId);
  const isNewRecord = !previous || state.flashScore > previous.score;
  const record = {
    id: createId(),
    playerId: state.data.currentPlayerId,
    playerName: currentPlayer().name,
    levelId: flashLevelRecordId(state.flashLevel.id),
    mode: "flash",
    score: state.flashScore,
    seconds: 0,
    createdAt: new Date().toISOString(),
  };
  if (state.flashScore > 0) {
    state.data.records.push(record);
    saveData();
  }
  els.startFlashButton.disabled = false;
  els.startFlashButton.textContent = "もういちど";
  renderFlashLabels();
  renderFlashBoard();
  renderFlashResult(state.flashScore, isNewRecord, previous);
  renderRanking();
  if (state.flashScore > 0 && isNewRecord) celebrate();
}

function renderFlashLabels() {
  const player = currentPlayer();
  const best = bestFlashRecord(state.data.currentPlayerId);
  els.flashPlayerLabel.textContent = `${player ? player.name : ""} / ${state.flashLevel.label} / ベスト ${best ? `${best.score}/${FLASH_ROUNDS}` : "まだ記録なし"}`;
  els.flashRoundLabel.textContent = `${state.flashRound} / ${FLASH_ROUNDS}`;
  els.flashStatusLabel.textContent = state.flashShowing ? "見て覚える" : state.flashRunning ? `${state.flashInputNumber}から押す` : "スタート前";
}

function renderFlashIntro() {
  const best = bestFlashRecord(state.data.currentPlayerId);
  els.flashResultPanel.innerHTML = `
    <h3>${best ? `${state.flashLevel.label}のベスト` : "あそび方"}</h3>
    <p>${best ? `${currentPlayer().name}の${state.flashLevel.label}ベストは ${best.score}/${FLASH_ROUNDS} です。` : "数字が一瞬だけ出ます。消えたあと、1から順番に場所を押します。中級・上級は表示時間が短くなります。"}</p>
  `;
}

function renderFlashResult(score, isNewRecord, previous) {
  els.flashResultPanel.innerHTML = `
    <h3>${isNewRecord ? "New Record!" : "おしまい！"}</h3>
    <p>${score}/${FLASH_ROUNDS} 正解。${isNewRecord ? "自分のベストを更新しました。" : previous ? `ベストは ${previous.score}/${FLASH_ROUNDS} です。` : ""}</p>
  `;
}

function renderResult(score, seconds, isNewRecord) {
  els.resultPlayer.textContent = `${currentPlayer().name} / ${state.currentLevel.title} / ${modeLabel(state.mode)}`;
  els.resultTitle.textContent = isNewRecord ? "New Record!" : "できた！";
  const isKanji = state.mode === "kanji";
  const time = isKanji ? `${seconds}びょう` : formatTime(seconds);
  const message = isKanji ? (isNewRecord ? "じぶんの ベスト！ よく がんばったね。" : "20もん よく がんばったね。") : resultMessage(score, isNewRecord);
  els.resultTitle.textContent = isKanji && isNewRecord ? "じぶんの ベスト！" : els.resultTitle.textContent;
  els.resultSummary.textContent = `${score} / ${quizQuestionCount()} せいかい・${time}。${message}${isKanji ? ` ${kanjiProgressLabel()}${kanjiProgress().completed === 80 ? "。80字 ひとまわり！" : ""}` : ""}`;

  const misses = state.answers.filter((answer) => !answer.correct);
  els.reviewMistakesButton.hidden = misses.length === 0;
  els.reviewMistakesButton.textContent = state.reviewCompleted ? "もういちど ふくしゅう" : `まちがえた ${misses.length}もんを もういちど`;
  if (state.reviewCompleted) els.resultSummary.textContent += ` ふくしゅう ${misses.length}もん、ぜんぶ できたね！`;
  if (misses.length === 0) {
    els.reviewPanel.innerHTML = isKanji ? "<h3>みなおし</h3><p>ぜんぶ せいかい！ はなまるだね。</p>" : "<h3>見直し</h3><p>ぜんぶ正解。今日はここで終わっても花丸です。</p>";
    return;
  }
  const items = misses
    .map(
      (item) =>
        state.mode === "kanji"
          ? `<li>${item.sentence.replace("{}", `<ruby>${item.answer}<rt>${item.reading}</rt></ruby>`)}（えらんだ かん字：${item.userAnswer}）</li>`
          : `<li>${item.a} ${item.operation} ${item.b} = ${item.answer}（答えた数: ${item.userAnswer}）</li>`,
    )
    .join("");
  els.reviewPanel.innerHTML = `<h3>${isKanji ? "みなおし" : "見直し"}</h3><ul>${items}</ul>`;
}

function resultMessage(score, isNewRecord) {
  if (isNewRecord) return "自分のベストをこえました。すばらしい！";
  if (score === 10) return "正確さはばっちり。次は落ち着いた速さに挑戦。";
  if (score >= 7) return "もう少しで満点。まちがい直しが力になります。";
  return "最後までやり切ったことが今日の大事な記録です。";
}

function bestRecord(levelId, mode, playerId) {
  return state.data.records
    .filter((record) => record.levelId === levelId && record.mode === mode && record.playerId === playerId)
    .sort(compareRecords)[0];
}

function bestVisionRecord(playerId) {
  return state.data.records
    .filter((record) => record.levelId === "vision-grid" && record.mode === "vision" && record.playerId === playerId)
    .sort((a, b) => a.seconds - b.seconds)[0];
}

function bestReactionRecord(playerId) {
  return state.data.records
    .filter((record) => record.levelId === "reaction-tap" && record.mode === "reaction" && record.playerId === playerId)
    .sort((a, b) => a.seconds - b.seconds)[0];
}

function bestSequenceRecord(playerId) {
  return state.data.records
    .filter((record) => record.levelId === "sequence-memory" && record.mode === "sequence" && record.playerId === playerId)
    .sort(compareScoreRecords)[0];
}

function bestFlashRecord(playerId) {
  return state.data.records
    .filter((record) => record.levelId === flashLevelRecordId(state.flashLevel.id) && record.mode === "flash" && record.playerId === playerId)
    .sort(compareScoreRecords)[0];
}

function flashLevelRecordId(levelId) {
  return `flash-memory-${levelId}`;
}

function compareRecords(a, b) {
  if (b.score !== a.score) return b.score - a.score;
  return a.seconds - b.seconds;
}

function compareScoreRecords(a, b) {
  if (b.score !== a.score) return b.score - a.score;
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

function renderRanking() {
  const [levelId, mode] = els.rankingLevelSelect.value.split(":");
  const recordsByPlayer = new Map();
  state.data.records
    .filter((record) => record.levelId === levelId && record.mode === mode)
    .sort(["vision", "reaction"].includes(mode) ? (a, b) => a.seconds - b.seconds : ["sequence", "flash"].includes(mode) ? compareScoreRecords : compareRecords)
    .forEach((record) => {
      if (!recordsByPlayer.has(record.playerId)) recordsByPlayer.set(record.playerId, record);
    });
  const records = [...recordsByPlayer.values()].slice(0, 10);
  els.rankingList.innerHTML = "";
  if (records.length === 0) {
    els.rankingList.innerHTML = '<p class="coach-panel">まだ記録がありません。</p>';
    return;
  }
  records.forEach((record, index) => {
    const row = document.createElement("div");
    row.className = "rank-row";
    row.innerHTML = `
      <span class="rank-place">${index + 1}</span>
      <div>
        <strong>${record.playerName}</strong>
        <p>${new Date(record.createdAt).toLocaleDateString("ja-JP")}</p>
      </div>
      <span class="rank-score">${rankingScoreLabel(record, mode)}</span>
    `;
    els.rankingList.append(row);
  });
}

function rankingScoreLabel(record, mode) {
  if (["vision", "reaction"].includes(mode)) return formatSeconds(record.seconds);
  if (mode === "sequence") return `${record.score}こ`;
  if (mode === "flash") return `${record.score}/${FLASH_ROUNDS}`;
  return `${record.score}/${record.questionCount || 10}・${formatTime(record.seconds)}`;
}

function renderKeypad() {
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "消す", "0", "OK"].forEach((key) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = key;
    button.addEventListener("click", () => {
      if (key === "消す") {
        els.answerInput.value = els.answerInput.value.slice(0, -1);
      } else if (key === "OK") {
        submitAnswer();
      } else {
        els.answerInput.value += key;
      }
      focusAnswerInput();
    });
    els.keypad.append(button);
  });
}

function updateTimer() {
  const activeMs = state.acceptingAnswer && !state.correctionQuestion ? performance.now() - state.activeQuestionStartedAt : 0;
  const seconds = Math.round(((state.reviewing ? state.reviewElapsedMs : state.elapsedMs) + activeMs) / 1000);
  els.timerDisplay.textContent = `${seconds}びょう`;
}

function goBack() {
  const previous = state.screenHistory.pop();
  if (previous) showScreen(previous, { remember: false });
}

function showScreen(name, { remember = true } = {}) {
  if (state.screen === "typing" && name !== "typing") typingGame?.leave();
  if (state.screen === "writing" && name !== "writing") handwritingGame?.pause();
  if (remember && name !== state.screen) {
    if (name === "home") {
      state.screenHistory = [];
    } else {
      const ancestor = state.screenHistory.lastIndexOf(name);
      if (ancestor >= 0) state.screenHistory.splice(ancestor);
      // 終了した問題画面を履歴に残さず、結果からは選択画面へ戻る。
      else if (!(state.screen === "quiz" && name === "result")
        && !(state.screen === "result" && name === "quiz" && !state.reviewing)) state.screenHistory.push(state.screen);
    }
  }
  if (name === "result" && state.reviewing) {
    state.reviewing = false;
    state.currentQuestions = state.mainQuestions;
    state.currentIndex = state.currentQuestions.length;
    const { score, seconds, isNewRecord } = state.resultStats;
    renderResult(score, seconds, isNewRecord);
  }
  state.screen = name;
  els.backButton.hidden = state.screenHistory.length === 0;
  if (name !== "quiz") {
    clearInterval(state.timer);
    state.acceptingAnswer = false;
  }
  if (name !== "vision") {
    clearInterval(state.visionTimer);
    state.visionRunning = false;
  }
  if (name !== "reaction") {
    clearTimeout(state.reactionTimer);
    state.reactionRunning = false;
    state.reactionWaiting = false;
  }
  if (name !== "sequence") {
    clearTimeout(state.sequenceTimer);
    state.sequenceRunning = false;
    state.sequenceShowing = false;
  }
  if (name !== "flash") {
    clearTimeout(state.flashTimer);
    state.flashRunning = false;
    state.flashShowing = false;
  }
  Object.entries(screens).forEach(([key, screen]) => {
    screen.classList.toggle("active", key === name);
  });
  document.body.classList.toggle("quiz-active", name === "quiz");
  document.body.classList.toggle("typing-active", name === "typing");
  document.body.classList.toggle("kanji-active", name === "quiz" && state.mode === "kanji");
  const labels = {
    home: ["まなびトレーニング", "きょうのチャレンジ"],
    kanjiHome: ["1年生の かん字", "よみ・かき"],
    mathHome: ["1・2年生のさんすう", "さんすう10もんチャレンジ"],
    lesson: ["かけ算の れんしゅう", "まとまりで かんがえよう"],
    katakanaHome: ["カタカナ", "カタカナを かこう"],
    writingHome: ["1年生の かん字", "かん字を かこう（おためし）"],
    writing: [state.writingSubject || "1年生の かん字", state.writingSubject === "カタカナ" ? "カタカナを かこう" : "かん字を かこう"],
    vision: ["数字タップ", "1から25チャレンジ"],
    reaction: ["反射タップ", "光ったマスをタップ"],
    sequence: ["順番記憶", "光った順番を覚える"],
    flash: ["フラッシュ記憶", "一瞬の数字を覚える"],
    typing: ["キーボード・初級", "ことこと島の なかまさがし"],
    quiz: ["1・2年生のさんすう", "さんすう10もんチャレンジ"],
    result: ["1・2年生のさんすう", "できた！"],
    ranking: ["きろく", "ランキング"],
  };
  if (["quiz", "result"].includes(name) && state.mode === "kanji") {
    labels[name] = ["1年生の かん字", name === "quiz" ? "かん字20もんチャレンジ" : "できた！"];
  }
  els.topEyebrow.textContent = labels[name][0];
  els.topTitle.textContent = labels[name][1];
  if (name === "ranking") renderRanking();
  if (name === "writingHome") renderWritingHome();
  if (name === "katakanaHome") renderKatakanaHome();
  if (name === "writing") handwritingGame?.resume();
  if (name === "typing") typingGame?.open();
}

function celebrate() {
  els.celebration.innerHTML = "";
  const colors = ["#ffb000", "#6fd3b1", "#6ba7ff", "#ff7c9c", "#fff06a"];
  for (let i = 0; i < 72; i += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 420}ms`;
    piece.style.transform = `rotate(${Math.random() * 180}deg)`;
    els.celebration.append(piece);
  }
  setTimeout(() => {
    els.celebration.innerHTML = "";
  }, 1900);
  playCelebrationSound();
}

function playCorrectSound() {
  playMelody([
    { frequency: 880, start: 0, duration: 0.09, type: "sine", volume: 0.06 },
    { frequency: 1174, start: 0.11, duration: 0.13, type: "sine", volume: 0.055 },
  ]);
}

function playWrongSound() {
  playMelody([
    { frequency: 150, start: 0, duration: 0.16, type: "sawtooth", volume: 0.045 },
    { frequency: 118, start: 0.13, duration: 0.18, type: "sawtooth", volume: 0.04 },
  ]);
}

function playCelebrationSound() {
  playMelody([
    { frequency: 523, start: 0, duration: 0.1, type: "triangle", volume: 0.045 },
    { frequency: 659, start: 0.1, duration: 0.1, type: "triangle", volume: 0.05 },
    { frequency: 784, start: 0.2, duration: 0.12, type: "triangle", volume: 0.052 },
    { frequency: 1046, start: 0.34, duration: 0.22, type: "sine", volume: 0.06 },
    { frequency: 1318, start: 0.42, duration: 0.16, type: "sine", volume: 0.035 },
  ]);
}

function playMelody(notes) {
  if (!state.sound) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const context = new AudioContext();
  notes.forEach((note) => {
    playNote(context, note);
  });
  const lastNoteEnd = Math.max(...notes.map((note) => note.start + note.duration));
  setTimeout(() => context.close(), (lastNoteEnd + 0.25) * 1000);
}

function playNote(context, note) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const startAt = context.currentTime + note.start;
  const endAt = startAt + note.duration;
  oscillator.frequency.setValueAtTime(note.frequency, startAt);
  oscillator.type = note.type;
  gain.gain.setValueAtTime(0.001, startAt);
  gain.gain.exponentialRampToValueAtTime(note.volume, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, endAt);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(endAt + 0.02);
}

function modeLabel(mode) {
  return { mix: "ミックス", add: "たし算", sub: "ひき算", mul: "かけ算", kanji: "かん字えらび" }[mode];
}

function formatTime(seconds) {
  if (seconds < 60) return `${seconds}秒`;
  return `${Math.floor(seconds / 60)}分${seconds % 60}秒`;
}

function formatSeconds(seconds) {
  return `${Number(seconds).toFixed(1)}秒`;
}

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  const randomPart =
    window.crypto && typeof window.crypto.getRandomValues === "function"
      ? Array.from(window.crypto.getRandomValues(new Uint32Array(2)), (value) => value.toString(36)).join("")
      : Math.random().toString(36).slice(2);
  return `id-${Date.now().toString(36)}-${randomPart}`;
}
