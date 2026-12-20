import { writingLevelId, writingProgress, writingSession, saveWritingAnswer, saveWritingHint, writingWeakCharacters, acceptWritingAnswer } from "./handwriting-data.js?v=39";
import { loadHandwritingModel, recognizeHandwriting, judgeHandwriting, katakanaCandidates } from "./handwriting-model.js?v=39";

export function createHandwritingGame({ root, getData, saveData, currentPlayer, isActive, onRanking }) {
  root.innerHTML = `
    <div class="writing-status"><div><p class="eyebrow" id="writingProgress"></p><h2 id="writingTitle">かん字を かこう</h2></div><div class="status-pills"><span id="writingCounter"></span><span id="writingTime">0びょう</span></div></div>
    <p class="writing-note">まんなかに、おおきく かいてね。</p>
    <p id="writingLoading" role="status">じゅんびちゅう…。はじめだけ、よみこみに じかんが かかります。</p>
    <button id="writingReload" class="secondary-button" type="button" hidden>もういちど じゅんびする</button>
    <div id="writingExercise" hidden>
      <p id="writingGroup" class="eyebrow"></p><p id="writingSentence" class="writing-sentence"></p>
      <p id="writingModelHint" class="writing-model-hint" hidden></p>
      <div class="writing-pad"><canvas id="writingCanvas" width="320" height="320" aria-label="ここに かん字を かいてね"></canvas></div>
      <div class="writing-actions"><button id="writingUndo" class="secondary-button" type="button">ひとふで けす</button><button id="writingClear" class="secondary-button" type="button">ぜんぶ けす</button><button id="writingHint" class="secondary-button" type="button">おてほんを みる</button></div>
      <p id="writingFeedback" class="feedback" aria-live="polite"></p>
      <div class="writing-actions"><button id="writingCheck" class="primary-button" type="button">こたえる</button><button id="writingNext" class="primary-button" type="button" hidden>つぎへ</button><button id="writingLater" class="secondary-button" type="button">わからない・あとで</button></div>
      <details class="writing-diagnostics"><summary>おうちのかたへ：よみとりと きろく</summary><p id="writingDiagnostics">まだ よみとっていません。</p><p id="writingHistory"></p><div id="writingParentOverride" hidden><p>書けているのに読み取れないときは、おうちの方が確認して進められます。この問題の間違い判定は取り消します。</p><button id="writingAccept" class="secondary-button" type="button">正解にして次へ</button></div></details>
    </div><div id="writingResult" hidden></div>`;
  const el = Object.fromEntries([...root.querySelectorAll("[id]")].map((node) => [node.id.replace("writing", ""), node]));
  const ctx = el.Canvas.getContext("2d", { willReadFrequently: true });
  let mode = "learn", player, session, questions = [], index = 0, phase = "main", strokes = [], pointer = null;
  let ready = false, busy = false, token = 0, timer = null, startedAt = 0, elapsedMs = 0, finalStats = null;
  const isKatakana = () => mode.startsWith("katakana-");
  const isWeak = () => mode.endsWith("weak");
  const weakCharacters = () => writingWeakCharacters(getData(), player.id, isKatakana() ? "katakana" : "kanji");
  const characterCount = () => isKatakana() ? 46 : 80;
  const question = () => questions[index];
  const progress = () => writingProgress(getData(), player.id, mode);

  function clock() {
    el.Time.textContent = `${Math.floor((elapsedMs + (startedAt ? performance.now() - startedAt : 0)) / 1000)}びょう`;
  }
  function pauseClock() {
    if (startedAt) elapsedMs += performance.now() - startedAt;
    startedAt = 0;
    clearInterval(timer);
    timer = null;
    clock();
    if (phase === "main" && session) { session.elapsedMs = elapsedMs; saveData(); }
  }
  function resumeClock() {
    if (!startedAt && ready && phase !== "result" && isActive()) {
      startedAt = performance.now();
      timer = setInterval(clock, 250);
    }
  }
  function redraw() {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 320, 320);
    ctx.strokeStyle = "#17212b";
    ctx.fillStyle = "#17212b";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    strokes.forEach((stroke) => {
      ctx.beginPath(); ctx.arc(stroke[0].x, stroke[0].y, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(stroke[0].x, stroke[0].y);
      stroke.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
      ctx.stroke();
    });
  }
  function buttons() {
    const locked = !ready || busy;
    el.Check.disabled = locked || !strokes.length || pointer !== null;
    for (const name of ["Clear", "Undo", "Hint", "Later"]) el[name].disabled = locked;
    el.Next.disabled = locked;
    el.Accept.disabled = locked || !strokes.length || pointer !== null;
  }
  function point(event) {
    const box = el.Canvas.getBoundingClientRect();
    return { x: (event.clientX - box.left) / box.width * 320, y: (event.clientY - box.top) / box.height * 320 };
  }
  el.Canvas.style.touchAction = "none";
  el.Canvas.addEventListener("pointerdown", (event) => {
    if (!ready || busy || pointer !== null || phase === "result" || !isActive()) return;
    event.preventDefault();
    pointer = event.pointerId;
    el.Canvas.setPointerCapture(pointer);
    strokes.push([point(event)]);
    redraw(); buttons();
  });
  el.Canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointer) return;
    event.preventDefault();
    const events = event.getCoalescedEvents?.();
    for (const item of events?.length ? events : [event]) strokes[strokes.length - 1].push(point(item));
    redraw();
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) el.Canvas.addEventListener(name, (event) => {
    if (event.pointerId !== pointer) return;
    pointer = null; buttons();
  });
  el.Clear.addEventListener("click", () => { strokes = []; redraw(); el.Feedback.textContent = ""; buttons(); });
  el.Undo.addEventListener("click", () => { strokes.pop(); redraw(); buttons(); });
  el.Hint.addEventListener("click", () => {
    if (!ready || busy) return;
    el.ModelHint.hidden = !el.ModelHint.hidden;
    el.Hint.textContent = el.ModelHint.hidden ? "おてほんを みる" : "おてほんを かくす";
    if (!el.ModelHint.hidden && phase === "main") {
      saveWritingHint(getData(), player.id, index, mode);
      saveData(); updateHistory();
    }
  });

  function updateProgress() {
    const p = progress();
    el.Progress.textContent = isWeak()
      ? `${player.name} / にがての ふくしゅう・${p.completed} / ${p.order.length}もん`
      : `${player.name} / ${p.round}しゅうめ・${p.completed} / ${characterCount()}字`;
  }
  function updateHistory() {
    const stats = getData().writingStats?.[player.id]?.[question().answer];
    el.History.textContent = `この字の きろく：まちがい ${stats?.mistakes || 0}かい・わからない ${stats?.help || 0}かい`;
  }
  function render() {
    strokes = []; pointer = null; redraw();
    el.Feedback.textContent = "";
    el.ModelHint.hidden = !(phase === "main" && session.hints?.[index]);
    el.ModelHint.textContent = question().answer;
    el.Hint.textContent = el.ModelHint.hidden ? "おてほんを みる" : "おてほんを かくす";
    el.Hint.hidden = mode.endsWith("test") && phase !== "review";
    el.Next.hidden = true;
    el.Diagnostics.textContent = "まだ よみとっていません。";
    updateProgress(); updateHistory();
    el.Counter.textContent = `${phase === "review" ? "ふくしゅう " : ""}${index + 1} / ${questions.length}`;
    el.Title.textContent = isWeak() ? "にがてを れんしゅう" : mode.endsWith("learn") ? "おぼえる" : "テスト";
    el.Group.textContent = question().group;
    el.Group.hidden = isKatakana();
    el.ParentOverride.hidden = !isKatakana();
    el.Canvas.setAttribute?.("aria-label", isKatakana() ? "ここに カタカナを かいてね" : "ここに かん字を かいてね");
    const [before, after] = question().sentence.split("{}");
    el.Sentence.innerHTML = isKatakana()
      ? `<span class="writing-katakana-prompt">${question().reading}</span><span class="writing-katakana-instruction">を カタカナで かこう。</span>`
      : `${before}<ruby>□<rt>${question().reading}</rt></ruby>${after}`;
    el.Exercise.hidden = false; el.Result.hidden = true; el.Later.hidden = phase === "review";
    buttons(); resumeClock(); clock();
  }
  function remember(correct, deferred = false) {
    if (phase !== "main") return;
    saveWritingAnswer(getData(), player.id, index, correct, mode, { deferred });
    session.elapsedMs = elapsedMs;
    saveData(); updateProgress(); updateHistory();
  }
  el.Check.addEventListener("click", async () => {
    if (!ready || busy || !strokes.length || pointer !== null) return;
    const call = ++token;
    busy = true; buttons(); pauseClock(); el.Feedback.textContent = "よみとりちゅう…";
    try {
      const result = await recognizeHandwriting(el.Canvas);
      if (call !== token || !isActive()) return;
      const displayedCandidates = isKatakana() ? katakanaCandidates(result?.candidates) : result?.candidates;
      el.Diagnostics.textContent = displayedCandidates?.length
        ? `${displayedCandidates.slice(0, 5).map((c) => `${c.character} ${(c.score * 100).toFixed(1)}%`).join(" / ")}（${isKatakana() ? "カタカナ候補・元のスコア／" : ""}処理 ${Math.round(result.elapsedMs)}ms）`
        : "字を うまく よみとれませんでした。";
      const verdict = judgeHandwriting(result?.candidates, question().answer);
      if (verdict === "uncertain") {
        el.Feedback.textContent = "うまく よみとれなかったよ。まちがいには かぞえないよ。おおきく かきなおしてみてね。";
      } else {
        remember(verdict === "correct");
        el.Feedback.textContent = verdict === "correct" ? "せいかい！ よく かけたね。" : "おてほんを みて、もういちど かいてみよう。";
        el.ModelHint.hidden = false;
        el.Hint.textContent = "おてほんを かくす";
        el.Next.hidden = phase === "review" && verdict !== "correct";
        el.Next.textContent = index === questions.length - 1 ? "けっかを みる" : "つぎへ";
      }
    } catch {
      if (call === token && isActive()) el.Feedback.textContent = "よみとりに しっぱいしたよ。もういちど ためしてね。";
    } finally {
      if (call === token) { busy = false; buttons(); if (el.Next.hidden) resumeClock(); }
    }
  });
  el.Accept.addEventListener("click", () => {
    if (!isKatakana() || !ready || busy || !isActive() || phase === "result"
      || !strokes.length || pointer !== null) return;
    pauseClock();
    if (phase === "main") {
      if (!acceptWritingAnswer(getData(), player.id, index, mode)) return;
      session.elapsedMs = elapsedMs;
      saveData();
    }
    advance();
  });
  el.Later.addEventListener("click", () => {
    if (busy || phase !== "main") return;
    pauseClock(); remember(false, true); advance();
  });
  el.Next.addEventListener("click", () => { if (!busy && !el.Next.hidden) advance(); });
  function advance() {
    pauseClock(); index += 1;
    if (index < questions.length) render(); else finish();
  }

  function showResult() {
    phase = "result"; pauseClock();
    el.Exercise.hidden = true; el.Result.hidden = false; el.Counter.textContent = "おしまい";
    updateProgress();
    const p = progress();
    const continuation = isWeak() ? "つづきの ふくしゅう" : "つづきの 10もん";
    el.Result.innerHTML = `<div class="result-header"><h2>よく がんばったね！</h2><p>${finalStats.score} / ${finalStats.total} せいかい・${finalStats.seconds}びょう</p><p>おてほん・わからない：${finalStats.assisted}もん</p><p>${isWeak() ? "にがてな 字を れんしゅうしたね。" : p.completed === characterCount() ? `${characterCount()}字 ひとまわり！` : "つづきも また やってみよう。"}</p></div>
      <div class="writing-actions"><button class="primary-button" id="writingAgain" type="button">${continuation}</button>
      ${finalStats.mistakes.length ? `<button class="secondary-button" id="writingReview" type="button">わからない・まちがいを やりなおす（${finalStats.mistakes.length}もん）</button>` : ""}
      ${weakCharacters().length ? '<button class="secondary-button" id="writingWeak" type="button">にがてを れんしゅう</button>' : ""}
      ${!isWeak() ? '<button class="secondary-button" id="writingRanks" type="button">ランキング</button>' : ""}</div>`;
    el.Result.querySelector("#writingAgain").addEventListener("click", () => start(mode));
    el.Result.querySelector("#writingRanks")?.addEventListener("click", () => onRanking(writingLevelId(mode)));
    el.Result.querySelector("#writingWeak")?.addEventListener("click", () => start(isKatakana() ? "katakana-weak" : "weak"));
    el.Result.querySelector("#writingReview")?.addEventListener("click", () => {
      phase = "review"; questions = finalStats.mistakes; index = 0; elapsedMs = 0; render();
    });
  }
  function finish() {
    if (phase === "review") { showResult(); return; }
    const answers = session.answers;
    finalStats = {
      score: answers.filter((a) => a.correct).length,
      total: session.questions.length,
      assisted: answers.filter((a) => a.assisted).length,
      seconds: Math.max(1, Math.round(elapsedMs / 1000)),
      mistakes: session.questions.filter((q, i) => !answers[i]?.correct || answers[i]?.assisted),
    };
    const data = getData(), p = progress();
    if (!isWeak()) {
      const id = `writing-${mode}-${player.id}-${p.round}-${p.completed}`;
      if (!data.records.some((record) => record.id === id)) data.records.push({
        id, playerId: player.id, playerName: player.name, levelId: writingLevelId(mode), mode: "writing",
        score: finalStats.score, seconds: finalStats.seconds, questionCount: finalStats.total, createdAt: new Date().toISOString(),
      });
    }
    p.session = null;
    saveData(); showResult();
  }
  async function start(selectedMode = mode) {
    pauseClock();
    mode = typeof selectedMode === "string" ? selectedMode : mode;
    const call = ++token;
    player = { ...currentPlayer() }; ready = false; busy = false; phase = "main"; finalStats = null;
    session = writingSession(getData(), player.id, mode); saveData();
    el.Exercise.hidden = true; el.Result.hidden = true; el.Reload.hidden = true; el.Loading.hidden = false;
    if (!session) {
      phase = "result";
      updateProgress();
      el.Loading.textContent = isKatakana() ? "まちがえた 字は まだ ないよ。おぼえる・テストに ちょうせんしよう。" : "にがてな 字は まだ ないよ。おぼえる・テストに ちょうせんしよう。";
      return;
    }
    questions = session.questions; index = session.answers.length; elapsedMs = session.elapsedMs;
    el.Loading.textContent = "じゅんびちゅう…。はじめだけ、よみこみに じかんが かかります。";
    try {
      await loadHandwritingModel();
      if (call !== token || !isActive()) return;
      ready = true; el.Loading.hidden = true;
      if (index === questions.length) finish(); else render();
    } catch (error) {
      if (call !== token || !isActive()) return;
      el.Loading.textContent = "じゅんびが できなかったよ。つうしんを たしかめてね。";
      el.Reload.hidden = false;
      console.error("DaKanji initialization", error);
    }
  }
  el.Reload.addEventListener("click", () => start(mode));
  return {
    start,
    pause() { pauseClock(); pointer = null; token += 1; busy = false; },
    resume() { if (ready && phase !== "result") { buttons(); resumeClock(); } },
  };
}
