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
const STEPS = [
  ["fj", 2], ["fj", 3], ["fj", 5],
  ["dk", 2], ["fjdk", 3], ["fjdk", 5],
  ["sl", 2], ["fjdksl", 5], ["fjdksl", 8],
  ["a;", 2], ["fjdksla;", 5], ["fjdksla;", 8],
];
const FINGERS = {
  a: ["ひだりの こゆび", 0], s: ["ひだりの くすりゆび", 1],
  d: ["ひだりの なかゆび", 2], f: ["ひだりの ひとさしゆび", 3],
  j: ["みぎの ひとさしゆび", 6], k: ["みぎの なかゆび", 7],
  l: ["みぎの くすりゆび", 8], ";": ["みぎの こゆび", 9],
};
const displayKey = (key) => key.toUpperCase();
export function makeTypingLesson(stage, random = Math.random) {
  const [keys, count] = STEPS[Math.max(0, Math.min(STEPS.length - 1, stage))];
  // Include every new key in the short introduction, then mix for practice.
  return Array.from({ length: count }, (_, i) => count === 2 ? keys[i] : keys[Math.floor(random() * keys.length)]);
}
export function recognizeTypingLayout(code) {
  return ["IntlYen", "IntlRo", "Convert", "NonConvert", "KanaMode"].includes(code) ? "jp" : null;
}
function creatureArt(index, hidden = false) {
  const x = (index % 4) * 100 / 3, y = Math.floor(index / 4) * 50;
  return `<span aria-hidden="true" class="island-creature monster-sprite${hidden ? " undiscovered" : ""}" style="background-position:${x}% ${y}%"></span>`;
}
function creatureBadges(index) {
  return `<span class="monster-type" style="--monster-accent:${CREATURES[index][2]}">${CREATURES[index][3]}</span><span class="monster-rarity rarity-${RARITIES[index]}">${"★".repeat(RARITIES[index] + 1)} ${RARITY_NAMES[RARITIES[index]]}</span>`;
}
function creatureCard(index, found, available) {
  const [name, region, , , description] = CREATURES[index];
  return `<button class="typing-guide-card ${found ? "caught" : ""} rarity-card-${RARITIES[index]}" type="button" data-stage="${index}" ${available ? "" : "disabled"} aria-label="${found ? name + "と もういちど あそぶ" : available ? "つぎの ぼうけん" : "まだ であっていない なかま"}"><span class="typing-guide-number">No.${String(index + 1).padStart(3, "0")} · ${found ? "GET!" : available ? "つぎは ここ" : region}</span>${creatureArt(index, !found)}<strong>${found ? name : "？？？"}</strong><span class="monster-card-badges">${creatureBadges(index)}</span><span>${found ? description : `${STEPS[index][1]}文字で であえるよ`}</span></button>`;
}

export function createTypingGame({ root, getData, saveData, getPlayerId, isActive }) {
  let stage = 0, session = null, running = false, detected = null;
  const $ = (selector) => root.querySelector(selector);
  function progress() {
    const data = getData();
    data.typingProgress ||= {};
    const p = data.typingProgress[getPlayerId()] ||= { caught: [], session: null };
    p.caught = [...new Set((Array.isArray(p.caught) ? p.caught : []).filter((n) => Number.isInteger(n) && n >= 0 && n < STEPS.length))];
    return p;
  }
  function persist() { progress().session = session; saveData(); }
  function nextStage() { const caught = progress().caught; return STEPS.findIndex((_, i) => !caught.includes(i)); }
  function layout() { return getData().typingLayout === "us" ? "us" : getData().typingLayout === "jp" ? "jp" : detected || "jp"; }
  function open() {
    const p = progress();
    session = p.session;
    if (session && (!Number.isInteger(session.stage) || !STEPS[session.stage] || !Array.isArray(session.keys)
      || session.keys.length !== STEPS[session.stage][1] || !session.keys.every((k) => STEPS[session.stage][0].includes(k))
      || !Number.isInteger(session.cursor) || session.cursor < 0 || session.cursor >= session.keys.length)) session = null;
    stage = session ? session.stage : Math.max(0, nextStage());
    running = false;
    render();
  }
  function render() {
    const p = progress(), caught = p.caught.includes(stage), [keys, count] = STEPS[stage];
    root.innerHTML = `
      <div class="typing-heading"><div><p class="eyebrow">TINY ISLAND · はじめての タイピング</p><h2>ことこと島の なかまさがし</h2><p>ゆっくりで だいじょうぶ。キーを おして、なかまに あおう。</p></div>
        <span class="typing-collection-count"><small>COLLECTION</small>なかま ${p.caught.length} / ${STEPS.length}</span></div>
      <div class="typing-adventure">
        <div class="typing-scene" data-region="${Math.floor(stage / 3)}">
          <div class="typing-scene-top"><span>${CREATURES[stage][1]} · ${stage + 1} / ${STEPS.length}</span><span>じかんせいげん なし</span></div>
          <div class="monster-encounter"><span class="monster-encounter-label">${caught ? "YOUR PARTNER" : "NEW ENCOUNTER"}</span><strong>${CREATURES[stage][0]}</strong><span class="monster-encounter-badges">${creatureBadges(stage)}</span></div><div class="typing-cloud cloud-one"></div><div class="typing-cloud cloud-two"></div>
          <div class="typing-creature-wrap"><span class="monster-platform" aria-hidden="true"></span>${creatureArt(stage)}<span class="typing-sparkles" aria-hidden="true">✦　✧　✦</span></div>
          <div class="typing-scene-caption">${caught ? CREATURES[stage][0] + "と もういちど あそぼう" : "やせいの " + CREATURES[stage][0] + "が あらわれた！"}</div>
          <div class="typing-trail" aria-label="ぼうけんの すすみぐあい">${Array.from({ length: count }, (_, i) => `<span data-step="${i}">✦</span>`).join("")}</div>
        </div>
        <div class="typing-controls">
          <p class="eyebrow">ステップ ${stage + 1} · ${count}文字で なかまに</p>
          <h3>${stage % 3 === 0 ? "あたらしい キー" : "おぼえた キーで あそぼう"} <span class="typing-key-list">${[...keys].map(displayKey).join(" · ")}</span></h3>
          <div class="typing-prompt" tabindex="-1" aria-label="ここで キーボードを おしてね"><span class="typing-next-key">${displayKey(session ? session.keys[session.cursor] : keys[0])}</span><span class="typing-key-caption">じゅんびは いい？</span></div>
          <p class="typing-feedback" role="status" aria-live="polite">FとJの でっぱりに、ひとさしゆびを おこう。</p>
          <div class="typing-actions"><button type="button" class="primary-button" data-action="start">${session ? "つづきから" : "ぼうけんに でる"}</button><button type="button" class="secondary-button" data-action="pause" hidden>ひとやすみ</button></div>
          <p class="typing-small">1文字ずつ おしてね。まちがえても なかまは にげないよ。<br>パソコンの キーボードを つかってね（英数入力）。</p>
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
      <section class="typing-field-guide" aria-labelledby="typingGuideTitle"><div class="typing-guide-heading"><h3 id="typingGuideTitle">モンスターずかん <small>MONSTER DEX</small></h3><span>みつけた 子の ボタンで、もういちど あそべるよ</span></div>
        <div class="typing-guide-grid">${CREATURES.map((_, i) => creatureCard(i, p.caught.includes(i), p.caught.includes(i) || i === nextStage())).join("")}</div>
      </section>`;
    $("[data-layout]").value = getData().typingLayout || "auto";
    renderKeyboard();
    if (session) updatePrompt();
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
  function start() {
    session ||= { stage, keys: makeTypingLesson(stage), cursor: 0, mistakes: 0 };
    running = true;
    persist();
    $("[data-action=start]").hidden = true;
    $("[data-action=pause]").hidden = false;
    $(".typing-feedback").textContent = "色が ついた ゆびで、おしてみよう！";
    updatePrompt();
    $(".typing-prompt").focus({ preventScroll: true });
  }
  function pause() {
    if (!running) return;
    running = false;
    $("[data-action=start]").hidden = false;
    $("[data-action=start]").textContent = "つづきから";
    $("[data-action=pause]").hidden = true;
    $(".typing-feedback").textContent = "ひとやすみ。つづきは とってあるよ。";
  }
  function finish() {
    running = false;
    const p = progress(), first = !p.caught.includes(stage), mistakes = session.mistakes;
    if (first) p.caught.push(stage);
    session = null;
    persist();
    $(".typing-adventure").classList.add("typing-success");
    $(".typing-next-key").textContent = "✦";
    $(".typing-key-caption").textContent = first ? "ゲット！ ずかんに とうろく！" : "また あそべたね！";
    $(".typing-feedback").textContent = `${CREATURES[stage][0]}と なかまに なった！ ${mistakes === 0 ? "ぜんぶ いっかいで おせたね。" : "さいごまで がんばったね。"}`;
    $(".typing-scene-caption").textContent = CREATURES[stage][0];
    root.querySelectorAll("[data-step]").forEach((el) => el.classList.add("done"));
    $(".typing-collection-count").innerHTML = `<small>COLLECTION</small>なかま ${p.caught.length} / ${STEPS.length}`;
    $("[data-action=pause]").hidden = true;
    const button = $("[data-action=start]");
    button.hidden = false;
    button.dataset.action = "next";
    button.textContent = nextStage() < 0 ? "ずかんを みよう" : "つぎの ぼうけんへ";
    highlight();
    // Refresh collection without replacing the result or moving keyboard focus.
    const temp = document.createElement("div");
    temp.innerHTML = creatureCard(stage, true, true);
    $(`[data-stage="${stage}"]`).replaceWith(temp.firstElementChild);
    const next = nextStage();
    if (next >= 0) {
      const card = $(`[data-stage="${next}"]`);
      card.disabled = false;
      card.setAttribute("aria-label", "つぎの ぼうけん");
      card.querySelector(".typing-guide-number").textContent = `No.${String(next + 1).padStart(3, "0")} · つぎは ここ`;
    } else $(".typing-scene-caption").textContent = "12ひき みんなと なかまに なった！";
  }
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    if (button.dataset.action === "start") start();
    else if (button.dataset.action === "pause") pause();
    else if (button.dataset.action === "next") {
      stage = Math.max(0, nextStage()); render();
      if (nextStage() < 0) $(".typing-field-guide").scrollIntoView({ behavior: "smooth", block: "start" });
      else $("[data-action=start]").focus({ preventScroll: true });
    } else if (button.dataset.stage !== undefined) {
      if (running || session) { $(".typing-feedback").textContent = "いまの ぼうけんを おえてから、あそぼう。"; return; }
      stage = Number(button.dataset.stage); render(); $("[data-action=start]").focus({ preventScroll: true });
    }
  });
  root.addEventListener("change", (event) => {
    if (!event.target.matches("[data-layout]")) return;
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
      $(".typing-feedback").textContent = "「英数」または「半角/全角」で、英字入力に きりかえてね。";
      return;
    }
    if (event.key.length !== 1) return;
    event.preventDefault();
    if (event.key.toLowerCase() !== session.keys[session.cursor]) {
      session.mistakes += 1; persist();
      $(".typing-feedback").textContent = `だいじょうぶ。${displayKey(session.keys[session.cursor])}を おしてみよう。`;
      return;
    }
    $(".typing-creature-wrap").classList.remove("typing-hop");
    void $(".typing-creature-wrap").offsetWidth;
    $(".typing-creature-wrap").classList.add("typing-hop");
    session.cursor += 1;
    if (session.cursor === session.keys.length) finish();
    else {
      persist(); updatePrompt();
      $(".typing-feedback").textContent = "いいね！ なかまに ちかづいたよ。";
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden && isActive()) pause(); });
  window.addEventListener("blur", () => { if (isActive()) pause(); });
  return { open, leave: pause };
}
