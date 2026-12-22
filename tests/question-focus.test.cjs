const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = name => fs.readFileSync(require.resolve('../src/' + name), 'utf8');
const focus = require('../src/question-focus.js');
const videos = require('../src/video-content.js');
const physics = require('../src/quant-content.js').subjects.physics;
const chemistry = require('../src/chemistry-content.js');
const imat = require('../src/imat-english.js')(require('../src/imat-content.js'));
const Q = require('../src/quant-engine.js');
const I = require('../src/imat-engine.js');
const V = require('../src/video-engine.js');

test('only ordinary practice pages load the optional reading guide before their entry script', () => {
  for (const page of ['quant','sat','videos','imat']) {
    const html = source(page + '.html');
    assert.match(html, /question-focus\.js" defer>[\s\S]+data-study-entry=/);
  }
  for (const page of ['imat-trial','ielts','sat-official','geometry-sprint'])
    assert.doesNotMatch(source(page + '.html'), /question-focus/);
});

test('each authored SAT, video, chemistry and physics item has a silent, read-only review', () => {
  for (const [subject, topics] of [['video', videos.videos], ['physics', physics.topics], ['chemistry', chemistry.topics]]) {
    for (const q of topics.flatMap(t => t.questions)) {
      const copy = structuredClone(q);
      const html = focus.render(subject, copy);
      assert.match(html, /^<details class="question-focus" lang="et"><summary>/, q.id || q.skill);
      assert.match(html, /Sõnastus[\s\S]*Seos/);
      assert.doesNotMatch(html, /<button|<input|<form|<a |data-action|data-coach| open[ >]/);
      assert.deepEqual(copy, q);
    }
  }
  assert.equal(focus.render('video', {id:'unmapped', prompt:'no'}), '');
  assert.equal(focus.render('maths', {skill:'mass_ratio_transfer', prompt:'no'}), '');
  assert.equal(focus.render('imat', null), '');
  assert.doesNotMatch(focus.render('chemistry', {skill:'mass_ratio_transfer', prompt:'<img src=x>'}), /<img/);
  assert.doesNotMatch(source('question-focus.js'), /localStorage|indexedDB|addEventListener|fetch\(|\.expose\(|\.submit\(/);
});

test('the same topic can call for different reasoning', () => {
  const x = imat.concepts.find(c => c.id === 'xlinked');
  assert.match(focus.render('imat', x.questions[13]), /ainult poegi/);
  assert.match(focus.render('imat', x.questions[1]), /next child/);
  assert.doesNotMatch(focus.render('imat', x.questions[1]), /ainult poegi/);
  assert.equal(focus.render('imat', x.questions[5]), '');
  const evidence = videos.videos.find(v => v.id === 'sat-quantitative-evidence').questions;
  assert.match(focus.render('video', evidence[1]), /algsetes ühikutes/);
  assert.match(focus.render('video', evidence[5]), /nimetaja/);
  assert.match(focus.render('video', evidence[3]), /protsendipunktides/);
  assert.match(focus.render('physics', {skill:'power_from_energy_time',prompt:'Q'}), /džauli sekundis/);
  assert.match(focus.render('chemistry', {skill:'mass_ratio_transfer',prompt:'Q'}), /g → mol → mol → g/);
});

// Synthetic DOM and in-memory history. Exercise actual page handlers without
// a connection, external prompts, or learner data.
function mount(page, search, seed = {}) {
  const rows = new Map(Object.entries(seed).map(([k,v]) => [k,JSON.stringify(v)]));
  const events = {};
  const root = {innerHTML:'',addEventListener(name,fn){events[name]=fn;},querySelector:()=>null,
    querySelectorAll:()=>[],focus(){}, setAttribute(){}};
  const storage = {getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)};
  const ctx = {
    QuantEngine: Q, QuantContent:{subjects:{physics}}, ChemistryContent:chemistry,
    IMAT_CONTENT:imat, ImatEngine:I, VIDEO_CONTENT:videos, VideoEngine:V,
    SatPracticeModel:require('../src/sat-practice-model.js'), VideoLinks:require('../src/video-links.js'),
    navigator:{onLine:false},URLSearchParams, location:{hash:'#learn',search},
    history:{replaceState(){}}, localStorage:storage, StudySync:{storage,subscribe(){}},
    document:{activeElement:null, getElementById:id=>id.startsWith('geometry-')?null:root,
      addEventListener(name,fn){events[name]=fn;}},
    addEventListener(){},scrollTo(){}
  };
  ctx.window=ctx;
  vm.createContext(ctx);
  for(const file of ['question-focus.js',page+'.js']) vm.runInContext(source(file),ctx,{filename:file});
  return {
    html:()=>root.innerHTML,
    read:k=>JSON.parse(rows.get(k)),
    change:(name,value)=>events.change({target:{name,value:String(value)}}),
    submit:()=>events.submit({preventDefault(){}}),
    click:(action,value)=>events.click({target:{closest:()=>({dataset:{coach:action,action,value},disabled:false})}})
  };
}

test('chemistry help, first answer, matched check and unrestricted continuation stay distinct', () => {
  const s=Q.fresh();
  Q.startSkill(s,chemistry,Date.now(),'moles_stoichiometry','mass_ratio_transfer');
  const h=mount('quant','?subject=chemistry',{[chemistry.key]:s});
  assert.doesNotMatch(h.html(),/question-focus/);
  h.click('help');
  assert.doesNotMatch(h.html(),/question-focus/);
  h.click('check');
  h.change('choice',0);h.change('confidence','sure');h.submit();
  assert.match(h.html(),/question-focus[\s\S]*g → mol → mol → g/);
  const a=Q.active(h.read(chemistry.key));
  assert.equal(a.assisted,true);
  assert.equal(a.delayedProbe,false);
  h.click('check');
  assert.doesNotMatch(h.html(),/question-focus/);
  const check=Q.topic(chemistry,a).questions[a.checkIndex];
  h.change('choice',(check.answer+1)%check.options.length);h.submit();
  assert.match(h.html(),/question-focus/);
  const done=Q.active(h.read(chemistry.key));
  assert.equal(done.checkCorrect,false);
  assert.equal(done.answeredAt,a.answeredAt);
  h.click('more');
  assert.notEqual(Q.active(h.read(chemistry.key)).id,a.id);
});

test('IMAT review follows the actual submitted item and disappears on the fresh check', () => {
  const s=I.fresh(),a=I.start(s,imat,Date.now(),'xlinked');
  a.questionIndex=13;
  const h=mount('imat','',{[I.KEY]:s});
  assert.doesNotMatch(h.html(),/question-focus/);
  h.click('select','0');h.click('confidence','sure');h.click('submit');
  assert.match(h.html(),/question-focus[\s\S]*ainult poegi/);
  h.click('retry');
  assert.doesNotMatch(h.html(),/question-focus/);
});

for (const [page,search] of [['sat','?section=english'],['videos','?video=i12-physics-specific-heat']]) {
  test(page+' review appears only after submission, with continuation still available',()=>{
    const h=mount(page,search);
    assert.doesNotMatch(h.html(),/question-focus/);
    h.change('choice',0);h.change('confidence','unsure');h.submit();
    assert.match(h.html(),/question-focus/);
    assert.equal(V.active(h.read(V.MODULE_ID)).independent,true);
    assert.match(h.html(),page==='sat'?/data-action="next"/:/Tagasi õppima/);
  });
}
