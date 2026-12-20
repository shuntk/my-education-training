// Run with: node tests/handwriting.test.mjs
import { readFileSync } from "node:fs";
const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const bank = read("kanji-data.js").replaceAll("export const", "const");
const dataSource = read("handwriting-data.js").replace(/^import .*;\n/, "").replaceAll("export ", "");
const gradingSource = read("handwriting-model.js").slice(read("handwriting-model.js").indexOf("const lookalikes")).replaceAll("export ", "");
const controllerSource = read("handwriting.js").replace(/^import .*;\n/gm, "").replace("export ", "");
function assert(value, message) { if (!value) throw new Error(message); }
const api = new Function(bank + "\n" + dataSource + "\n" + gradingSource + "\nreturn {kanjiQuestions, gradeOneKanji, writingGroups, writingProgress, writingSession, saveWritingAnswer, saveWritingHint, writingWeakCharacters, judgeHandwriting, katakanaCandidates, acceptWritingAnswer};")();
let data = {};
for (const mode of ["learn", "test"]) {
  const seen = [];
  for (let run = 0; run < 8; run++) {
    const session = api.writingSession(data, "p", mode);
    assert(session.questions.length === 10, "ten characters per session");
    assert(api.writingSession(data, "p", mode) === session, "reuse unfinished session");
    for (let i = 0; i < 10; i++) {
      seen.push(session.questions[i].answer);
      assert(api.saveWritingAnswer(data, "p", i, i % 2 === 0, mode), "save first attempt");
      assert(!api.saveWritingAnswer(data, "p", i, true, mode), "duplicate never advances");
      data = JSON.parse(JSON.stringify(data));
      assert(api.writingSession(data, "p", mode).answers.length === i + 1, "persist and resume");
    }
    api.writingProgress(data, "p", mode).session = null;
  }
  assert(new Set(seen).size === 80, "exactly 80 unique characters per cycle");
  if (mode === "learn") assert(seen.join("") === api.writingGroups.map(g => g.characters).join(""), "learn follows groups");
  api.writingSession(data, "p", mode);
  assert(api.writingProgress(data, "p", mode).round === 2, "next cycle");
}
assert(api.writingProgress(data, "p", "learn") !== api.writingProgress(data, "p", "test"), "separate mode progress");
assert(api.writingProgress(data, "p") !== api.writingProgress(data, "other"), "separate players");
for (const [candidates, expected, verdict] of [
  [[], "一", "uncertain"],
  [[{character:"一", score:0.9}], "一", "correct"],
  [[{character:"ニ", score:0.8}], "二", "correct"],
  [[{character:"人", score:0.9}, {character:"一", score:0.02}], "一", "incorrect"],
  [[{character:"人", score:0.5}, {character:"一", score:0.2}], "一", "uncertain"],
]) assert(api.judgeHandwriting(candidates, expected) === verdict, "conservative grading and identical glyphs");

let now = 100, active = true, response = [], saves = 0, rankingLevel;
const nodes = new Map();
function node(id = "") {
  const events = {};
  const n = {id, style:{}, hidden:false, disabled:false, textContent:"", innerHTML:"", events,
    addEventListener(name, fn) { events[name] = fn; },
    getContext() { return {fillRect(){}, beginPath(){}, arc(){}, fill(){}, moveTo(){}, lineTo(){}, stroke(){}}; },
    getBoundingClientRect() { return {left:0, top:0, width:320, height:320}; },
    setPointerCapture(){},
    querySelector(selector) { if (!nodes.has(selector)) nodes.set(selector, node(selector.slice(1))); return nodes.get(selector); },
    querySelectorAll() { return [...this.innerHTML.matchAll(/id="(writing[^" ]+)"/g)].map(m => this.querySelector("#"+m[1])); },
  };
  return n;
}
const root = node();
const create = new Function("loadHandwritingModel", "recognizeHandwriting", "performance", "setInterval", "clearInterval", bank+"\n"+dataSource+"\n"+gradingSource+"\n"+controllerSource+"\nreturn createHandwritingGame;")(
  async()=>{}, async()=>({candidates:response,elapsedMs:10}), {now:()=>now}, ()=>1, ()=>{}
);
data = {records:[]};
const game = create({root, getData:()=>data, saveData:()=>saves++, currentPlayer:()=>({id:"child", name:"なまえ"}), isActive:()=>active, onRanking(level){rankingLevel=level;}});
const el = (name) => nodes.get("#writing"+name);
const click = (name) => el(name).events.click();
function draw() {
  const event = {pointerId:1, clientX:50, clientY:50, preventDefault(){}};
  el("Canvas").events.pointerdown(event); el("Canvas").events.pointerup(event);
}
await game.start("learn");
assert(el("ModelHint").hidden && !el("Hint").hidden, "learning hides sample until requested");
assert(el("Check").disabled, "blank cannot submit");
draw(); response = [{character:"一", score:0.9}]; now+=1000; await click("Check"); click("Next");
assert(el("ModelHint").textContent === "二", "next character");
draw(); response = [{character:"人", score:0.9}, {character:"二",score:0.01}]; await click("Check");
assert(api.writingProgress(data,"child").session.answers[1].correct === false, "first incorrect retained");
response = [{character:"二",score:0.9}]; await click("Check"); click("Next");
assert(api.writingProgress(data,"child").completed === 2, "retry not counted twice");
assert(data.writingStats.child["二"].mistakes === 1, "count incorrect question once across retries");
assert(el("ModelHint").hidden, "new learning question hides answer");
click("Hint"); click("Hint"); click("Hint");
assert(data.writingStats.child["三"].help === 1, "repeated hints count once");
await game.start("learn");
assert(!el("ModelHint").hidden && el("Counter").textContent.includes("3 / 10"), "requested hint survives resume");
draw(); response=[{character:"三",score:0.9}]; await click("Check"); click("Next");
for(let i=3;i<10;i++) click("Later");
assert(data.records.length===1 && data.records[0].score===2 && data.records[0].questionCount===10, "original score and single record");
const original = JSON.stringify(data);
click("Ranks");
assert(rankingLevel === "kanji-handwriting-learn-grade-one-10", "ranking opens current mode");
click("Review");
assert(el("Counter").textContent.includes("1 / 9"), "incorrect, hinted-but-correct, and deferred characters reviewed");
for(let i=0;i<9;i++) {
  assert(el("ModelHint").hidden, "review starts without sample");
  draw(); response=[{character:el("ModelHint").textContent,score:0.9}]; await click("Check"); click("Next");
}
assert(JSON.stringify(data)===original, "review preserves score and cycle progress");
await game.start("test");
assert(el("ModelHint").hidden && el("Hint").hidden, "test hides sample and hint");
assert(api.writingProgress(data,"child","test").completed===0 && api.writingProgress(data,"child","learn").completed===10, "modes separate in controller");
draw(); response=[{character:"?",score:0.1}]; await click("Check");
assert(api.writingProgress(data,"child","test").completed===0 && el("Next").hidden, "uncertain recognition never marks wrong or advances");
const normalProgress = JSON.stringify({learn:api.writingProgress(data,"child","learn"),test:api.writingProgress(data,"child","test")});
const statsBeforeWeak = JSON.stringify(data.writingStats);
const recordsBeforeWeak = data.records.length;
await game.start("weak");
assert(el("Title").textContent === "にがてを れんしゅう", "weak practice starts");
const weakSession = api.writingProgress(data,"child","weak").session;
assert(weakSession.questions.length === 9 && weakSession.questions[0].answer === "二", "weak mode uses only recorded difficulties, prioritizing mistakes");
for (const q of weakSession.questions) {
  draw(); response=[{character:q.answer,score:0.9}]; await click("Check"); click("Next");
}
assert(JSON.stringify({learn:api.writingProgress(data,"child","learn"),test:api.writingProgress(data,"child","test")})===normalProgress, "weak practice never advances normal cycles");
assert(JSON.stringify(data.writingStats)===statsBeforeWeak && data.records.length===recordsBeforeWeak, "weak successes keep cumulative counts and original rankings");
active=false;game.pause();const paused=JSON.stringify(data);now+=10000;game.resume();
assert(JSON.stringify(data)===paused, "leaving does not advance");
assert(saves>0, "progress persisted");

const many = {writingStats:{p:{}}};
const manyCharacters = [...api.writingGroups.map(g=>g.characters).join("")].slice(0,15);
manyCharacters.forEach((c,i)=>{many.writingStats.p[c]={mistakes:15-i,help:0};});
const seenWeak=[];
while(api.writingProgress(many,"p","weak").round === 0 || api.writingProgress(many,"p","weak").completed < api.writingProgress(many,"p","weak").order.length) {
  const session=api.writingSession(many,"p","weak");
  assert(session.questions.length>0 && session.questions.length<=10, "weak practice caps sessions at ten");
  for(let i=0;i<session.questions.length;i++) {
    seenWeak.push(session.questions[i].answer);
    api.saveWritingAnswer(many,"p",i,true,"weak");
  }
  api.writingProgress(many,"p","weak").session=null;
}
assert(new Set(seenWeak).size===15 && seenWeak.length===17, "cover every weak character once per reading, up to two");
assert(seenWeak.filter(c=>c==="一").length===1 && seenWeak.filter(c=>c==="人").length===2, "one-reading characters never repeat; multi-reading characters get two");
assert(api.writingWeakCharacters(many,"other").length===0, "difficulty counts belong to player");
assert(api.writingSession({},"new","weak")===null, "empty weak mode produces no questions");
const mixed = {writingStats:{p:{"一":{mistakes:3,help:0},"学":{mistakes:2,help:0},"草":{mistakes:1,help:0}}}};
const mixedSession=api.writingSession(mixed,"p","weak");
assert(mixedSession.questions.map(q=>q.answer).join("")==="一学学草草", "weak characters remain grouped and prioritized");
assert(mixedSession.questions.filter(q=>q.answer==="学").map(q=>q.reading).join(",")==="まな,がっ", "practice learning and school readings together");
assert(mixedSession.questions.filter(q=>q.answer==="草").map(q=>q.reading).join(",")==="くさ,そう", "practice grass and grassland readings together");
assert(new Set(mixedSession.questions.map(q=>q.id)).size===5, "no duplicate question in weak pass");

const rotating={writingStats:{p:{"日":{mistakes:2,help:0},"生":{mistakes:1,help:0}}}};
const readings={日:new Set(),生:new Set()};
for(let pass=0;pass<2;pass++) {
  const session=api.writingSession(rotating,"p","weak");
  assert(session.questions.length===4,"at most two per multi-reading character in each pass");
  for(let i=0;i<session.questions.length;i++) {
    const q=session.questions[i];readings[q.answer].add(q.readingKey);
    api.saveWritingAnswer(rotating,"p",i,true,"weak");
  }
  api.writingProgress(rotating,"p","weak").session=null;
}
assert(readings.日.size===3 && readings.生.size===4,"later passes cover third and fourth readings");

const boundary={writingStats:{p:{"学":{mistakes:1,help:0}}}};
[..."一二三四五六七八九"].forEach(c=>{boundary.writingStats.p[c]={mistakes:2,help:0};});
const boundaryFirst=api.writingSession(boundary,"p","weak");
assert(boundaryFirst.questions.length===9,"keep the two questions together when only one batch slot remains");
for(let i=0;i<9;i++)api.saveWritingAnswer(boundary,"p",i,true,"weak");
api.writingProgress(boundary,"p","weak").session=null;
const boundaryNext=api.writingSession(boundary,"p","weak");
assert(boundaryNext.questions.length===2 && boundaryNext.questions.every(q=>q.answer==="学"),"continue with both readings in next batch");

const oldQuestion=api.kanjiQuestions.find(q=>q.answer==="学");
const oldWeakSession={questions:[oldQuestion],answers:[],elapsedMs:0};
const oldWeak={writingStats:{p:{"学":{mistakes:1,help:0}}},writingProgress:{p:{weak:{round:1,order:["学"],completed:0,session:oldWeakSession}}}};
assert(api.writingSession(oldWeak,"p","weak")===oldWeakSession,"preserve an in-progress legacy weak session");
api.saveWritingAnswer(oldWeak,"p",0,true,"weak");api.writingProgress(oldWeak,"p","weak").session=null;
assert(api.writingSession(oldWeak,"p","weak").questions.length===2,"apply two-reading policy after legacy session ends");

const approved=new Set(api.gradeOneKanji);
const keys=new Set();
for(const q of api.kanjiQuestions) {
  assert((q.sentence.match(/\{\}/g)||[]).length===1,"exactly one target blank");
  assert(!q.sentence.includes(q.answer),"the prompt never reveals the target character elsewhere");
  assert(approved.has(q.answer) && q.distractors.length===2 && new Set([q.answer,...q.distractors]).size===3,"three distinct grade-one choices");
  for(const c of (q.sentence+q.distractors.join("")).match(/[\u3400-\u9fff]/gu)||[])assert(approved.has(c),"all other kanji must belong to approved 80");
  const key=q.answer+":"+q.readingKey;
  assert(!keys.has(key),"one question per canonical reading");keys.add(key);
}
for(const character of "一二三四五六七八九十百千円")assert(api.kanjiQuestions.filter(q=>q.answer===character).length===1,"do not expand number variants");
assert(api.kanjiQuestions.find(q=>q.id==="kanji-98").answer==="玉","existing question IDs remain stable");
assert(api.kanjiQuestions.find(q=>q.sentence==="{}校で べんきょうする。").readingKey==="がく","surface gemination keeps canonical reading");
const cumulative = {};
const q = api.writingSession(cumulative,"p").questions[0];
api.saveWritingHint(cumulative,"p",0);
api.saveWritingAnswer(cumulative,"p",0,false);
api.saveWritingAnswer(cumulative,"p",0,false);
api.writingProgress(cumulative,"p","test").session = {questions:[q],answers:[],elapsedMs:0};
api.saveWritingAnswer(cumulative,"p",0,false,"test");
assert(cumulative.writingStats.p[q.answer].mistakes===2 && cumulative.writingStats.p[q.answer].help===1, "mistakes accumulate across modes but not repeated submissions");
const legacy={writingProgress:{p:{learn:{round:1,order:["一","二"],completed:1,session:{questions:[{id:"old",answer:"一"},{id:"next",answer:"二"}],answers:[{id:"old",correct:false}],elapsedMs:0}}}}};
assert(api.saveWritingHint(legacy,"p",1), "old sessions can store new hints");
assert(api.saveWritingAnswer(legacy,"p",1,true) && legacy.writingProgress.p.learn.session.answers[1].assisted, "old progress resumes with new assistance metadata");
assert(!api.writingWeakCharacters(legacy,"p").some(c=>c.character==="一"), "do not invent historical error counts");
console.log("PASS: handwriting 80-character cycles, separate modes and players, saved resume, first scores, uncertain recognition, review, optional hints, cumulative difficulty counts and independent weak practice.");

// Katakana shares the writing flow but keeps independent progress and rankings.
const labels = JSON.parse(read("models/dakanji/labels.json"));
for (const mode of ["katakana-learn", "katakana-test"]) {
  const kanaData = {};
  const seen = [];
  for (let run = 0; run < 5; run++) {
    const session = api.writingSession(kanaData, "kana", mode);
    assert(session.questions.length === (run === 4 ? 6 : 10), "katakana final batch has six questions");
    for (const [index, q] of session.questions.entries()) {
      assert(labels.includes(q.answer), "recognizer supports every katakana");
      assert(q.reading === String.fromCharCode(q.answer.charCodeAt(0) - 0x60), "hiragana prompt");
      seen.push(q.answer);
      api.saveWritingAnswer(kanaData, "kana", index, true, mode);
    }
    assert(api.writingSession(JSON.parse(JSON.stringify(kanaData)), "kana", mode).answers.length === session.questions.length, "katakana resumes saved answers");
    api.writingProgress(kanaData, "kana", mode).session = null;
  }
  assert(new Set(seen).size === 46, "all 46 katakana without repeats");
  assert(api.writingProgress(kanaData, "kana", "learn").completed === 0, "kanji progress stays separate");
  if (mode === "katakana-learn") assert(seen.join("") === "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン", "katakana learn order");
}
for (const [kana, kanji] of [["カ", "力"], ["ニ", "二"], ["タ", "夕"], ["ロ", "口"]]) {
  assert(api.judgeHandwriting([{character:kanji, score:0.9}], kana) === "correct", "identical katakana glyphs accepted");
}
console.log("PASS: katakana coverage, prompts, saved resume, separate progress and lookalike grading.");

for (const [candidates, expected, verdict] of [
  [[{character:"ア", score:0.25}], "ア", "correct"],
  [[{character:"亜", score:0.3}, {character:"ア", score:0.2}], "ア", "correct"],
  [[{character:"二", score:0.22}], "ニ", "correct"],
  [[{character:"ツ", score:0.3}, {character:"シ", score:0.2}], "シ", "uncertain"],
  [[{character:"ソ", score:0.85}, {character:"ン", score:0.02}], "ン", "incorrect"],
  [[{character:"ア", score:0.03}], "ア", "uncertain"],
  [[{character:"亜", score:0.7}, {character:"ア", score:0.13}], "ア", "correct"],
  [[{character:"亜", score:0.2}, {character:"阿", score:0.19}, {character:"安", score:0.18}, {character:"ア", score:0.17}], "ア", "correct"],
  [[{character:"一", score:0.25}], "一", "uncertain"],
]) assert(api.judgeHandwriting(candidates, expected) === verdict, "kana tolerance with score and competing-kana guards");
console.log("PASS: forgiving katakana grading, competing kana, noise and unchanged kanji thresholds.");

const kanaCandidates = api.katakanaCandidates([
  {character:"力", score:0.2}, {character:"カ", score:0.15},
  {character:"二", score:0.1}, {character:"ニ", score:0.1},
  {character:"亜", score:0.4}, {character:"ガ", score:0.01},
]);
assert(kanaCandidates.length === 2 && kanaCandidates[0].character === "カ", "only basic kana, aliases merged");
assert(Math.abs(kanaCandidates[0].score - 0.35) < 1e-9, "combine identical glyph scores");
assert(api.judgeHandwriting([{character:"力", score:0.09}, {character:"カ", score:0.07}, {character:"ナ", score:0.03}], "カ") === "correct", "combined evidence is graded");
assert(api.judgeHandwriting([{character:"亜", score:0.99}, {character:"ア", score:0.001}], "ア") === "uncertain", "tiny filtered score never becomes correct");
assert(api.judgeHandwriting([{character:"シ", score:0.2}, {character:"ツ", score:0.19}], "シ") === "uncertain", "near-tied kana stay uncertain");
console.log("PASS: kana-only candidates, merged aliases, low-evidence and ambiguous-input guards.");

const kanaWeakData = { writingStats: { child: {
  ...Object.fromEntries([..."アイウエオカキクケコサ"].map((character, index) => [character, { mistakes: index + 1, help: 0 }])),
  シ: { mistakes: 0, help: 3 }, 学: { mistakes: 9, help: 0 },
} } };
assert(api.writingSession({}, "child", "katakana-weak") === null, "no kana mistakes means no practice session");
assert(api.writingWeakCharacters(kanaWeakData, "other", "katakana").length === 0, "kana mistakes separate by player");
assert(api.writingWeakCharacters(kanaWeakData, "child", "katakana").length === 11, "kana practice excludes kanji and help-only records");
const weakKana = api.writingSession(kanaWeakData, "child", "katakana-weak");
assert(weakKana.questions.length === 10 && weakKana.questions[0].answer === "サ", "kana mistakes ranked and batched");
api.saveWritingAnswer(kanaWeakData, "child", 0, true, "katakana-weak");
assert(api.writingSession(JSON.parse(JSON.stringify(kanaWeakData)), "child", "katakana-weak").answers.length === 1, "kana weak saved resume");
for (let i = 1; i < 10; i++) api.saveWritingAnswer(kanaWeakData, "child", i, true, "katakana-weak");
api.writingProgress(kanaWeakData, "child", "katakana-weak").session = null;
assert(api.writingSession(kanaWeakData, "child", "katakana-weak").questions.length === 1, "remaining kana practice batch");
assert(api.writingProgress(kanaWeakData, "child", "katakana-learn").completed === 0
  && api.writingProgress(kanaWeakData, "child", "katakana-test").completed === 0, "kana weak leaves normal cycles unchanged");
console.log("PASS: kana mistake-only practice, ranking by mistakes, batches, saved resume and separate progress.");

for (const [expected, recognized] of [["コ", "ロ"], ["コ", "口"], ["ロ", "コ"]]) {
  assert(api.judgeHandwriting([{character:recognized, score:0.95}, {character:expected, score:0.01}], expected) === "uncertain", "ko/ro confusion is never recorded as a mistake");
}
assert(api.judgeHandwriting([{character:"コ", score:0.8}, {character:"ロ", score:0.1}], "コ") === "correct", "clear ko is still accepted");
// Exercise the real controller path, including persistent first-attempt counts.
active = true;
const koSession = api.writingSession(data, "child", "katakana-learn");
koSession.questions = [{id:"katakana-コ",answer:"コ",reading:"こ",sentence:"{} を カタカナで かこう。",group:"カぎょう"}];
koSession.answers = [];
await game.start("katakana-learn");
const beforeUncertainKo = JSON.stringify(data);
for (const recognized of ["ロ", "口"]) {
  draw(); response = [{character:recognized,score:0.95},{character:"コ",score:0.01}];
  await click("Check");
  assert(JSON.stringify(data) === beforeUncertainKo, "unreadable ko leaves stats, answers, score and progress untouched");
  assert(el("Feedback").textContent.includes("まちがいには かぞえない"), "explain uncertain attempt is uncounted");
  assert(el("Next").hidden, "uncertain ko stays on the same question");
}
draw(); response = [{character:"コ",score:0.9}]; await click("Check");
assert(koSession.answers.length === 1 && koSession.answers[0].correct, "correct rewrite counts as first answer");
assert(!data.writingStats?.child?.コ?.mistakes, "recognizer confusion never increments ko mistakes");
console.log("PASS: ko/ro ambiguity and uncounted uncertain controller attempts followed by a correct rewrite.");

for (const [expected, recognized] of [["フ", "ワ"], ["ワ", "フ"]]) {
  assert(api.judgeHandwriting([{character:recognized,score:0.95},{character:expected,score:0.01}], expected) === "uncertain", "fu/wa confusion stays ungraded, not accepted as correct");
}
assert(api.judgeHandwriting([{character:"厶",score:0.7},{character:"ム",score:0.1}], "ム") === "correct", "identical kanji component is merged into mu");
assert(api.katakanaCandidates([{character:"厶",score:0.4},{character:"ム",score:0.3}])[0].character === "ム", "mu diagnostics display kana");
assert(api.judgeHandwriting([{character:"ム",score:0.2},{character:"マ",score:0.19}], "ム") === "uncertain", "ambiguous mu stays ungraded");
assert(api.judgeHandwriting([{character:"フ",score:0.9},{character:"ワ",score:0.05}], "フ") === "correct", "clear fu still accepted");
const fuSession = api.writingSession(data, "child", "katakana-test");
fuSession.questions = [{id:"katakana-フ",answer:"フ",reading:"ふ",sentence:"{} を カタカナで かこう。",group:"ハぎょう"}];
fuSession.answers = [];
await game.start("katakana-test");
const beforeFu = JSON.stringify(data);
for (let attempt = 0; attempt < 2; attempt++) {
  draw(); response = [{character:"ワ",score:0.95},{character:"フ",score:0.01}]; await click("Check");
  assert(JSON.stringify(data) === beforeFu && el("Next").hidden, "fu misread as wa does not change saved stats or advance");
}
draw(); response = [{character:"フ",score:0.9}]; await click("Check");
assert(fuSession.answers.length === 1 && fuSession.answers[0].correct, "fu rewrite is first scored answer");
console.log("PASS: fu/wa ambiguity, mu glyph equivalence and uncounted failed recognition attempts.");

const manualData = {writingStats:{p:{ア:{mistakes:4,help:0}}}};
api.writingSession(manualData,"p","katakana-learn");
api.saveWritingAnswer(manualData,"p",0,false,"katakana-learn");
assert(manualData.writingStats.p.ア.mistakes === 5, "initial mistaken grading counted");
assert(api.acceptWritingAnswer(manualData,"p",0,"katakana-learn"), "parent can override current mistake");
assert(manualData.writingStats.p.ア.mistakes === 4, "override removes only this attempt's mistake");
api.acceptWritingAnswer(manualData,"p",0,"katakana-learn");
assert(manualData.writingStats.p.ア.mistakes === 4, "repeat override does not remove earlier mistakes");
assert(api.writingProgress(manualData,"p","katakana-learn").completed === 1, "override does not double advance");
assert(api.acceptWritingAnswer(manualData,"p",1,"katakana-learn"), "ungraded attempt can be accepted");
assert(api.writingProgress(manualData,"p","katakana-learn").session.answers[1].manual, "parent override recorded");
api.writingProgress(data,"child","katakana-learn").session = null;
await game.start("katakana-learn");
assert(!el("ParentOverride").hidden, "parent override visible for kana");
const manualSession = api.writingProgress(data,"child","katakana-learn").session;
const manualIndex = manualSession.answers.length;
draw(); click("Accept");
assert(manualSession.answers[manualIndex].correct && manualSession.answers[manualIndex].manual, "controller accepts and advances");
await game.start("learn");
assert(el("ParentOverride").hidden, "kana override hidden for kanji");
console.log("PASS: parent correction, preserved older mistakes, first-attempt scoring and manual next action.");
