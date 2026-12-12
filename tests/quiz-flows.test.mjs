// Run with: node tests/quiz-flows.test.mjs
import { readFileSync } from "node:fs";

const bank = readFileSync(new URL("../kanji-data.js", import.meta.url), "utf8").replaceAll("export const", "const");
const writingDataSource = readFileSync(new URL("../handwriting-data.js", import.meta.url), "utf8").replace(/^import .*;\n/gm, "").replaceAll("export ", "");
const writingWeakCharacters = new Function(bank + "\n" + writingDataSource + "\nreturn writingWeakCharacters;")();
const source = readFileSync(new URL("../app.js", import.meta.url), "utf8")
  .replace(/^import .*;\n/gm, "").replace("\ninit();", "\n");


function assert(v,m){if(!v)throw Error(m);}
let saved=null; let now=100;
function harness(){
 const tasks=[];const nodes=new Map();
 function node(){const classes=new Set();return {children:[],_html:"",set innerHTML(v){this._html=v;this.children=[]},get innerHTML(){return this._html},value:"",textContent:"",style:{},classList:{add(c){classes.add(c)},remove(c){classes.delete(c)},contains(c){return classes.has(c)},toggle(c,v){if(v)classes.add(c);else classes.delete(c)}},append(n){this.children.push(n)},addEventListener(){},closest(){return node()},querySelector(){return node()},focus(){},blur(){}}}
 const doc={querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s)},querySelectorAll(){return []},createElement:node,body:node()};
 const api=new Function("writingWeakCharacters","document","localStorage","performance","setTimeout","setInterval","clearInterval","clearTimeout","window",bank+"\n"+source+"\nreturn {state,els,levels,kanjiLevel,kanjiProgress,startQuiz,beginQuiz,renderQuestion,submitAnswer,submitKanjiAnswer,goNextAfterHint,startMistakeReview,finishQuiz,finishMistakeReview,makeQuestionSet,renderLesson,updateTimer,showScreen,goBack,multiplicationReading};")(writingWeakCharacters,doc,{getItem:()=>saved,setItem(k,v){saved=v}},{now:()=>now},(fn,ms)=>{tasks.push({fn,ms});return tasks.length},()=>1,()=>{},()=>{},{crypto:{randomUUID:()=> "id"}});
 api.state.sound=false;
 if(!api.state.data.players.length)api.state.data={players:[{id:"p",name:"p"}],currentPlayerId:"p",records:[]};
 return {...api,flush(ms){const matches=tasks.filter(t=>t.ms===ms);for(const t of matches){tasks.splice(tasks.indexOf(t),1);t.fn();}}};
}
let api=harness();
for(const a of [2,3,5]){
 api.state.mode="mul";api.startQuiz("multiply-learn-"+a);
 assert(api.state.lessonTable===a&&api.els.lessonEquation.innerHTML.includes(a+" × 1 = "+a),"lesson intro");
 for(let b=1;b<=10;b++){
  api.state.lessonGroups=b;api.renderLesson();
  assert(api.els.lessonEquation.innerHTML.includes(a+" × "+b+" = "+a*b),"lesson product");
  assert((api.els.lessonDemo.innerHTML.match(/class="multiplication-group(?: new-group)?"/g)||[]).length===b,"group count");
 }
 assert(api.els.lessonNextButton.disabled,"limit ten");
 api.beginQuiz("multiply-learn-"+a);
 assert(api.state.currentQuestions.every((q,i)=>q.a===a&&q.b===i+1),"sequential up to ten");
 for(let i=0;i<10;i++){
  const q=api.state.currentQuestions[i];
  assert(api.state.currentIndex===i,"index before");
  if(i>0)assert(api.els.learningHint.innerHTML.includes("= "+a*i),"previous answer cue");
  now+=1000;
  api.els.answerInput.value=String(i===3||i===9?q.answer+1:q.answer);api.submitAnswer();
  if(i===3||i===9){
   assert(api.state.correctionQuestion===q,"correction required");
   assert(api.state.answers.length===i+1&&!api.state.answers[i].correct,"one initial mark");
   api.goNextAfterHint();assert(api.state.currentIndex===i+1&&api.state.correctionQuestion,"cannot skip correction");
   const elapsed=api.state.elapsedMs;now+=5000;api.updateTimer();
   api.els.answerInput.value=String(q.answer+2);api.submitAnswer();
   assert(api.state.answers.length===i+1&&api.state.elapsedMs===elapsed,"no score or time from failed correction");
   api.els.answerInput.value=String(q.answer);api.submitAnswer();
   assert(!api.state.correctionQuestion&&!api.state.acceptingAnswer,"corrected");
   api.goNextAfterHint();
  }else api.goNextAfterHint();
 }
 assert(api.state.resultStats.score===8,"original score eight");
 assert(!api.els.reviewMistakesButton.hidden,"review button");
 const recordCount=api.state.data.records.length,answers=JSON.stringify(api.state.answers);
 api.startMistakeReview();
 assert(api.state.reviewing&&api.state.currentQuestions.length===2,"only two errors");
 for(let j=0;j<2;j++){
  const q=api.state.currentQuestions[j];
  api.els.answerInput.value=String(q.answer+1);api.submitAnswer();
  assert(api.state.currentIndex===j&&api.state.acceptingAnswer,"review retry stays");
  api.els.answerInput.value=String(q.answer);api.submitAnswer();
  api.submitAnswer();assert(api.state.currentIndex===j+1,"no double submit");
  api.goNextAfterHint();
 }
 assert(!api.state.reviewing&&api.state.reviewCompleted,"review finished");
 assert(api.state.data.records.length===recordCount&&JSON.stringify(api.state.answers)===answers,"review doesn't change records");
 assert(api.els.resultSummary.textContent.includes("8 / 10")&&api.els.resultSummary.textContent.includes("ふくしゅう 2もん"),"original result plus review");
 api.finishQuiz();assert(api.state.data.records.length===recordCount,"idempotent finish");
}
api.state.mode="kanji";api.startQuiz(api.kanjiLevel.id);
for(let i=0;i<20;i++){
 const q=api.state.currentQuestions[i];now+=1000;
 api.submitKanjiAnswer(i===0||i===19?q.distractors[0]:q.answer);
 if(i===6){
  api=harness();api.state.mode="kanji";api.startQuiz(api.kanjiLevel.id);
  assert(api.state.currentIndex===7,"kanji resume");
 }else api.goNextAfterHint();
}
assert(api.state.resultStats.score===18&&api.kanjiProgress().completed===20,"kanji initial score and progress");
const recordCount=api.state.data.records.length,progress=JSON.stringify(api.kanjiProgress());
api.startMistakeReview();
assert(api.state.currentQuestions.length===2,"kanji errors only");
for(let j=0;j<2;j++){
 const q=api.state.currentQuestions[j];
 api.submitKanjiAnswer(q.distractors[0]);assert(api.state.currentIndex===j,"kanji review stays on error");
 api.submitKanjiAnswer(q.answer);api.submitKanjiAnswer(q.answer);api.goNextAfterHint();
}
assert(api.state.reviewCompleted&&api.state.data.records.length===recordCount&&JSON.stringify(api.kanjiProgress())===progress,"kanji review no extra progress or records");
assert(api.els.resultSummary.textContent.includes("18 / 20"),"kanji original result");

for (const [mode, levelId] of [["add", "one-carry"], ["sub", "one-carry"]]) {
 api.state.mode=mode;api.beginQuiz(levelId);
 const recordCount=api.state.data.records.length;
 for (let i=0;i<10;i++) {
  const q=api.state.currentQuestions[i];
  api.els.answerInput.value=String(i===0?q.answer+1:q.answer);api.submitAnswer();
  if(i===0) {
   assert(api.state.correctionQuestion===q,"addition/subtraction correction");
   api.els.answerInput.value=String(q.answer);api.submitAnswer();api.goNextAfterHint();
  } else api.flush(260);
 }
 assert(api.state.data.records.length===recordCount+1&&api.state.resultStats.score===9,"addition/subtraction score");
 api.startMistakeReview();
 assert(api.state.currentQuestions.length===1,"addition/subtraction mistakes only");
 api.els.answerInput.value=String(api.state.currentQuestions[0].answer);api.submitAnswer();api.goNextAfterHint();
 assert(api.state.reviewCompleted&&api.state.data.records.length===recordCount+1,"addition/subtraction review no new record");
}
api.state.mode="mul";api.beginQuiz("multiply-2-3-5");
for(let i=0;i<10;i++) {
 api.els.answerInput.value=String(api.state.currentQuestions[i].answer);api.submitAnswer();api.flush(260);
}
assert(api.els.reviewMistakesButton.hidden&&api.state.resultStats.score===10,"no review for perfect score");
api.beginQuiz("one-multiply");
api.els.answerInput.value=String(api.state.currentQuestions[0].answer);api.submitAnswer();
api.showScreen("home");api.flush(260);
assert(!api.state.acceptingAnswer,"delayed next question cannot restart after leaving quiz");
// Full chants are visible in the lesson; unanswered questions never expose the product reading.
for(const a of [2,3,5]) {
 for(let b=1;b<=10;b++) {
  const prompt=api.multiplicationReading(a,b);
  const full=api.multiplicationReading(a,b,true);
  assert(full.startsWith(prompt+" ")&&full.length>prompt.length,"full chant includes product reading");
  if(b===10) assert(prompt.includes("かける じゅうは"),"ordinary reading for ten");
 }
}
assert(api.multiplicationReading(2,1,true)==="にいちが に","two times one chant");
assert(api.multiplicationReading(3,3,true)==="さざんが く","irregular three times three chant");
assert(api.multiplicationReading(3,6,true)==="さぶろく じゅうはち","irregular three times six chant");
assert(api.multiplicationReading(5,9,true)==="ごっく しじゅうご","irregular five times nine chant");
// Back follows pages, skips completed quizzes, and does not create or change records.
api.showScreen("home");assert(api.els.backButton.hidden,"no back on home");
api.showScreen("mathHome");api.startQuiz("multiply-learn-2");
api.state.lessonGroups=4;api.renderLesson();api.beginQuiz("multiply-learn-2");
assert(api.els.problemText.innerHTML.includes("<rt>にいちが</rt>"),"prompt-only furigana");
api.els.answerInput.value="2";api.submitAnswer();
assert(api.els.feedbackText.textContent.includes("にいちが に"),"full chant after success");
api.goBack();assert(api.state.screen==="lesson"&&api.state.lessonGroups===4,"back to lesson without losing group position");
api.goBack();assert(api.state.screen==="mathHome","lesson back to selection");
api.goBack();assert(api.state.screen==="home"&&api.els.backButton.hidden,"selection back home");
for(const screen of ["kanjiHome","writingHome","vision","reaction","sequence","flash","ranking"]) {
 api.showScreen(screen);assert(!api.els.backButton.hidden,"back available on "+screen);
 api.goBack();assert(api.state.screen==="home","back from "+screen);
}
api.showScreen("mathHome");api.state.mode="mul";api.beginQuiz("multiply-2-3-5");
for(let i=0;i<10;i++) {
 const q=api.state.currentQuestions[i];api.els.answerInput.value=String(i===0?q.answer+1:q.answer);api.submitAnswer();
 if(i===0){api.els.answerInput.value=String(q.answer);api.submitAnswer();api.goNextAfterHint();}else api.flush(260);
}
const countBeforeBack=api.state.data.records.length, scoreBeforeBack=JSON.stringify(api.state.resultStats);
api.showScreen("ranking");api.goBack();assert(api.state.screen==="result","ranking returns to result");
api.startMistakeReview();api.goBack();assert(api.state.screen==="result"&&!api.state.reviewing,"back exits review to result");
assert(api.state.currentQuestions===api.state.mainQuestions,"original questions restored after leaving review");
assert(api.state.data.records.length===countBeforeBack&&JSON.stringify(api.state.resultStats)===scoreBeforeBack,"back preserves records and score");
api.goBack();assert(api.state.screen==="mathHome","results back to selection, not completed quiz");
api.beginQuiz("multiply-2-3-5");
for(let i=0;i<10;i++){api.els.answerInput.value=String(api.state.currentQuestions[i].answer);api.submitAnswer();api.flush(260);}
api.beginQuiz("multiply-2-3-5");api.goBack();
assert(api.state.screen==="mathHome","new attempt cannot return to stale previous results");
api.showScreen("home");assert(api.state.screenHistory.length===0,"home clears history");
api.showScreen("kanjiHome");api.state.mode="kanji";api.startQuiz(api.kanjiLevel.id);
api.goBack();assert(api.state.screen==="kanjiHome","reading returns to kanji selection");
api.showScreen("writingHome");api.showScreen("writing");
api.goBack();assert(api.state.screen==="writingHome","writing returns to writing modes");
api.goBack();assert(api.state.screen==="kanjiHome","writing modes return to reading/writing selection");
api.goBack();assert(api.state.screen==="home","kanji selection returns home");
console.log("PASS: lessons ×1–×10, diagrams, previous answer cues, immediate corrections, final math and kanji error-only review, scores and time, duplicate answers and records, saved kanji resume and progress, furigana and page navigation.");

