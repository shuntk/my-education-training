// Original island creatures with an in-repository generated sprite atlas; no external runtime requests.
const CREATURES = [
  ["リフミィ", "くさはら", "#86ca9b", "くさ", "大きな はっぱの みみで、かぜの こえを きくよ。"],
  ["コノマル", "くさはら", "#ddb572", "つち", "かたい たねの よろいで、なかまを まもるよ。"],
  ["ハナピィ", "くさはら", "#eb9cba", "はな", "はなの はねで とぶと、あまい かおりが ひろがるよ。"],
  ["ミズリス", "みずべ", "#72c4d9", "みず", "ひれの しっぽで、すいすい およぐのが とくい。"],
  ["ホシエイ", "みずべ", "#8cafe3", "みず", "ほしの もようが ひかる、みずべの ちいさな たんけんか。"],
  ["ナミツノ", "みずべ", "#76c9bc", "みず・いわ", "さんごの つのと、なみの たてがみが じまん。"],
  ["モスガル", "こかげの もり", "#a5bb76", "くさ・つち", "こけの よろいを まとった、たよりに なる もりの ばんにん。"],
  ["ヨルバネ", "こかげの もり", "#b29cda", "よる", "ほしもようの はねを ひろげ、よるの もりを とぶよ。"],
  ["トモリオン", "こかげの もり", "#eac06c", "ひかり", "おしりの あかりで、くらい もりの みちを てらすよ。"],
  ["ユキルン", "そらの おか", "#b0d9eb", "こおり", "こおりの あしで ゆきを かける、ふわふわの こねこ。"],
  ["ライフウ", "そらの おか", "#a39edb", "かぜ", "あらしの そらを かけぬける、するどい めの もちぬし。"],
  ["セレスティア", "そらの おか", "#d9b5d2", "そら・ひかり", "にじいろの はねを もつ、そらの おかの でんせつ。"],
];
const RARITIES = [0, 0, 1, 0, 0, 1, 1, 1, 1, 1, 2, 3];
const RARITY_NAMES = ["なかま", "レア", "スーパーレア", "でんせつ"];
const TYPING_HITS = 10;
const BATTLE_LIVES = 3;
const KEY_TIME_MS = 5000;
const STARTER_PARTNER = 1;
const LEGACY_COUNTS = [2, 3, 5, 2, 3, 5, 2, 5, 8, 2, 5, 8];
const STEPS = [
  "fj", "fjdk", "fjdk", "fjdksl", "fjdksl", "fjdksl",
  "fjdksla;", "fjdksla;", "fjdksla;", "fjdksla;", "fjdksla;", "fjdksla;",
].map((keys) => [keys, TYPING_HITS]);
const EVOLVED_NAMES = [
  ["リフリア", "ヴェルリーフ"], ["コノガル", "コノグラン"],
  ["ハナリル", "フロリシア"], ["ミズリア", "アクアリオン"],
  ["ホシラージ", "アストレイ"], ["ナミオーラ", "タイダリア"],
  ["モスグリフ", "モスガルド"], ["ヨルウィング", "ノクティオン"],
  ["トモリガル", "ルミナリオン"], ["ユキルーナ", "ユキレオーネ"],
  ["ライゼル", "ライヴァーン"], ["セレスディア", "セレスレギア"],
];
export function typingEvolution(level) { return level >= 3 ? 2 : level >= 2 ? 1 : 0; }
export function typingCreatureName(index, level = 1) {
  const form = typingEvolution(level);
  return form ? EVOLVED_NAMES[index][form - 1] : CREATURES[index][0];
}
export function normalizeTypingProgress(p) {
  const validId = (id) => Number.isInteger(id) && id >= 0 && id < STEPS.length;
  p.caught = [...new Set((Array.isArray(p.caught) ? p.caught : []).filter(validId))];
  const saved = p.captures && typeof p.captures === "object" ? p.captures : {};
  p.captures = {};
  for (let i = 0; i < STEPS.length; i++) {
    const level = saved[i];
    if (Number.isSafeInteger(level) && level > 0) {
      p.captures[i] = level;
      if (!p.caught.includes(i)) p.caught.push(i);
    } else if (p.caught.includes(i)) p.captures[i] = 1;
  }
  p.version = 2;
  return p;
}
export function typingRound(p) {
  return Math.min(...STEPS.map((_, i) => p.captures[i] || 0)) + 1;
}
export function nextTypingStage(p) {
  const least = Math.min(...STEPS.map((_, i) => p.captures[i] || 0));
  return STEPS.findIndex((_, i) => (p.captures[i] || 0) === least);
}
export function awardTypingCapture(p, stage) {
  normalizeTypingProgress(p);
  const previousLevel = p.captures[stage] || 0, first = previousLevel === 0;
  // Finish collecting all 12 before duplicate practice can grow a companion.
  const grows = first || p.caught.length === STEPS.length;
  if (first) p.caught.push(stage);
  const level = grows ? Math.min(previousLevel + 1, Number.MAX_SAFE_INTEGER) : previousLevel;
  p.captures[stage] = level;
  return { previousLevel, level, first, grows, evolved: typingEvolution(level) > typingEvolution(previousLevel) };
}
const FINGERS = {
  a: ["ひだりの こゆび", 0], s: ["ひだりの くすりゆび", 1],
  d: ["ひだりの なかゆび", 2], f: ["ひだりの ひとさしゆび", 3],
  j: ["みぎの ひとさしゆび", 6], k: ["みぎの なかゆび", 7],
  l: ["みぎの くすりゆび", 8], ";": ["みぎの こゆび", 9],
};
const displayKey = (key) => key.toUpperCase();
export function makeTypingLesson(stage, random = Math.random, prefix = [], round = 1) {
  const [stageKeys] = STEPS[Math.max(0, Math.min(STEPS.length - 1, stage))];
  const keys = round >= 2 ? STEPS[STEPS.length - 1][0] : stageKeys;
  const result = prefix.slice(0, TYPING_HITS);
  const left = "asdf", hands = [[...keys].filter((k) => left.includes(k)), [...keys].filter((k) => !left.includes(k))];
  const counts = Object.fromEntries([...keys].map((k) => [k, 0])), lastByHand = [null, null];
  for (const key of result) { counts[key] += 1; lastByHand[left.includes(key) ? 0 : 1] = key; }
  let hand = result.length ? (left.includes(result[result.length - 1]) ? 1 : 0) : (random() < 0.5 ? 0 : 1);
  while (result.length < TYPING_HITS) {
    const least = Math.min(...hands[hand].map((k) => counts[k]));
    let candidates = hands[hand].filter((k) => counts[k] === least);
    const differentFinger = candidates.filter((k) => k !== lastByHand[hand]);
    if (differentFinger.length) candidates = differentFinger;
    const key = candidates[Math.floor(random() * candidates.length)];
    result.push(key); counts[key] += 1; lastByHand[hand] = key; hand = 1 - hand;
  }
  return result;
}
export function recognizeTypingLayout(code) {
  return ["IntlYen", "IntlRo", "Convert", "NonConvert", "KanaMode"].includes(code) ? "jp" : null;
}
function creatureArt(index, hidden = false, level = 1) {
  const x = (index % 4) * 100 / 3, y = Math.floor(index / 4) * 50;
  return `<span aria-hidden="true" class="island-creature monster-sprite evolution-${typingEvolution(level)}${hidden ? " undiscovered" : ""}" style="background-position:${x}% ${y}%"></span>`;
}
function creatureBadges(index) {
  return `<span class="monster-type" style="--monster-accent:${CREATURES[index][2]}">${CREATURES[index][3]}</span><span class="monster-rarity rarity-${RARITIES[index]}">${"★".repeat(RARITIES[index] + 1)} ${RARITY_NAMES[RARITIES[index]]}</span>`;
}
function creatureCard(index, level, available, canGrow) {
  const found = level > 0, name = typingCreatureName(index, level);
  const [, region, , , description] = CREATURES[index];
  const next = level < 3 ? `つぎの しんか：Lv.${Math.max(2, level + 1)}` : "さいしゅう しんか";
  return `<button class="typing-guide-card ${found ? "caught" : ""} rarity-card-${RARITIES[index]}" type="button" data-stage="${index}" ${available ? "" : "disabled"} aria-label="${found ? name + "と もういちど あそぶ" : available ? "つぎの ぼうけん" : "まだ であっていない なかま"}"><span class="typing-guide-number">No.${String(index + 1).padStart(3, "0")} · ${found ? "Lv." + level : available ? "つぎは ここ" : region}</span>${creatureArt(index, !found, level)}<strong>${found ? name : "？？？"}</strong><span class="monster-card-badges">${creatureBadges(index)}</span><span>${found ? next : "10打で ゲット！"}</span><span class="monster-card-growth">${found ? canGrow ? "10打で レベルアップ" : "そろえたら しんかできるよ" : description}</span></button>`;
}

export function createTypingGame({ root, getData, saveData, getPlayerId, isActive,
  now = () => performance.now(), scheduleTick = (fn) => setInterval(fn, 100), cancelTick = clearInterval,
}) {
  let stage = 0, session = null, running = false, detected = null;
  let timer = null, deadline = 0, battleResult = null, mode = "battle";
  const isTraining = () => mode === "training";
  const $ = (selector) => root.querySelector(selector);
  function progress() {
    const data = getData();
    data.typingProgress ||= {};
    const saved = data.typingProgress[getPlayerId()];
    const p = data.typingProgress[getPlayerId()] = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : { caught: [], session: null };
    return normalizeTypingProgress(p);
  }
  function persist() { progress()[isTraining() ? "trainingSession" : "session"] = session; saveData(); }
  function nextStage() { return nextTypingStage(progress()); }
  function layout() { return getData().typingLayout === "us" ? "us" : getData().typingLayout === "jp" ? "jp" : detected || "jp"; }
  function selectedPartner(p = progress()) {
    return p.caught.includes(p.partner) ? p.partner : p.caught[0] ?? STARTER_PARTNER;
  }
  function stopClock() {
    if (timer !== null) cancelTick(timer);
    timer = null;
  }
  function open() {
    stopClock(); running = false; battleResult = null;
    const p = progress();
    mode = p.playMode === "training" ? "training" : "battle";
    session = isTraining() ? p.trainingSession : p.session;
    if (session && (!Number.isInteger(session.stage) || !STEPS[session.stage] || !Array.isArray(session.keys)
      || ![LEGACY_COUNTS[session.stage], TYPING_HITS].includes(session.keys.length)
      || !session.keys.every((k) => typeof k === "string" && k.length === 1 && (p.caught.length === STEPS.length ? STEPS[STEPS.length - 1][0] : STEPS[session.stage][0]).includes(k))
      || !Number.isInteger(session.cursor) || session.cursor < 0 || session.cursor >= session.keys.length)) session = null;
    if (session) {
      session.round = p.caught.length === STEPS.length ? Math.max(2, typingRound(p)) : 1;
      if (session.keys.length < TYPING_HITS) session.keys = makeTypingLesson(session.stage, Math.random, session.keys, session.round);
      if (!Number.isSafeInteger(session.mistakes) || session.mistakes < 0) session.mistakes = 0;
      if (!isTraining() && session.version >= 3) {
        if (!Number.isInteger(session.lives) || session.lives < 1 || session.lives > BATTLE_LIVES) session = null;
        else session.remainingMs = Number.isFinite(session.remainingMs) ? Math.max(0, Math.min(KEY_TIME_MS, session.remainingMs)) : KEY_TIME_MS;
      } else { session.lives = BATTLE_LIVES; session.remainingMs = KEY_TIME_MS; }
      if (session) {
        if (!p.caught.includes(session.partner) && !(session.partner === STARTER_PARTNER && (p.caught.length === 0 || session.helper === true))) session.partner = selectedPartner(p);
        session.version = 3; session.mode = mode;
      }
    }
    stage = session ? session.stage : nextStage();
    persist();
    running = false;
    render();
  }
  function render() {
    const p = progress(), caught = p.caught.includes(stage), [stageKeys, count] = STEPS[stage];
    const level = p.captures[stage] || 0, name = typingCreatureName(stage, level), round = typingRound(p);
    const keys = round >= 2 ? STEPS[STEPS.length - 1][0] : stageKeys;
    const partner = session?.partner ?? battleResult?.partner ?? selectedPartner(p);
    const partnerLevel = battleResult?.partnerLevel ?? p.captures[partner] ?? 1;
    const partnerName = typingCreatureName(partner, partnerLevel);
    const partnerOptions = session && !p.caught.includes(partner) ? [...p.caught, partner] : p.caught.length ? p.caught : [STARTER_PARTNER];
    const newKeys = [...keys].filter((k) => stage === 0 || !STEPS[stage - 1][0].includes(k));
    root.innerHTML = `
      <div class="typing-heading"><div><p class="eyebrow">TINY ISLAND · はじめての タイピング</p><h2>ことこと島の なかまさがし</h2><p>${isTraining() ? "ゆっくり れんしゅうして、なかまを あつめよう！" : "あいぼうと いっしょに、タイピングで たたかおう！"}</p></div>
        <span class="typing-collection-count"><small>COLLECTION</small>なかま ${p.caught.length} / ${STEPS.length}</span></div>
      <div class="typing-mode-tabs" role="group" aria-label="タイピングのモード">
        <button type="button" data-typing-mode="training" class="typing-mode-option ${isTraining() ? "selected" : ""}" aria-pressed="${isTraining()}"><strong>トレーニング</strong><span>時間せいげん・ライフなし</span></button>
        <button type="button" data-typing-mode="battle" class="typing-mode-option ${!isTraining() ? "selected" : ""}" aria-pressed="${!isTraining()}"><strong>バトル</strong><span>ライフ3・1キー5秒</span></button>
      </div>
      <div class="typing-expedition"><strong><span class="typing-round-label">${round}周目</span> ${isTraining() ? "10打で モンスターを ゲット！" : "10回 こうげきして、あいてを たおそう！"}</strong><p>${isTraining() ? "時間せいげんも ライフも なし。まちがえても 何回でも やりなおせるよ。なかま・レベル・しんかは バトルと いっしょ！" : "ライフは3つ。まちがい・5秒の 時間ぎれで1つへるよ。勝つとゲット、2周目からはレベルアップ！"}</p></div>
      ${isTraining() ? "" : `<div class="battle-partner-picker"><label>${battleResult ? "つぎの あいぼう" : "あいぼう"} <select data-partner aria-label="バトルの相棒" ${session ? "disabled" : ""}>${partnerOptions.map(i => `<option value="${i}" ${i === partner ? "selected" : ""}>${typingCreatureName(i, p.captures[i] || 1)} · Lv.${p.captures[i] || 1}${p.caught.includes(i) ? "" : "（おたすけ）"}</option>`).join("")}</select></label><span>${p.caught.length ? "ゲットした なかまを えらんで たたかおう！" : "はじめは おたすけの コノマルが いっしょだよ。"}</span></div>`}
      <div class="typing-adventure">
        <div class="typing-scene" data-region="${Math.floor(stage / 3)}">
          ${isTraining() ? `<div class="typing-scene-top"><span>${CREATURES[stage][1]} · ${stage + 1} / ${STEPS.length}</span><span>時間せいげん なし</span></div>
          <div class="monster-encounter"><span class="monster-encounter-label">${caught ? "YOUR FRIEND" : "NEW ENCOUNTER"}</span><strong>${name} ${caught ? `<small>Lv.${level}</small>` : ""}</strong><span class="monster-encounter-badges">${creatureBadges(stage)}</span></div>
          <div class="typing-cloud cloud-one"></div><div class="typing-cloud cloud-two"></div>
          <div class="typing-creature-wrap"><span class="monster-platform" aria-hidden="true"></span>${creatureArt(stage, false, level)}<span class="typing-sparkles" aria-hidden="true">✦　✧　✦</span></div>
          <div class="typing-scene-caption">${caught ? name + "と もういちど あそぼう" : "やせいの " + name + "が あらわれた！"}</div>` : `<div class="typing-scene-top"><span>${CREATURES[stage][1]} · ${stage + 1} / ${STEPS.length}</span><span>タイピング バトル</span></div>
          <div class="typing-cloud cloud-one"></div><div class="typing-cloud cloud-two"></div>
          <div class="battle-arena">
            <div class="battle-unit battle-partner"><div class="battle-unit-label"><small>YOUR PARTNER</small><strong>${partnerName}</strong><span>Lv.${partnerLevel}${p.caught.includes(partner) ? "" : " · おたすけ"}</span></div><div class="battle-ally-art">${creatureArt(partner, false, partnerLevel)}</div></div>
            <span class="battle-versus" aria-hidden="true">VS</span><span class="battle-projectile" aria-hidden="true">✦</span>
            <div class="battle-unit battle-enemy"><div class="battle-unit-label"><small>${battleResult?.won ? "GET!" : "OPPONENT"}</small><strong>${name}</strong><span class="battle-enemy-health">HP ${TYPING_HITS} / ${TYPING_HITS}</span><span class="battle-hp-track"><span class="battle-hp-fill"></span></span></div><div class="typing-creature-wrap battle-enemy-art">${creatureArt(stage, false, level)}<span class="battle-damage-number" aria-hidden="true">−1</span><span class="typing-sparkles" aria-hidden="true">✦　✧　✦</span></div></div>
          </div>
          <div class="typing-scene-caption">${partnerName}と たたかおう！</div>`}
          <div class="typing-trail" aria-label="ぼうけんの すすみぐあい">${Array.from({ length: count }, (_, i) => `<span data-step="${i}">✦</span>`).join("")}</div>
        </div>
        <div class="typing-controls">
          <p class="eyebrow">${isTraining() ? "トレーニング" : "バトル"} ${stage + 1} · ${isTraining() ? "10打で" : "10回 こうげきで"} ${caught ? round > 1 ? "レベルアップ" : "れんしゅう" : "ゲット"}</p>
          ${isTraining() ? "" : `<div class="battle-status"><span class="battle-lives"></span><span class="battle-clock-time"></span></div><div class="battle-clock-track" aria-hidden="true"><span class="battle-clock-fill"></span></div>`}
          <h3>${round === 1 && newKeys.length ? "あたらしい キーも まぜよう" : "ゆびを かえて おしてみよう"} <span class="typing-key-list">${[...keys].map(displayKey).join(" · ")}</span></h3>
          <p class="typing-pattern-note">左右を こうごに。おなじ キーは つづかないよ。</p>
          <div class="typing-prompt" tabindex="-1" aria-label="ここで キーボードを おしてね"><span class="typing-next-key">${displayKey(session ? session.keys[session.cursor] : keys[0])}</span><span class="typing-key-caption">じゅんびは いい？</span></div>
          <p class="typing-feedback" role="status" aria-live="polite">FとJの でっぱりに、ひとさしゆびを おこう。</p>
          <div class="typing-actions"><button type="button" class="primary-button" data-action="start">${session ? "つづきから" : "ぼうけんに でる"}</button><button type="button" class="secondary-button" data-action="pause" hidden>ひとやすみ</button></div>
          <p class="typing-small">${isTraining() ? "1文字ずつ おしてね。まちがえても なかまは にげないよ。" : "正しいキーで こうげき！ ライフが0で まけ。<br>ひとやすみ中は タイマーも とまるよ。"}<br>パソコンの キーボードを つかってね（英数入力）。</p>
        </div>
      </div>
      <div class="typing-keyboard-panel"><div class="typing-keyboard-heading"><h3>ゆびの おうち</h3><label>キーボード <select data-layout aria-label="キーボードの配列"><option value="auto">自動（JP仮表示）</option><option value="jp">JP（日本語）</option><option value="us">US（英語）</option></select></label></div>
        <p class="typing-layout-note"></p><div class="typing-keyboard" aria-label="キーの ばしょ"></div>
        <div class="typing-hands" aria-label="つかう ゆび">${["左", "右"].map((hand, h) => `<div class="typing-hand"><span>${hand}手</span>${["小", "薬", "中", "人", "親"].map((_, i) => {
          const n = h ? 5 + i : i;
          return `<span class="typing-finger finger-${n}" data-finger="${n}">${["小", "薬", "中", "人", "親", "親", "人", "中", "薬", "小"][n]}</span>`;
        }).join("")}</div>`).join("")}</div>
        <p class="typing-small">色が ついた ゆびで おそう。F・Jに もどると、つぎも みつけやすいよ。</p>
      </div>
      <section class="typing-field-guide" aria-labelledby="typingGuideTitle"><div class="typing-guide-heading"><h3 id="typingGuideTitle">モンスターずかん <small>MONSTER DEX</small></h3><span>${round === 1 ? "12ひき そろえると、そだてる ぼうけんが はじまるよ" : "同じ 子を ゲットすると レベルアップ！"}</span></div>
        <div class="typing-guide-grid">${CREATURES.map((_, i) => creatureCard(i, p.captures[i] || 0, p.caught.includes(i) || i === nextStage(), round > 1)).join("")}</div>
      </section>`;
    $("[data-layout]").value = getData().typingLayout || "auto";
    renderKeyboard();
    if (session) updatePrompt();
    renderBattleStatus();
  }
  function renderKeyboard() {
    const jp = layout() === "jp";
    const rows = jp ? [
      ["半/全", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "^", "¥", "⌫"],
      ["Tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "@", "[", "Enter"],
      ["英数", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", ":", "]"],
      ["Shift", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "ろ", "Shift"],
      ["Ctrl", "Win/⌘", "Alt", "無変換", "Space", "変換", "かな", "Ctrl"],
    ] : [
      ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "⌫"],
      ["Tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"],
      ["Caps", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "Enter"],
      ["Shift", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "Shift"],
      ["Ctrl", "Win/⌘", "Alt", "Space", "Alt", "Win/⌘", "Ctrl"],
    ];
    $(".typing-keyboard").innerHTML = rows.map((row) => `<div class="typing-key-row">${row.map((key) => {
      const finger = FINGERS[key.toLowerCase()];
      return `<span class="typing-key ${key.length > 1 ? "wide" : ""} ${key === "Space" ? "space" : ""} ${finger ? "home-key finger-" + finger[1] : ""} ${["F", "J"].includes(key) ? "anchor-key" : ""}" data-key="${key.toLowerCase()}">${key}</span>`;
    }).join("")}</div>`).join("");
    $(".typing-layout-note").textContent = getData().typingLayout && getData().typingLayout !== "auto"
      ? `${jp ? "JP" : "US"}配列を えらんでいます。表示は目安です（機種で一部異なります）。`
      : detected ? "日本語配列のキーを認識しました。JP配列で表示しています。"
        : "英字だけではUS／JPを判別できません。違う場合は選んでください。変換・無変換などでJPを認識します。";
    highlight();
  }
  function highlight() {
    const key = session?.keys[session.cursor], finger = FINGERS[key]?.[1];
    root.querySelectorAll("[data-key]").forEach((el) => el.classList.toggle("next-key", !!key && el.dataset.key === key));
    root.querySelectorAll("[data-finger]").forEach((el) => el.classList.toggle("active-finger", !!key && Number(el.dataset.finger) === finger));
  }
  function updatePrompt() {
    const key = session.keys[session.cursor];
    $(".typing-next-key").textContent = displayKey(key);
    $(".typing-key-caption").textContent = `${session.cursor + 1} / ${session.keys.length} · ${FINGERS[key][0]}`;
    root.querySelectorAll("[data-step]").forEach((el) => el.classList.toggle("done", Number(el.dataset.step) < session.cursor));
    highlight();
  }
  function renderBattleStatus() {
    if (isTraining()) return;
    const lives = session?.lives ?? battleResult?.lives ?? BATTLE_LIVES;
    const cursor = session?.cursor ?? battleResult?.cursor ?? 0;
    const remaining = session?.remainingMs ?? KEY_TIME_MS;
    const hp = Math.max(0, TYPING_HITS - cursor);
    $(".battle-lives").textContent = `ライフ ${"♥".repeat(lives)}${"♡".repeat(BATTLE_LIVES - lives)} ${lives}/${BATTLE_LIVES}`;
    $(".battle-clock-time").textContent = battleResult ? battleResult.won ? "しょうり！" : "まけ…" : `あと ${(remaining / 1000).toFixed(1)}秒`;
    $(".battle-clock-fill").style.transform = `scaleX(${battleResult ? 0 : remaining / KEY_TIME_MS})`;
    $(".battle-clock-track").classList.toggle("urgent", !battleResult && remaining <= 1500);
    $(".battle-enemy-health").textContent = `HP ${hp} / ${TYPING_HITS}`;
    $(".battle-hp-fill").style.transform = `scaleX(${hp / TYPING_HITS})`;
  }
  function animateBattle(className) {
    const arena = $(".typing-adventure");
    arena.classList.remove("battle-attack", "battle-hurt");
    void arena.offsetWidth;
    arena.classList.add(className);
  }
  function tick() {
    if (!running || !session || isTraining()) return;
    if (!isActive() || document.hidden) { pause(); return; }
    session.remainingMs = Math.max(0, deadline - now());
    if (session.remainingMs <= 0) takeDamage("timeout");
    else renderBattleStatus();
  }
  function start() {
    if (running) return;
    battleResult = null;
    const p = progress(), round = typingRound(p);
    session ||= { version: 3, mode, stage, round, keys: makeTypingLesson(stage, Math.random, [], round), cursor: 0, mistakes: 0, lives: BATTLE_LIVES, remainingMs: KEY_TIME_MS, partner: selectedPartner(p), helper: p.caught.length === 0 };
    running = true;
    stopClock();
    if (!isTraining()) { deadline = now() + session.remainingMs; timer = scheduleTick(tick); }
    persist();
    $("[data-action=start]").hidden = true;
    $("[data-action=pause]").hidden = false;
    if (!isTraining()) $("[data-partner]").disabled = true;
    $(".typing-feedback").textContent = isTraining() ? "ゆっくりで だいじょうぶ。色の ついた ゆびで おしてみよう！" : "5秒いないに 正しいキーで こうげき！";
    updatePrompt(); renderBattleStatus();
    $(".typing-prompt").focus({ preventScroll: true });
    tick();
  }
  function pause() {
    if (!running) return;
    if (!isTraining()) session.remainingMs = Math.max(0, deadline - now());
    running = false; stopClock(); persist();
    $("[data-action=start]").hidden = false;
    $("[data-action=start]").textContent = "つづきから";
    $("[data-action=pause]").hidden = true;
    $(".typing-feedback").textContent = isTraining() ? "ひとやすみ。つづきは とってあるよ。" : "ひとやすみ。ライフと のこり時間は とってあるよ。";
    renderBattleStatus();
  }
  function takeDamage(reason) {
    if (!running || !session || isTraining()) return;
    session.lives -= 1;
    session.mistakes += 1;
    session.remainingMs = KEY_TIME_MS;
    if (session.lives <= 0) { lose(); return; }
    deadline = now() + KEY_TIME_MS;
    persist(); renderBattleStatus(); animateBattle("battle-hurt");
    $(".typing-feedback").textContent = reason === "timeout" ? "時間ぎれ！ ライフが1へった。同じキーで もういちど！" : `ちがうキー！ ライフが1へった。${displayKey(session.keys[session.cursor])}で こうげき！`;
  }
  function battleSnapshot(won) {
    const p = progress();
    return { won, partner: session.partner, partnerLevel: p.captures[session.partner] || 1, lives: session.lives, cursor: session.cursor };
  }
  function lose() {
    running = false; stopClock();
    battleResult = battleSnapshot(false);
    session = null; persist(); render();
    $(".typing-adventure").classList.add("typing-defeat");
    $(".typing-next-key").textContent = "…";
    $(".typing-key-caption").textContent = "ライフが なくなった…";
    $(".typing-feedback").textContent = "バトルに まけた…。なかまと レベルは そのまま。もういちど ちょうせんしよう！";
    $(".typing-scene-caption").textContent = "つぎは きっと かてる！";
    const button = $("[data-action=start]");
    button.dataset.action = "retry";
    button.textContent = "もういちど たたかう";
    $(".typing-prompt").focus({ preventScroll: true });
  }
  function finish() {
    running = false; stopClock();
    battleResult = battleSnapshot(true);
    const p = progress(), mistakes = session.mistakes;
    const result = awardTypingCapture(p, stage);
    session = null; persist(); render();
    const name = typingCreatureName(stage, result.level);
    if (!isTraining()) $(".typing-adventure").classList.add("battle-victory");
    $(".typing-adventure").classList.add(result.evolved ? "typing-evolution" : "typing-success");
    $(".typing-next-key").textContent = result.evolved ? "✧" : "✦";
    $(".typing-key-caption").textContent = result.evolved ? "おめでとう！ しんかした！" : result.first ? "ゲット！ ずかんに とうろく！" : result.grows ? "レベルアップ！" : "れんしゅう できたね！";
    $(".typing-feedback").textContent = result.evolved
      ? `${typingCreatureName(stage, result.previousLevel)}は ${name}に しんかした！ Lv.${result.level}`
      : result.first ? `${name}を ゲット！ Lv.1。${mistakes === 0 ? "10打 ぜんぶ いっかいで おせたね。" : "さいごまで がんばったね。"}`
        : result.grows ? `${name}が Lv.${result.level}に なった！` : "12ひき あつめると、同じ 子を ゲットして そだてられるよ。";
    $(".typing-scene-caption").textContent = `${name} · Lv.${result.level}${result.evolved ? typingEvolution(result.level) === 2 ? " · さいしゅうしんか！" : " · しんか！" : ""}`;
    root.querySelectorAll("[data-step]").forEach((el) => el.classList.add("done"));
    const button = $("[data-action=start]");
    button.dataset.action = "next";
    button.textContent = result.first && p.caught.length === STEPS.length ? "2周目の ぼうけんへ" : "つぎの ぼうけんへ";
    $(".typing-prompt").focus({ preventScroll: true });
  }
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    if (["training", "battle"].includes(button.dataset.typingMode)) {
      if (button.dataset.typingMode === mode) return;
      pause();
      const p = progress(); p.playMode = button.dataset.typingMode;
      saveData(); open(); return;
    }
    if (button.dataset.action === "start") start();
    else if (button.dataset.action === "retry") { battleResult = null; render(); start(); }
    else if (button.dataset.action === "pause") pause();
    else if (button.dataset.action === "next") {
      battleResult = null; stage = nextStage(); render();
      $("[data-action=start]").focus({ preventScroll: true });
    } else if (button.dataset.stage !== undefined) {
      if (running || session) { $(".typing-feedback").textContent = "いまの ぼうけんを おえてから、あそぼう。"; return; }
      const selected = Number(button.dataset.stage);
      if (!Number.isInteger(selected) || !STEPS[selected] || (!progress().caught.includes(selected) && selected !== nextStage())) return;
      battleResult = null; stage = selected; render(); $("[data-action=start]").focus({ preventScroll: true });
    }
  });
  root.addEventListener("change", (event) => {
    if (event.target.matches("[data-partner]")) {
      if (session || running) return;
      const partner = Number(event.target.value), p = progress();
      if (!p.caught.includes(partner)) return;
      p.partner = partner; saveData(); battleResult = null; render(); return;
    }
    if (!event.target.matches("[data-layout]")) return;
    pause();
    getData().typingLayout = event.target.value;
    saveData(); renderKeyboard();
  });
  document.addEventListener("keydown", (event) => {
    if (!isActive()) return;
    if (recognizeTypingLayout(event.code)) {
      detected = "jp";
      if (!getData().typingLayout || getData().typingLayout === "auto") renderKeyboard();
    }
    if (!running || event.repeat || event.ctrlKey || event.metaKey || event.altKey
      || event.target.closest("select, input, textarea, button")) return;
    if (event.key === "Escape") { event.preventDefault(); pause(); return; }
    if (event.isComposing || event.key === "Process" || event.keyCode === 229) {
      pause();
      $(".typing-feedback").textContent = "「英数」または「半角/全角」で、英字入力に きりかえてね。";
      return;
    }
    if (event.key.length !== 1) return;
    event.preventDefault();
    if (!isTraining()) {
      const livesBefore = session.lives;
      tick();
      if (!running || !session || session.lives !== livesBefore) return;
    }
    if (event.key.toLowerCase() !== session.keys[session.cursor]) {
      if (isTraining()) {
        session.mistakes += 1; persist();
        $(".typing-feedback").textContent = `だいじょうぶ。${displayKey(session.keys[session.cursor])}を おしてみよう。`;
      } else takeDamage("wrong");
      return;
    }
    if (isTraining()) {
      $(".typing-creature-wrap").classList.remove("typing-hop");
      void $(".typing-creature-wrap").offsetWidth;
      $(".typing-creature-wrap").classList.add("typing-hop");
    } else animateBattle("battle-attack");
    session.cursor += 1;
    if (!isTraining()) { session.remainingMs = KEY_TIME_MS; deadline = now() + KEY_TIME_MS; }
    if (session.cursor === session.keys.length) finish();
    else {
      persist(); updatePrompt(); renderBattleStatus();
      $(".typing-feedback").textContent = isTraining() ? "いいね！ なかまに ちかづいたよ。" : `${typingCreatureName(session.partner, progress().captures[session.partner] || 1)}の こうげき！ あいてに1ダメージ！`;
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden && isActive()) pause(); });
  window.addEventListener("blur", () => { if (isActive()) pause(); });
  window.addEventListener("pagehide", () => { if (isActive()) pause(); });
  return { open, leave: pause };
}
