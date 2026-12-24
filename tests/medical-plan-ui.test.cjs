const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const M = require('../src/medical-plan.js');
const O = require('../src/official-practice.js');
const S = require('../src/sat-official-model.js');
const Q = require('../src/quant-engine.js');
const C = require('../src/chemistry-content.js');
const V = require('../src/video-engine.js');
const B = require('../src/video-content.js');
const L = require('../src/video-links.js');
const I = require('../src/ielts-engine.js');
const R = require('../src/ielts-improvement-model.js');
const DAY = 86400000, NOW = Date.parse('2026-11-17T10:00:00Z');
const CK = C.key, IK = I.KEY, BK = 'hendrik-imat-bio-v1', PK = 'hendrik-physics-v1';
const PLAN_PREFS = 'opitasku-medical-guidance-v1';
const FEEDBACK_NOTICE = 'opitasku-ielts-feedback-notice-v1';
const script = fs.readFileSync(require.resolve('../src/today-plan.js'), 'utf8');

// Production home handlers with a small simulated DOM. No browser/layout claim.
class Element {
  constructor(tag) { this.tagName = tag; this.textContent = ''; this.children = []; this.listeners = {}; this.hidden = false; }
  append(...children) { this.children.push(...children); }
  setAttribute(key,value) { this[key]=value; }
  replaceChildren(...children) { this.children = [...children]; }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  focus() { this.focused = true; }
  scrollIntoView() { this.scrolled = true; }
  click() { this.listeners.click?.(); }
  querySelector(selector) { return this.all().find(x => x.tagName === selector) || null; }
  all() { return this.children.flatMap(x => [x, ...x.all()]); }
  text() { return this.textContent + this.children.map(x => x.text()).join(' '); }
}
function screen({modules = {}, prefs = {}, corrupt = false, medical = true, writeFailure = false, improvement = false, now = NOW} = {}) {
  const original = structuredClone(modules), local = new Map(Object.entries(prefs)), writes = [], subscriptions = {}, events = {};
  const target = new Element('section'), options = new Element('div'), welcome = new Element('section'), choices = new Element('div'), feedbackNotice = new Element('section');
  const ids = {'today-plan': target, 'home-options': options, 'video-welcome': welcome, 'subject-choices': choices, 'ielts-feedback-notice':feedbackNotice};
  let broken = corrupt;
  class Clock extends Date { static now() { return now; } }
  const context = {Date: Clock, Intl,
    document: {getElementById: id => ids[id] || null, createElement: tag => new Element(tag)},
    localStorage: {getItem: key => local.get(key) || null, setItem(key, value) { if(writeFailure)throw Error("Storage unavailable");writes.push([key, value]); local.set(key, value); }},
    BackupStore: {corrupt: () => broken, snapshot: () => ({modules})},
    BackupModel: {keys: [CK, IK, BK, PK, V.MODULE_ID]},
    StudySync: {subscribe(key, fn) { subscriptions[key] = fn; }, storage: {setItem() { throw Error('Home guidance must not write learner history.'); }}},
    VIDEO_CONTENT: B, VideoLinks: L, QuantEngine: Q, ChemistryContent: C, OfficialPractice: O, SatOfficial: S, location: {},
    addEventListener(name, fn) { events[name] = fn; }
  };
  if (medical) context.MedicalPlan = M;
  if (improvement) context.IELTSImprovementModel = R;
  context.window = context; context.globalThis = context;
  vm.runInNewContext(script, context, {filename: 'today-plan.js'});
  return {target, options, welcome, choices, feedbackNotice, modules, original, local, writes, location: context.location, pageshow:()=>events.pageshow(),storage:key=>events.storage({key}),
    find: label => [...target.all(),...options.all()].find(x => x.textContent === label),
    primary: () => target.children.find(x => x.tagName === 'a' && x.className === 'backup-primary'),
    refresh: key => subscriptions[key](),
    corrupt() { broken = true; events['backup-changed'](); }
  };
}
function productive(kind, at) {
  const state = I.fresh(), a = I.start(state, {kind, taskIds: ['own-' + kind], title: 'Synthetic own work'}, at - 1000);
  a.texts = {[a.taskIds[0]]: 'A deliberately written original practice response.'}; I.submit(state, [], at); return a;
}

test('IELTS focus is visible with a provisional date and longer options without starting any task', () => {
 const now=Date.parse('2026-11-30T10:00:00Z'),h=screen({now});
 assert.match(h.target.text(),/IELTS ON PRAEGU ESIKOHAL/);
 assert.match(h.options.text(),/esialgu 21\. detsembri/);
 assert.match(h.options.text(),/broneering ja eksami vorm on veel kinnitamata/);
 assert.match(h.primary().href,/ielts\.html\?guided=1&skill=/);
 assert.equal(h.find('Pikemad IELTS-i proovid ja kõik neli oskust').href,'./ielts.html#practice');
 assert.ok(h.find('Ava ametlik IELTS-i harjutus'));
 assert.deepEqual(h.modules,h.original);assert.equal(h.writes.length,0);
 h.find('IELTS · peidan soovituse 24 tunniks').click();
 assert.doesNotMatch(h.primary().href,/ielts/);
 assert.deepEqual(h.modules,h.original);
});
function chemistryState(at = NOW - 3 * DAY) {
  const state = Q.fresh(), a = Q.startSkill(state, C, at, 'concentration_dilution', 'dilution_amount_conservation');
  let q = Q.topic(C, a).questions[a.questionIndex]; a.selected = (q.answer + 1) % q.options.length; a.confidence = 'sure'; Q.submit(state, C, at + 1000); Q.beginCheck(state);
  q = Q.topic(C, a).questions[a.checkIndex]; a.checkSelected = (q.answer + 1) % q.options.length; Q.check(state, C, at + 2000); return state;
}
function modules() {
  return {[IK]: {...I.fresh(), sessions: [productive('writing', NOW - 9 * DAY), productive('speaking', NOW - 8 * DAY)]},
    [CK]: chemistryState(),
    [BK]: {version: 1, serial: 1, cards: {}, activeId: null, sessions: [{id: 'bio-old', concept: 'transport', stage: 'done', startedAt: NOW - DAY - 1000, answeredAt: NOW - DAY - 500, completedAt: NOW - DAY, correct: true, checkCorrect: true}]},
    [PK]: {version: 1, serial: 1, cards: {}, activeId: 'physics-check', sessions: [{id: 'physics-check', kind: 'quantitative', concept: 'pressure', stage: 'check', startedAt: NOW - 2 * DAY, answeredAt: NOW - 2 * DAY + 1000, selected: 1, correct: false, confidence: 'sure', completedAt: 0}]}};
}
function satState() {
  const state = V.fresh();
  for (const [i, id] of ['sat-linear-equation', 'sat-inferences', 'sat-linear-model', 'sat-transitions'].entries()) {
    const at = NOW - [3, 3, 2, 1][i] * DAY + i * 1000;
    const a = V.start(state, B, at - 100, id); a.selected = V.question(B, a).answer; a.confidence = 'sure'; V.submit(state, B, at);
  }
  return state;
}

test('home puts the medical next step before SAT and gives one primary recommendation', () => {
  const html = fs.readFileSync(require.resolve('../src/index.html'), 'utf8');
  assert.ok(html.indexOf('id="today-plan"') < html.indexOf('id="sat-home-title"'));
  const h = screen({modules: modules()});
  assert.equal(h.target.hidden, false);
  assert.equal(h.target.children.filter(x => x.tagName === 'a' && x.className === 'backup-primary').length, 1);
  assert.match(h.primary().href, /ielts\.html\?guided=1&skill=writing/);
  assert.match(html,/Meditsiiniõppe poole/);
  const pressure = h.options.all().find(x => x.tagName === 'a' && x.href?.includes('subject=physics'));
  assert.match(pressure.href, /concept=pressure/);
  assert.deepEqual(h.modules, h.original); assert.equal(h.writes.length, 0);
});

test('explicit 24-hour postponement changes browser preference only and leaves all drafts and learner history intact', () => {
  const h = screen({modules: modules()}), original = structuredClone(h.modules);
  h.find('IELTS · peidan soovituse 24 tunniks').click();
  assert.match(h.primary().href, /subject=chemistry/);
  assert.match(h.primary().href, /skill=dilution_amount_conservation/);
  assert.deepEqual(h.modules, original);
  assert.ok(h.writes.length > 0 && h.writes.every(([key]) => key === PLAN_PREFS));
  const prefs = JSON.parse(h.local.get(PLAN_PREFS));
  assert.equal(prefs.deferred.ielts, NOW + DAY);
});

test('real submitted work received through sync refreshes the recommended next subject without auto-starting it', () => {
  const state = modules(), h = screen({modules: state});
  state[IK].sessions.push(productive('writing', NOW - 1000));
  h.refresh(IK);
  assert.match(h.primary().href, /subject=chemistry/);
  assert.match(h.primary().href, /skill=dilution_amount_conservation/);
  assert.equal(state[CK].sessions.length, 1, 'rendering a new recommendation does not open a question');
  state[CK].sessions.push({...state[CK].sessions[0], id: 'chemistry-new', startedAt: NOW - 900, answeredAt: NOW - 800, checkAnsweredAt: NOW - 500, completedAt: NOW - 500});
  h.refresh(CK);
  assert.match(h.primary().href, /imat\.html\?guided=8/);
  assert.equal(h.writes.length, 0);
});

test('a targeted chemistry skill does not inherit an unrelated video solely from the same broad topic', () => {
  const state = modules(); state[IK].sessions.push(productive('writing', NOW - 1000));
  const a = Q.startSkill(state[CK], C, NOW - 2 * DAY, 'concentration_dilution', 'molarity_from_amount');
  let q = Q.topic(C, a).questions[a.questionIndex]; a.selected = (q.answer + 1) % q.options.length; a.confidence = 'sure';
  Q.submit(state[CK], C, NOW - 2 * DAY + 1000); Q.beginCheck(state[CK]);
  q = Q.topic(C, a).questions[a.checkIndex]; a.checkSelected = (q.answer + 1) % q.options.length; Q.check(state[CK], C, NOW - 2 * DAY + 2000);
  const help = L.suggestedHelp(state, B, NOW);
  assert.equal(help.videoId, 'i12-chem-molarity', 'fixture offers a video for another exact skill in the same topic');
  const h = screen({modules: state});
  assert.match(h.primary().href, /skill=dilution_amount_conservation/);
  assert.equal(h.find('Vaatan sobivat selgitust'), undefined);
});

test('SAT invitation stays secondary and Later/done never manufacture a score, submission or study day', () => {
  for (const action of ['Tuleta hiljem meelde', 'Olen proovi juba teinud']) {
    const state = modules(); state[V.MODULE_ID] = satState(); const h = screen({modules: state}), before = structuredClone(state);
    const link = h.find('Vaata SAT-i proovi ja järgmist sammu');
    assert.equal(link.href, './sat-official.html');
    assert.equal(link.target, undefined, 'local guidance uses the same tab');
    assert.match(h.options.text(), /iPhone’is saad jätkata/);
    h.find(action).click();
    if(action==='Tuleta hiljem meelde')assert.equal(h.find('Vaata SAT-i proovi ja järgmist sammu'), undefined);
    else assert.equal(h.location.href,'./sat-official.html');
    assert.deepEqual(state, before); assert.match(h.primary().href, /ielts\.html/);
    const prefs = JSON.parse(h.local.get(PLAN_PREFS));
    if (action === 'Tuleta hiljem meelde') assert.equal(prefs.satUntil, NOW + 7 * DAY);
    else assert.equal(prefs.satDoneAt, NOW);
    assert.ok(h.writes.every(([key]) => key === PLAN_PREFS));
  }
});

test('a newly unreadable store hides the old recommendation instead of presenting stale personal guidance', () => {
  const h = screen({modules: modules()}); assert.equal(h.target.hidden, false);
  h.corrupt(); assert.equal(h.target.hidden, true);
  assert.deepEqual(h.modules, h.original); assert.equal(h.writes.length, 0);
});

test('older clients without MedicalPlan retain the existing safe recommendation fallback', () => {
  const h = screen({modules: modules(), medical: false});
  assert.equal(h.target.hidden, false); assert.match(h.primary().href, /subject=physics/);
  assert.equal(h.find('Valin teise sammu'), undefined);
  assert.deepEqual(h.modules, h.original); assert.equal(h.writes.length, 0);
});


test('one official invitation follows real production, Later hides the whole invitation without changing work', () => {
 const state=modules();state[IK].sessions.push(productive('writing',NOW-1000));state[V.MODULE_ID]=satState();
 const h=screen({modules:state}),before=structuredClone(state);
 assert.ok(h.find('Vaata SAT-i proovi ja järgmist sammu'));
 assert.equal(h.find('Ava ametlik IELTS-i harjutus'),undefined);
 h.find('Tuleta hiljem meelde').click();
 assert.equal(h.find('Ava ametlik IELTS-i harjutus'),undefined);
 assert.equal(h.find('Vaata SAT-i proovi ja järgmist sammu'),undefined);
 assert.deepEqual(state,before);assert.ok(h.primary());
});

test('Home SAT preferences preserve unreadable bytes and do not claim a failed save succeeded',()=>{
 for(const config of [{prefs:{[PLAN_PREFS]:'{unreadable'}},{prefs:{[PLAN_PREFS]:JSON.stringify({deferred:{chemistry:NOW+DAY}})},writeFailure:true}]){
  const state=modules();state[V.MODULE_ID]=satState();const before=structuredClone(state),h=screen({modules:state,...config});
  const original=h.local.get(PLAN_PREFS);h.find('Olen proovi juba teinud').click();
  assert.equal(h.local.get(PLAN_PREFS),original);assert.equal(h.location.href,undefined);
  assert.match(h.options.text(),/Valikut ei saanud salvestada/);assert.ok(h.primary());
  assert.ok(h.find('Vaata SAT-i proovi ja järgmist sammu'));assert.deepEqual(state,before);
 }
});

test('Home back-cache and explicit postponement preserve SAT choices saved after the page first loaded',()=>{
 const state=modules(),h=screen({modules:state});
 const newer=S.saveReview({deferred:{physics:NOW+DAY}},['sat-linear-equation'],NOW-10);
 h.local.set(PLAN_PREFS,JSON.stringify(newer));
 h.find('IELTS · peidan soovituse 24 tunniks').click();
 const saved=JSON.parse(h.local.get(PLAN_PREFS));assert.deepEqual(saved.satReview,newer.satReview);
 assert.equal(saved.deferred.physics,NOW+DAY);assert.equal(saved.deferred.ielts,NOW+DAY);
 h.pageshow();assert.ok(h.find('Ava minu SAT-i järgmine samm'));assert.deepEqual(state,h.original);
});

test('real local review model guides home to saved feedback and then chemistry without another completion',()=>{
 const state=modules(),source=state[IK].sessions[0];
 state[IK].evaluations=[{id:'feedback-local-test',sessionId:source.id,at:NOW-DAY,kind:'writing',source:'Teacher',feedback:'Clarify the reason for the claim.'}];
 const h=screen({modules:state,improvement:true}),before=structuredClone(state);
 assert.match(h.primary().href,/ielts\.html\?guided=1&session=.*&review=1#improve/);
 assert.match(h.target.text(),/salvestatud tagasiside/);
 const localStorage={getItem:k=>h.local.get(k)||null,setItem:(k,v)=>h.local.set(k,v)};
 const result=R.save(localStorage,source,{text:'I now explain the specific reason for my claim.',focus:'Explain one reason.'},NOW,{complete:true});
 assert.equal(result.ok,true);
 h.pageshow();assert.match(h.primary().href,/subject=chemistry/);
 assert.deepEqual(state,before);assert.equal(h.writes.length,0);
});

test('corrupt local review storage retains study choices and falls back without discarding its bytes',()=>{
 const h=screen({modules:modules(),improvement:true,prefs:{[R.KEY]:'{broken'}});
 assert.ok(h.primary());assert.match(h.primary().href,/ielts\.html/);
 assert.doesNotMatch(h.primary().href,/review=1/);assert.equal(h.local.get(R.KEY),'{broken');
 h.find('IELTS · peidan soovituse 24 tunniks').click();assert.match(h.primary().href,/subject=chemistry/);
});

test('feedback invitation stays discoverable below the primary study action without changing its priority or learning records',()=>{
 const html=fs.readFileSync(require.resolve('../src/index.html'),'utf8');
 assert.ok(html.indexOf('id="ielts-feedback-notice"')>html.indexOf('id="today-plan"'));
 const h=screen({modules:modules(),improvement:true});
 assert.equal(h.feedbackNotice.hidden,false);assert.match(h.feedbackNotice.text(),/IELTS-i tagasiside siin äpis/);
 assert.match(h.feedbackNotice.text(),/kirja pandud Speaking/);assert.match(h.feedbackNotice.text(),/internetti/);
 assert.match(h.feedbackNotice.text(),/alati edasi õppida/);
 assert.equal(h.feedbackNotice.all().some(n=>n.role==='dialog'||n.disabled),false);
 assert.ok(h.primary());assert.deepEqual(h.modules,h.original);assert.equal(h.writes.length,0);
});

test('feedback invitation resumes a worked production draft before an older review and keeps its exact identity',()=>{
 const state=modules(),source=state[IK].sessions[0];
 state[IK].evaluations=[{id:'old-feedback',sessionId:source.id,at:NOW-DAY,kind:'writing',source:'Teacher',feedback:'Explain one reason.'}];
 const a=I.start(state[IK],{kind:'speaking',taskIds:['own-speaking-draft'],title:'Saved draft'},NOW-5000);
 a.texts={'own-speaking-draft':'A sentence I have already started.'};
 const h=screen({modules:state,improvement:true}),link=h.feedbackNotice.querySelector('a');
 assert.match(link.href,/skill=speaking/);assert.ok(link.href.includes('session='+encodeURIComponent(a.id)));
 assert.doesNotMatch(link.href,/review=1/);assert.deepEqual(state,h.original);assert.equal(h.writes.length,0);
});

test('feedback invitation opens an eligible submitted response even when chemistry is the daily next step',()=>{
 const state=modules(),source=productive('writing',NOW-1000);state[IK].sessions.push(source);
 const h=screen({modules:state,improvement:true});
 assert.match(h.primary().href,/subject=chemistry/);
 const link=h.feedbackNotice.querySelector('a');assert.ok(link.href.includes('session='+encodeURIComponent(source.id)));
 assert.match(link.href,/review=1#improve$/);assert.deepEqual(state,h.original);
 link.click();assert.equal(h.local.get(FEEDBACK_NOTICE),'dismissed');
 assert.deepEqual(state,h.original);assert.deepEqual(h.writes.map(x=>x[0]),[FEEDBACK_NOTICE]);
 h.pageshow();assert.equal(h.feedbackNotice.hidden,true);assert.match(h.primary().href,/subject=chemistry/);
});

test('new learner invitation enters one short productive task; guests do not select its topic or answer',()=>{
 for(const state of [{}, {[IK]:{...I.fresh(),sessions:[{...productive('writing',NOW-1000),participant:'guest'}]}}]){
  const h=screen({modules:state,improvement:true});
  assert.equal(h.feedbackNotice.querySelector('a').href,'./ielts.html?guided=1&skill=writing&practice=next');
  assert.deepEqual(state,h.original);assert.equal(h.writes.length,0);
 }
});

test('feedback notice dismissal survives reload and another-tab dismissal without hiding study choices',()=>{
 const h=screen({modules:modules(),improvement:true});
 h.feedbackNotice.all().find(n=>n.tagName==='button').click();assert.equal(h.feedbackNotice.hidden,true);
 assert.ok(h.primary());assert.deepEqual(h.writes.map(x=>x[0]),[FEEDBACK_NOTICE]);
 const reopened=screen({modules:modules(),prefs:Object.fromEntries(h.local),improvement:true});
 assert.equal(reopened.feedbackNotice.hidden,true);assert.ok(reopened.primary());assert.equal(reopened.writes.length,0);
 const other=screen({modules:modules()});other.local.set(FEEDBACK_NOTICE,'dismissed');other.storage(FEEDBACK_NOTICE);
 assert.equal(other.feedbackNotice.hidden,true);assert.ok(other.primary());
});

test('blocked or unreadable notice storage never alters work or prevents current-page dismissal',()=>{
 for(const config of [{writeFailure:true},{prefs:{[FEEDBACK_NOTICE]:'unexpected existing data'}}]){
  const h=screen({modules:modules(),...config}),old=h.local.get(FEEDBACK_NOTICE);
  h.feedbackNotice.all().find(n=>n.tagName==='button').click();h.pageshow();
  assert.equal(h.feedbackNotice.hidden,true);assert.equal(h.local.get(FEEDBACK_NOTICE),old);
  assert.ok(h.primary());assert.deepEqual(h.modules,h.original);
 }
 const corrupt=screen({modules:modules(),corrupt:true});
 assert.equal(corrupt.feedbackNotice.querySelector('a').href,'./ielts.html');
 assert.deepEqual(corrupt.modules,corrupt.original);assert.equal(corrupt.writes.length,0);
});


test('home offers direct new production beside a saved productive draft without rewriting or starting work',()=>{
 const now=Date.parse('2026-12-03T08:00:00Z'),state=modules();
 const draft=I.start(state[IK],{kind:'writing',taskIds:['saved-writing'],title:'Own saved answer'},now-2000);
 draft.texts={'saved-writing':'My own draft must remain saved.'};
 const before=structuredClone(state),h=screen({modules:state,now});
 assert.ok(h.primary().href.includes('session='+encodeURIComponent(draft.id)));
 const fresh=h.options.all().find(n=>n.tagName==='a'&&n.href?.includes('practice=new'));
 assert.ok(fresh);assert.equal(fresh.className,'backup-secondary');
 assert.match(fresh.href,/skill=writing|skill=speaking/);
 assert.match(h.options.text(),/Pooleli vastus ja tagasiside jäävad alles/);
 assert.deepEqual(state,before);assert.equal(h.writes.length,0);
 h.find('IELTS · peidan soovituse 24 tunniks').click();assert.match(h.primary().href,/subject=chemistry/);
 assert.equal(h.options.all().some(n=>n.href?.includes('practice=new')),false);
 assert.deepEqual(state,before);
});

test('the native subject picker and SAT stay available independently of the adaptive recommendation', () => {
  const html = fs.readFileSync(require.resolve('../src/index.html'), 'utf8');
  const picker = html.match(/<details id="subject-choices">([\s\S]*?)<\/details>/)[1];
  assert.match(picker, /Valin aine<\/summary>/);
  assert.equal((picker.match(/<a href=/g) || []).length, 9);
  assert.match(picker, /science\.html/);
  assert.match(html, /id="science-home"/);
  assert.doesNotMatch(picker, /<button|onclick|defer/);
  assert.match(html, /id="sat-home-title" href="\.\/sat\.html"/);
  assert.match(fs.readFileSync(require.resolve('../src/pocket-home.css'), 'utf8'), /\.pocket-home \[hidden\]\s*\{display:none!important/);
  const h = screen({modules: modules()});
  h.pageshow();
  assert.equal(h.writes.length, 0);
  h.corrupt();
  assert.equal(h.target.hidden, true);
  assert.equal(h.options.children.length, 0);
});

test('one click restores the hidden subject without touching saved work or unrelated preferences', () => {
  const h = screen({modules: modules()});
  const first = h.primary().href;
  h.find('IELTS · peidan soovituse 24 tunniks').click();
  assert.notEqual(h.primary().href, first);
  assert.deepEqual(JSON.parse(h.local.get(PLAN_PREFS)).deferred, {ielts: NOW+DAY});
  h.find('Taastan soovituse · IELTS').click();
  assert.equal(h.primary().href, first);
  assert.deepEqual(JSON.parse(h.local.get(PLAN_PREFS)).deferred, {});
  assert.deepEqual(h.modules, h.original);
  const keep = {physics: NOW+DAY, 'ielts:other': NOW+2*DAY};
  const prefs = {satReview: {enabled:true}, deferred: {...keep, ielts: NOW+DAY, 'ielts:writing': NOW+DAY, 'ielts-review:old': NOW+DAY}};
  const old = screen({modules: modules(), prefs:{[PLAN_PREFS]: JSON.stringify(prefs)}});
  old.find('Taastan soovituse · IELTS').click();
  assert.deepEqual(JSON.parse(old.local.get(PLAN_PREFS)), {satReview: prefs.satReview, deferred: keep});
  assert.deepEqual(old.modules,old.original);
});

test('winter starts with chemistry, and both SAT sections share explicit deferral and undo',()=>{
 const now=Date.parse('2027-01-05T10:00:00Z'),h=screen({now});
 assert.equal(h.feedbackNotice.hidden,true);
 assert.match(h.primary().href,/subject=chemistry/);
 assert.equal(h.find('Panen proovi tulemuse kirja').href,'./practice-log.html?exam=sat');
 assert.equal(h.writes.length,0);
 for(const name of ['Keemia','Bioloogia','Füüsika'])h.find(name+' · peidan soovituse 24 tunniks').click();
 assert.equal(h.primary().href,'./sat.html?section=maths');
 assert.ok(h.options.all().some(n=>n.href==='./sat-official.html'));
 h.find('SAT · peidan soovituse 24 tunniks').click();
 assert.equal(h.primary().href,'./index.html#subject-choices');
 assert.ok(!h.options.all().some(n=>n.href==='./sat-official.html'));
 h.primary().click();assert.ok(h.choices.open);
 assert.ok(h.primary());assert.match(h.target.text(),/Vali praegu/);
 h.find('Taastan soovituse · SAT').click();
 assert.equal(h.primary().href,'./sat.html?section=maths');
 assert.deepEqual(h.modules,h.original);
});
test('an optional practice-log link opens the matching exam and preferences never store marks',()=>{
 for(const [date,id] of [['2027-01-11','science'],['2027-01-18','imat'],['2027-01-25','academic']]){
  const now=Date.parse(date+'T09:00:00Z'),h=screen({now});
  assert.equal(h.find('Panen proovi tulemuse kirja').href,'./practice-log.html?exam='+id);
  assert.equal(h.writes.length,0);
  h.find('Olen proovi juba teinud').click();
  assert.deepEqual(JSON.parse(h.local.get(PLAN_PREFS)),{official:{[id]:{doneAt:now}},officialUntil:now+DAY});
  assert.equal(h.find('Panen proovi tulemuse kirja'),undefined);
  assert.deepEqual(h.modules,h.original);
 }
});
test('the reading route offers an English inference with feedback while a saved foundation answer stays intact',()=>{
 const E=require('../src/basics-engine.js'),bank=require('../src/basics-content.js'),state=E.fresh();
 const attempt=E.start(state,bank,NOW);attempt.selected=1;
 const raw=JSON.stringify(state),writes=[],main={};
 const context={window:{addEventListener(){},BASICS_CONTENT:bank,BasicsEngine:E},URLSearchParams,
   document:{getElementById:()=>main,addEventListener(){}},location:{hash:'#reading',search:''},
   localStorage:{getItem:k=>k===E.KEY?raw:null,setItem:(...args)=>writes.push(args)}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/basics.js'),'utf8'),context);
 assert.match(main.innerHTML,/Which conclusion is supported/);
 assert.match(main.innerHTML,/10 percentage points/);
 assert.match(main.innerHTML,/Both temperature and light changed/);
 assert.match(main.innerHTML,/href="#learn"/);
 for(const id of bank.readingPath)assert.ok(main.innerHTML.includes('data-value="'+id+'"'));
 assert.deepEqual(writes,[]);
});
