// Run with: node tests/handwriting.test.mjs
import { readFileSync } from "node:fs";
const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const bank = read("kanji-data.js").replaceAll("export const", "const");
const dataSource = read("handwriting-data.js").replace(/^import .*;\n/, "").replaceAll("export ", "");
const gradingSource = read("handwriting-model.js").slice(read("handwriting-model.js").indexOf("const lookalikes")).replace("export ", "");
const controllerSource = read("handwriting.js").replace(/^import .*;\n/gm, "").replace("export ", "");
function assert(value, message) { if (!value) throw new Error(message); }
const api = new Function(bank + "\n" + dataSource + "\n" + gradingSource + "\nreturn {writingGroups, writingProgress, writingSession, saveWritingAnswer, judgeHandwriting};")();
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
assert(!el("ModelHint").hidden && el("ModelHint").textContent === "一", "learning shows sample");
assert(el("Check").disabled, "blank cannot submit");
draw(); response = [{character:"一", score:0.9}]; now+=1000; await click("Check"); click("Next");
assert(el("ModelHint").textContent === "二", "next character");
draw(); response = [{character:"人", score:0.9}, {character:"二",score:0.01}]; await click("Check");
assert(api.writingProgress(data,"child").session.answers[1].correct === false, "first incorrect retained");
response = [{character:"二",score:0.9}]; await click("Check"); click("Next");
assert(api.writingProgress(data,"child").completed === 2, "retry not counted twice");
for(let i=2;i<10;i++) click("Later");
assert(data.records.length===1 && data.records[0].score===1 && data.records[0].questionCount===10, "original score and single record");
const original = JSON.stringify(data);
click("Ranks");
assert(rankingLevel === "kanji-handwriting-learn-grade-one-10", "ranking opens current mode");
click("Review");
assert(el("Counter").textContent.includes("1 / 9"), "only incorrect/deferred characters reviewed");
for(let i=0;i<9;i++) {
  draw(); response=[{character:el("ModelHint").textContent,score:0.9}]; await click("Check"); click("Next");
}
assert(JSON.stringify(data)===original, "review preserves score and cycle progress");
await game.start("test");
assert(el("ModelHint").hidden && el("Hint").hidden, "test hides sample and hint");
assert(api.writingProgress(data,"child","test").completed===0 && api.writingProgress(data,"child","learn").completed===10, "modes separate in controller");
draw(); response=[{character:"?",score:0.1}]; await click("Check");
assert(api.writingProgress(data,"child","test").completed===0 && el("Next").hidden, "uncertain recognition never marks wrong or advances");
active=false;game.pause();const paused=JSON.stringify(data);now+=10000;game.resume();
assert(JSON.stringify(data)===paused, "leaving does not advance");
assert(saves>0, "progress persisted");
console.log("PASS: handwriting 80-character cycles, separate modes and players, saved resume, first scores, uncertain recognition, review and hints.");
