'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const create = require('../src/encouragement.js');
const KEY = 'opitasku-encouragement-local-v1';
const HUG = 'Isalt suur kalli ja musi. Olen sinu poolt.';
const at = day => Date.parse(day + 'T12:00:00Z');

function fixture(overrides = {}) {
  let time = overrides.time ?? at('2026-11-27'), roll = overrides.roll ?? 0.2, calls = 0;
  const values = new Map(), writes = [];
  const storage = overrides.storage || {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { writes.push(key); values.set(key, value); }
  };
  const options = {storage, now: () => time, random: () => { calls++; return roll; },
    model: {message: () => 'Selles ülesandes valisid sobiva seose.'}, ...overrides};
  const api = create(options);
  return {api, values, storage, writes, options, calls: () => calls,
    time(value) {time = typeof value === 'number' ? value : at(value);},
    roll(value) {roll = value;}, saved: () => JSON.parse(values.get(KEY)),
    args(key, extra = {}) { return {key, module: 'chemistry', session: {id: key, stage: 'done', completedAt: time, correct: false, checkCorrect: false}, ...extra}; },
    complete(key, extra = {}) { api.completed(key); return api.render(this.args(key, extra)); }
  };
}

test('a newly submitted wrong completed answer can receive affection, independent of factual praise', () => {
  const f = fixture({model: {message: () => ''}});
  const html = f.complete('chem-wrong');
  assert.ok(html.includes(HUG));
  assert.ok(html.includes('Isa palus sul seda aeg-ajalt näha.'));
  assert.ok(html.includes('🤗😘❤️'));
  assert.ok(!html.includes('study-encouragement-feedback'));
  assert.equal(f.calls(), 1);
  assert.deepEqual(f.writes, [KEY]);
  assert.equal(f.saved().shownDay, '2026-11-27');
});

test('old results, sync renders and duplicate completion signals never replay a hug', () => {
  const f = fixture();
  assert.ok(!f.api.render(f.args('old')).includes(HUG));
  assert.equal(f.calls(), 0);
  assert.ok(f.complete('new').includes(HUG));
  assert.ok(!f.api.render(f.args('new')).includes(HUG));
  assert.ok(!f.complete('new').includes(HUG));
  const reloaded = create(f.options);
  assert.ok(!reloaded.render(f.args('new')).includes(HUG));
  reloaded.completed('another-real-result');
  assert.ok(!reloaded.render(f.args('another-real-result')).includes(HUG));
  assert.equal(f.calls(), 1);
});

test('one skip decision per Tallinn day cannot be rerolled by answering more questions', () => {
  const f = fixture({roll: 0.8});
  assert.ok(!f.complete('first').includes(HUG));
  f.roll(0.1);
  for (let n = 0; n < 20; n++) assert.ok(!f.complete('more-' + n).includes(HUG));
  assert.equal(f.calls(), 1);
  assert.equal(f.saved().decidedDay, '2026-11-27');
  assert.equal(f.saved().shownDay, null);
  f.time('2026-11-28');
  assert.ok(f.complete('tomorrow').includes(HUG));
  assert.equal(f.calls(), 2);
});

test('Tallinn date, rather than UTC date, controls the next daily opportunity', () => {
  const f = fixture({time: Date.parse('2026-11-27T21:59:00Z')});
  assert.ok(f.complete('before-midnight').includes(HUG));
  f.time(Date.parse('2026-11-27T22:01:00Z'));
  assert.ok(f.complete('after-midnight').includes(HUG));
  assert.equal(f.saved().shownDay, '2026-11-28');
  assert.equal(f.saved().consecutive, 2);
});

test('three consecutive calendar-day greetings are followed by two quiet days', () => {
  const f = fixture();
  for (const day of ['2026-11-27', '2026-11-28', '2026-11-29']) {
    f.time(day); assert.ok(f.complete(day).includes(HUG));
  }
  assert.equal(f.saved().pauseUntil, '2026-12-01');
  for (const day of ['2026-11-30', '2026-12-01']) {
    f.time(day); assert.ok(!f.complete(day).includes(HUG));
  }
  assert.equal(f.calls(), 3);
  f.time('2026-12-02');
  assert.ok(f.complete('after-pause').includes(HUG));
  assert.equal(f.saved().consecutive, 1);
  assert.equal(f.calls(), 4);
});

test('absence produces neither catch-up messages nor multiple random decisions', () => {
  const f = fixture();
  f.complete('start');
  f.time('2026-12-08');
  const html = f.complete('return');
  assert.equal(html.split(HUG).length - 1, 1);
  assert.equal(f.calls(), 2);
  assert.equal(f.saved().consecutive, 1);
});

test('question, partial timed session, wrong-key and expired markers cannot queue greetings', () => {
  const f = fixture();
  f.api.completed('active');
  assert.equal(f.api.render(f.args('active', {session: {id: 'active', stage: 'question', completedAt: 0, timed: true}})), '');
  assert.ok(!f.api.render(f.args('active')).includes(HUG));
  f.api.completed('not-this-result');
  assert.ok(!f.api.render(f.args('other')).includes(HUG));
  assert.ok(!f.api.render(f.args('not-this-result')).includes(HUG));
  f.api.completed('expired');
  f.time(at('2026-11-27') + 10001);
  assert.ok(!f.api.render(f.args('expired')).includes(HUG));
  assert.equal(f.calls(), 0);
  f.api.completed('trial');
  assert.equal(f.api.render(f.args('trial', {module: 'trial'})), '');
  assert.equal(f.calls(), 0);
  assert.ok(f.complete('real-completion').includes(HUG));
});

test('a marker is not carried over midnight, and a clock rollback never yields another hug', () => {
  const f = fixture({time: Date.parse('2026-11-27T21:59:59Z')});
  f.api.completed('midnight');
  f.time(Date.parse('2026-11-27T22:00:01Z'));
  assert.ok(!f.api.render(f.args('midnight')).includes(HUG));
  assert.equal(f.calls(), 0);
  assert.ok(f.complete('new-day').includes(HUG));
  f.time('2026-11-26');
  assert.ok(!f.complete('clock-rollback').includes(HUG));
  assert.equal(f.calls(), 1);
});

test('guest, unidentified participant and trial records cannot receive personal encouragement', () => {
  const f = fixture();
  for (const extra of [{participant: 'guest'}, {participant: 'unknown'}, {id: 'trial-confirmed'}, {paperId: 'official-paper'}]) {
    const key = JSON.stringify(extra);
    const session = {...f.args(key).session, ...extra};
    assert.equal(f.complete(key, {session}), '');
  }
  assert.equal(f.calls(), 0);
  assert.equal(f.writes.length, 0);
});

test('storage read/write errors fail closed for hugs without hiding useful feedback', () => {
  for (const storage of [
    () => { throw Error('getter denied'); },
    {getItem() {throw Error('read denied');}, setItem() {throw Error('write denied');}},
    {getItem() {return null;}, setItem() {throw Error('quota');}}
  ]) {
    const f = fixture({storage});
    const html = f.complete('saved-learning-result');
    assert.ok(!html.includes(HUG));
    assert.ok(html.includes('Selles ülesandes valisid sobiva seose.'));
    assert.ok(html.includes('Julgustus'));
    assert.ok(html.includes('Õppimist saad jätkata.'));
  }
});

test('malformed local preferences are preserved, not replaced with a fresh random schedule', () => {
  const f = fixture();
  f.values.set(KEY, '{broken');
  assert.ok(!f.complete('answer').includes(HUG));
  assert.equal(f.values.get(KEY), '{broken');
  assert.equal(f.writes.length, 0);
});

test('model text is escaped and a missing or failed model cannot block completion UI', () => {
  const f = fixture({model: {message: () => '<img src=x onerror="bad()"> & "ok"'}});
  const html = f.complete('escaped');
  assert.ok(html.includes('&lt;img src=x onerror=&quot;bad()&quot;&gt; &amp; &quot;ok&quot;'));
  assert.ok(!html.includes('<img'));
  for (const model of [undefined, {message() {throw Error('optional model failed');}}]) {
    const other = fixture({model});
    assert.ok(other.complete('safe').includes(HUG));
  }
});

function documentFixture() {
  const listeners = {}, card = {hidden: false}, label = {textContent: ''}, status = {textContent: ''}, mount = {innerHTML: ''};
  const button = {
    action: 'toggle', attributes: {}, setAttribute(k, v) {this.attributes[k] = v;},
    getAttribute(k) {return k === 'data-encouragement-action' ? this.action : this.attributes[k];},
    closest(selector) { return selector === '[data-encouragement-hug]' ? card : this; },
    focus() {throw Error('must not move focus');}
  };
  const document = {
    readyState: 'complete',
    addEventListener(type, fn) {(listeners[type] ||= []).push(fn);},
    querySelectorAll(selector) {return ({
      '[data-encouragement-action="toggle"]': [button], '[data-encouragement-setting-label]': [label],
      '[data-encouragement-setting-status]': [status], '[data-encouragement-hug]': [card],
      '[data-encouragement-preferences]': [mount]
    })[selector] || [];}
  };
  return {document, button, card, label, status, mount, listeners,
    click(action) {button.action = action; for (const fn of listeners.click || []) fn({target: button});}
  };
}

test('delegated dismissal and settings work without focus, navigation, study state or replay', () => {
  const dom = documentFixture(), f = fixture({document: dom.document});
  f.api.install(); f.api.install();
  assert.equal(dom.listeners.click.length, 1);
  assert.ok(dom.mount.innerHTML.includes('Julgustus'));
  assert.ok(f.complete('first').includes(HUG));
  dom.click('dismiss');
  assert.equal(dom.card.hidden, true);
  assert.ok(!f.api.render(f.args('first')).includes(HUG));
  dom.click('toggle');
  assert.equal(f.saved().enabled, false);
  assert.equal(dom.button.attributes['aria-checked'], 'false');
  assert.equal(dom.label.textContent, 'väljas');
  f.time('2026-11-28');
  assert.ok(!f.complete('disabled-day').includes(HUG));
  dom.click('toggle');
  assert.equal(f.saved().enabled, true);
  assert.ok(!f.complete('reenabled-same-day').includes(HUG));
  f.time('2026-11-29');
  assert.ok(f.complete('later-day').includes(HUG));
  assert.deepEqual([...new Set(f.writes)], [KEY]);
  const restored = create(f.options);
  assert.ok(restored.preferences().includes('aria-checked="true"'));
});

test('disable still hides a card in memory when saving its preference fails', () => {
  const dom = documentFixture(), f = fixture({document: dom.document});
  f.api.install();
  assert.ok(f.complete('first').includes(HUG));
  f.storage.setItem = () => {throw Error('quota');};
  dom.click('toggle');
  assert.equal(dom.card.hidden, true);
  assert.equal(dom.label.textContent, 'väljas');
  assert.match(dom.status.textContent, /ei saanud salvestada/);
  f.time('2026-11-28');
  assert.ok(!f.complete('later').includes(HUG));
});

test('HTML loads optional UI before entry scripts and progress offers settings on quiet days', () => {
  for (const page of ['imat', 'quant', 'ielts', 'videos', 'progress']) {
    const html = fs.readFileSync(path.join(__dirname, '../src', page + '.html'), 'utf8');
    assert.ok(html.includes('href="./encouragement.css"'));
    assert.ok(html.indexOf('src="./encouragement-model.js"') < html.indexOf('src="./encouragement.js"'));
    assert.ok(html.indexOf('src="./encouragement.js"') < html.indexOf('src="./backup-storage.js"'));
    if (page === 'progress') assert.ok(html.includes('data-encouragement-preferences'));
  }
  const f = fixture({roll: 0.9});
  assert.ok(f.complete('quiet').includes('<summary>Julgustus</summary>'));
  assert.ok(!f.api.preferences().includes(HUG));
  const source = fs.readFileSync(path.join(__dirname, '../src/encouragement.js'), 'utf8');
  assert.ok(!/StudySync|fetch\(|\.focus\(|location\.|setTimeout|requestAnimationFrame|Audio\(/.test(source));
  const html = f.api.render(f.args('old'));
  assert.ok(!/role="dialog"|aria-modal|autofocus|<form/.test(html));
});

const photos={enabled:()=>true,url:slot=>['wrong','surprise','italy1','italy2'].includes(slot)?'blob:private-'+slot:''};
test('private photographs are rare substitutes, never extra greetings or extra attempts',()=>{
 const f=fixture({roll:0.025,familyPhotos:photos});
 const html=f.complete('wrong');assert.match(html,/src="blob:private-wrong"/);
 assert.doesNotMatch(html,/🤗😘❤️/);assert.match(html,/Väike nali isalt/);
 assert.equal(f.calls(),1);assert.equal(f.saved().photoDay,'2026-11-27');
 assert.doesNotMatch(f.complete('more'),/data-family-photo-reaction/);assert.equal(f.calls(),1);
 f.time('2026-11-28');assert.doesNotMatch(f.complete('too-soon'),/data-family-photo-reaction/);
 f.time('2026-12-04');assert.match(f.complete('after-cooldown'),/data-family-photo-reaction/);
});
test('the surprise picture can accompany correct or wrong scored results; first picture only wrong',()=>{
 const correct=fixture({roll:0.025,familyPhotos:photos});
 assert.match(correct.complete('right',{session:{id:'right',stage:'done',completedAt:at('2026-11-27'),checkCorrect:true}}),/blob:private-surprise/);
 const wrong=fixture({roll:0.075,familyPhotos:photos});
 assert.match(wrong.complete('wrong'),/blob:private-surprise/);
 const lessRare=fixture({roll:0.2,familyPhotos:photos});assert.match(lessRare.complete('normal-hug'),/🤗😘❤️/);
 assert.doesNotMatch(lessRare.complete('extra'),/data-family-photo-reaction/);
});
test('disabled, unavailable, rejected or network photo sources fall back to normal affection',()=>{
 for(const familyPhotos of [undefined,{enabled:()=>false,url:()=> 'blob:private'}, {enabled:()=>true,url:()=>''},{enabled:()=>true,url:()=> 'https://example.test/private.jpg'},{enabled(){throw Error('unavailable');}}]){
  const f=fixture({roll:0.025,familyPhotos});const html=f.complete('result');
  assert.doesNotMatch(html,/data-family-photo-reaction/);assert.match(html,/🤗😘❤️/);assert.equal(f.saved().photoDay,undefined);
 }
});
test('ungraded IELTS and blanks are not interpreted as wrong photo triggers',()=>{
 for(const session of [
  {kind:'writing',status:'submitted',wordCount:100},
  {kind:'speaking',status:'submitted',wordCount:100},
  {kind:'reading',results:[{correct:false,blank:true}]},
  {kind:'listening',results:[{correct:true,blank:false},{correct:false,blank:true}]},
  {kind:'reading',results:[{correct:false}]}
 ]){const f=fixture({roll:0.025,familyPhotos:photos});
  const html=f.complete('ielts',{module:'ielts',session:{id:'ielts',completedAt:at('2026-11-27'),...session}});
  assert.doesNotMatch(html,/data-family-photo-reaction/);
 }
 const f=fixture({roll:0.025,familyPhotos:photos});
 assert.doesNotMatch(f.complete('mixed-set',{module:'ielts',session:{id:'mixed-set',completedAt:at('2026-11-27'),kind:'reading',results:[{correct:true,blank:false},{correct:false,blank:false}]}}),/data-family-photo-reaction/);
});
test('private photo decision never changes submitted answers and never displays after failed preference save',()=>{
 const f=fixture({roll:0.025,familyPhotos:photos}),args=f.args('untouched'),before=JSON.stringify(args);
 f.api.completed('untouched');f.api.render(args);assert.equal(JSON.stringify(args),before);
 const broken=fixture({roll:0.025,familyPhotos:photos,storage:{getItem:()=>null,setItem(){throw Error('quota');}}});
 assert.doesNotMatch(broken.complete('failed'),/data-family-photo-reaction|🤗😘❤️/);
});

test('Italy photographs accompany only actual correct results without increasing daily opportunities',()=>{
 for(const [roll,slot] of [[0.045,'italy1'],[0.085,'italy2']]){
  const f=fixture({roll,familyPhotos:photos});
  const html=f.complete('positive',{session:{id:'positive',stage:'done',completedAt:at('2026-11-27'),checkCorrect:true}});
  assert.match(html,new RegExp('blob:private-'+slot));assert.match(html,/Üks samm korraga/);
  assert.equal(f.calls(),1);assert.equal((html.match(/data-family-photo-reaction/g)||[]).length,1);
  assert.doesNotMatch(f.complete('more'),/data-family-photo-reaction/);
  const wrong=fixture({roll,familyPhotos:photos});assert.doesNotMatch(wrong.complete('wrong'),/blob:private-italy/);
 }
 const onlyTwo={enabled:()=>true,url:slot=>['wrong','surprise'].includes(slot)?'blob:private-'+slot:''};
 const f=fixture({roll:0.085,familyPhotos:onlyTwo});
 assert.match(f.complete('older-pack',{session:{id:'older-pack',stage:'done',completedAt:at('2026-11-27'),checkCorrect:true}}),/blob:private-surprise/);
});

test('winter humour can follow either scored outcome without a failure or destination warning',()=>{
 const winterPhotos={enabled:()=>true,url:slot=>'blob:private-'+slot};
 for(const checkCorrect of [true,false]){
  const f=fixture({roll:0.095,familyPhotos:winterPhotos});
  const html=f.complete('winter',{session:{id:'winter',stage:'done',completedAt:at('2026-11-27'),checkCorrect}});
  assert.match(html,/blob:private-winter/);assert.match(html,/Väike talvetervitus isalt/);
  assert.doesNotMatch(html,/kaotad|ebaõnnest|Itaaliasse ei|pead rohkem/);
  assert.equal(f.calls(),1);assert.equal(f.saved().photoDay,'2026-11-27');
 }
});

test('seasonal congratulations use the existing optional slot once per paired browser without a mark',()=>{
  const f=fixture({time:at('2026-12-17'),paired:()=>true,roll:.9});
  assert.doesNotMatch(f.api.render(f.args('old')),/proovieksami/);
  const html=f.complete('fresh');
  assert.match(html,/matemaatika proovieksami/);
  assert.match(html,/study-hug-small/);
  assert.doesNotMatch(html,/\d+\s*\/\s*100|🤗|<img/);
  assert.deepEqual(f.writes,[KEY]);assert.equal(f.calls(),0);
  assert.doesNotMatch(f.complete('extra'),/proovieksami/);
  f.time('2026-12-18');
  const reload=create(f.options);
  reload.completed('later');
  assert.doesNotMatch(reload.render(f.args('later')),/proovieksami/);
  assert.equal(f.saved().winterGreeting,true);
});

test('no seasonal personal message for guests, unpaired, unavailable or disabled browsers or outside its window',()=>{
  const opts={time:at('2026-12-18'),paired:()=>true,roll:.9};
  for (const x of [{paired:()=>false},{paired(){throw Error('unavailable');}},{time:at('2027-01-01')},{storage:{getItem:()=>null,setItem(){throw Error('full');}}}]) {
    assert.doesNotMatch(fixture({...opts,...x}).complete('example'),/proovieksami/);
  }
  const f=fixture(opts);
  for (const extra of [{participant:'guest'},{id:'trial-unknown'},{paper:true},{stage:'question'}]) {
    assert.doesNotMatch(f.complete('x'+JSON.stringify(extra),{session:{stage:'done',completedAt:opts.time,...extra}}),/proovieksami/);
  }
  assert.equal(f.writes.length,0);
  for(const settings of [{enabled:false},{pauseUntil:'2026-12-19'}]){
    const g=fixture(opts);
    g.values.set(KEY,JSON.stringify({version:1,enabled:true,decidedDay:null,shownDay:null,pauseUntil:null,consecutive:0,...settings}));
    assert.doesNotMatch(g.complete('new'),/proovieksami/);
  }
});

test('a Milan line occasionally replaces a greeting and respects the same daily limit',()=>{
  const f=fixture({roll:.45});
  assert.match(f.complete('one'),/Milano poole/);
  assert.doesNotMatch(f.complete('two'),/Milano poole/);
  assert.equal(f.calls(),1);
});

test('one existing winter greeting celebrates both milestones, preserving the old seen marker', () => {
  const f = fixture({time:at('2026-12-22'), paired:()=>true});
  const html = f.complete('fresh');
  assert.match(html, /Matemaatika proovieksam.*IELTS-is ületasid oma eesmärgi/);
  assert.match(html, /study-hug-small/);
  assert.doesNotMatch(html, /\d+\s*\/\s*100|\d[.,]\d|<img|🤗/);
  assert.equal(f.saved().winterGreeting, true);
  assert.equal(f.saved().winCount, 1);
  assert.equal(f.calls(), 0);
  assert.doesNotMatch(f.complete('extra'), /data-encouragement-hug/);
  f.time('2027-01-04');
  assert.match(f.complete('too-soon'), /🤗/);
  f.time('2027-01-05');
  assert.match(f.complete('two-weeks'), /Matemaatika proovieksam läks sul/);

  const g = fixture({time:at('2026-12-17'), paired:()=>true});
  assert.match(g.complete('original'), /matemaatika proovieksami/);
  g.time('2026-12-28');
  const reload = create(g.options);
  reload.completed('later');
  const recent = reload.render(g.args('later'));
  assert.match(recent, /Ületasid IELTS-is/);
  assert.doesNotMatch(recent, /proovieksami/);
  assert.equal(g.calls(), 1);
  assert.equal(g.saved().winterGreeting, true);
});

test('fresh completions can show four distinct, spaced family notes without extra rolls or study changes', () => {
  const f = fixture({paired:()=>true});
  const notes = new Set();
  for (const [i, day] of ['2027-01-01','2027-01-15','2027-02-01','2027-02-18'].entries()) {
    f.time(day);
    const args = f.args('answer-' + i);
    const before = JSON.stringify(args);
    const reload = create(f.options);
    reload.completed(args.key);
    const html = reload.render(args);
    assert.equal(JSON.stringify(args), before);
    assert.match(html, /Selles ülesandes valisid sobiva seose/);
    const note = html.match(/<p class="study-hug-message">([^<]+)<\/p>/)[1];
    assert.match(note, i % 2 ? /matemaatika proovieksam/i : /IELTS/);
    assert.doesNotMatch(note, /\d/);
    notes.add(note);
    assert.equal(f.saved().winCount, i+1);
    assert.equal(f.saved().winDay, day);
    assert.doesNotMatch(f.complete('more-' + i), /data-encouragement-hug/);
    assert.equal(f.calls(), i+1);
  }
  assert.equal(notes.size, 4);
  f.time('2027-03-19');
  assert.match(f.complete('finished'), /🤗/);
  assert.deepEqual([...new Set(f.writes)], [KEY]);
  assert.doesNotMatch(f.values.get(KEY), /answer-|matemaatika|IELTS/);
});

test('the win slot cannot override quiet days, private photos, Milan or an expired window', () => {
  const f = fixture({time:at('2027-03-27'), paired:()=>true, roll:.8, familyPhotos:photos});
  assert.doesNotMatch(f.complete('quiet'), /data-encouragement-hug/);
  f.roll(.2);
  assert.doesNotMatch(f.complete('extra'), /data-encouragement-hug/);
  f.time('2027-03-28'); f.roll(.025);
  assert.match(f.complete('photo'), /blob:private-/);
  f.time('2027-03-29'); f.roll(.45);
  assert.match(f.complete('milan'), /Milano poole/);
  f.time('2027-04-01'); f.roll(.2);
  assert.match(f.complete('expired'), /🤗/);
  assert.equal(f.saved().winCount, undefined);
  assert.equal(f.calls(), 4);
});

test('win reminders require pairing, saved preferences, attribution, and permission on each occasion', () => {
  const opts = {time:at('2027-01-11'), paired:()=>true};
  for (const override of [{paired:()=>false},{paired(){throw Error('offline');}},
    {storage:{getItem:()=>null,setItem(){throw Error('full');}}}]) {
    assert.doesNotMatch(fixture({...opts,...override}).complete('new'), /IELTS|proovieksam/);
  }
  const f = fixture(opts);
  for (const extra of [{kind:'trial'}, {participant:'guest'}, {participant:'unknown'}, {id:'trial-demo'}]) {
    assert.equal(f.complete('excluded-' + JSON.stringify(extra), {session:{stage:'done', completedAt:opts.time, ...extra}}), '');
  }
  assert.equal(f.writes.length,0);
  for(const settings of [{enabled:false},{pauseUntil:'2027-01-11'},{winCount:2},{winDay:'2027-01-07',winCount:-1}]){
    const g=fixture(opts);
    const raw = JSON.stringify({version:1,enabled:true,decidedDay:null,shownDay:null,pauseUntil:null,consecutive:0,...settings});
    g.values.set(KEY,raw);
    assert.doesNotMatch(g.complete('new'),/data-encouragement-hug/);
    if (settings.winCount) assert.equal(g.values.get(KEY),raw);
  }
});
