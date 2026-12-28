const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const M=require('../src/result-reader-model.js');
const Log=require('../src/practice-log-model.js');
const Bank=require('../src/science-content.js');
const row=(text,x=20,y=20,w=190,confidence=96)=>({text,bbox:{x0:x,y0:y,x1:x+w,y1:y+20},confidence});
const page=lines=>({width:1000,height:1000,lines:lines.map((l,i)=>typeof l==='string'?row(l,20,20+i*40):l)});
const draft=(exam,lines,subject)=>M.analyse({exam,pages:[page(lines)],subject});
const marks=(right,total,blank=null)=>({right,total,blank});

test('one API in browser and node, only reviewed aggregates fit the existing log',()=>{
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/result-reader-model.js'),'utf8'),context);
  assert.deepEqual(Object.keys(context.window.ResultReaderModel),['analyse']);
  const pages=[page(['Private Name 1234','Chemistry: 8/10 correct','Incorrect: redox'])];
  const before=JSON.stringify(pages);
  const a=M.analyse({pages,exam:'science'});
  assert.deepEqual(a,{results:{chemistry:marks(8,10)},focus:'chemistry',gap:'none',topic:'redox',warnings:[]});
  assert.equal(JSON.stringify(pages),before);
  assert.equal(JSON.stringify(context.window.ResultReaderModel.analyse({pages,exam:'science'})),JSON.stringify(a));
  // Timing, date, scope and exposure supplied by the learner in the form.
  assert.deepEqual(Log.normalize({...a,date:'2026-01-01',exam:'science',scope:'part',seen:'unknown',timed:false},'2026-02-01').results,a.results);
});

test('SAT score labels accept the section scale but not domains, totals or ranges',()=>{
  const d=draft('sat',['Your Total Score 1350','Reading and Writing: 640','Math section score: 710 (200–800)','Advanced Math 650']);
  assert.deepEqual(d.results,{math:{score:710},rw:{score:640}});
  assert.deepEqual(draft('sat',['Reading and Writing 640    Math 710']).results,d.results);
  assert.equal(d.focus,'');
  assert.equal(d.gap,'none');
  assert.deepEqual(draft('sat',['Reading & Writing Score 640/800','Your Math Score 710 out of 800']).results,d.results);
  for(const s of ['Total 800','SAT Score: 800','Your SAT 1320','Math 200-800','Reading and Writing 430 – 500',
    'Math: 640 to 710','Advanced Math 700','Math 199','Math 705','Math: 920','Math 6500','Math 65O','Math 760%',
    'Math 540 of 1600','Target Math 700','Math 200 800','Math 640 720','Reading: 600','Math: +610']){
    assert.deepEqual(draft('sat',[s]).results,{},s);
  }
  assert.deepEqual(M.analyse({exam:'sat',pages:[require('./fixtures/sat-practice-public-example-ocr.json')]}).results,{});
});

test('SAT uses geometry for column and stacked scores, refusing mixed or ambiguous pairs',()=>{
  const headers=[row('Reading and Writing',30,20,210),row('Math',540,20,55)];
  const numbers=[row('710',540,80,65),row('640',30,80,65)];
  const expected={math:{score:710},rw:{score:640}};
  assert.deepEqual(draft('sat',[...numbers,...headers]).results,expected);
  const merged=words=>({...row(words.map(w=>w.text).join('     '),30,words[0].bbox.y0,600),words});
  assert.deepEqual(draft('sat',[merged(headers),merged(numbers)]).results,expected);
  assert.deepEqual(draft('sat',[row('Math',20,30,50),row('Score range',20,65),row('710',20,95)]).results,{});
  assert.deepEqual(draft('sat',[row('Math',20,20),row('Reading & Writing',20,53),row('710',20,80)]).results,{rw:{score:710}});
  assert.deepEqual(draft('sat',[row('Math',20,20),row('710',700,55)]).results,{});
  assert.deepEqual(draft('sat',[row('Math',20,20),row('Reading and Writing',22,20),row('710',20,60)]).results,{});
  assert.deepEqual(draft('sat',[row('Math',20,20),row('710',20,60),row('730',20,60)]).results,{});
  assert.deepEqual(draft('sat',[row('Math',20,20),row('640–690',20,65),row('200–800',20,110)]).results,{});
  assert.deepEqual(draft('sat',[merged([row('Math',30,20,60),row('640',155,20,50),row('–',310,20,10),row('720',400,20,40)])]).results,{});
});

test('science labels in Estonian and English accept explicit counts, including zero and explicit blanks',()=>{
  const d=draft('science',['Keemia: 8/10 õiget, 1 tühi','Füüsika: õigesti 14/20']);
  assert.deepEqual(d.results,{chemistry:marks(8,10,1),physics:marks(14,20)});
  assert.equal(d.gap,'none');
  assert.equal(d.focus,'');
  assert.deepEqual(draft('science',['Õigeid vastuseid: 0/10','Vastamata 8'],'chemistry').results,{chemistry:marks(0,10)});
  assert.deepEqual(draft('science',['Keemia: 8 õiget 10-st','Fuusika: 0/35 oigesti, vastamata 1']).results,{chemistry:marks(8,10),physics:marks(0,35,1)});
  assert.deepEqual(draft('science',['Chemistry','Correct answers: 2 of 8, 0 blank']).results,{chemistry:marks(2,8,0)});
  assert.deepEqual(draft('science',['Physics: 14 correct out of 20 questions','Chemistry: 8/10 correct']).results,{physics:marks(14,20),chemistry:marks(8,10)});
  assert.deepEqual(draft('science',['Correct: 8, total questions: 10'],'chemistry').results,{chemistry:marks(8,10)});
});

test('marks, unlabelled subject, other subject, impossible counts and partial matches are never guessed',()=>{
  for(const s of ['Keemia 8/10','Chemistry 76/100 marks','Chemistry 90% correct','Chemistry: correct 8/10 points','Keemia 8/10 punkti',
    'Keemia 8,5/10 õiget','Keemia -8/10 õiget','Chemistry: 5/7 incorrect','Chemistry: 8/7 correct','Chemistry: 0/0 correct',
    'Chemistry: 0/1000 correct','Chemistry: 5/8 correct, 4 blank','Correct 8/10','Chemistry 8/10 correct, 10/14 correct']){
    assert.deepEqual(draft('science',[s]).results,{},s);
  }
  assert.deepEqual(draft('science',['Physics: 8/10 correct','Incorrect: Forces'],'chemistry').results,{});
  assert.equal(draft('science',['Physics: 8/10 correct','Incorrect: Forces'],'chemistry').topic,null);
  assert.deepEqual(draft('science',['Chemistry','Physics','Correct: 8/10']).results,{});
  assert.deepEqual(draft('science',['Biology','Correct: 8/10'],'chemistry').results,{});
  assert.deepEqual(draft('science',['Chemistry','Redox','Correct: 8/10']).results,{});
});

test('all IMAT sections and academic sample have distinct keys, no score extrapolation',()=>{
  const d=draft('imat',['Reading and General Knowledge 3/4 correct','Logical Reasoning: 4/5 correct',
    'Biology: 17/23 correct','Chemistry: 10/15 correct','Physics and Mathematics: 8/13 correct','Net force: incorrect']);
  assert.deepEqual(d.results,{reading:marks(3,4),logic:marks(4,5),biology:marks(17,23),chemistry:marks(10,15),quant:marks(8,13)});
  assert.equal(d.topic,'forces');assert.equal(d.focus,'quant');
  assert.deepEqual(draft('academic',['Näidisülesanded: 8/10 õigesti']).results,{sample:marks(8,10)});
  assert.deepEqual(draft('academic',['Academic test 55/100 points']).results,{});
  assert.deepEqual(draft('academic',['Correct: 7/10']).results,{sample:marks(7,10)});
});

test('only explicit mistakes propose a supported check and reasons remain separate',()=>{
  const cases={moles:'Stoichiometry: 1 error',redox:'Vale: oksüdatsiooniaste',organic:'Orgaaniline keemia: 2 viga',motion:'Motion graphs: 1/3 correct',forces:'Incorrect: net force'};
  for(const [key,line] of Object.entries(cases)){
    const unit=Bank.units.find(u=>u.id===key);
    const d=draft('science',[unit.subject+': 8/10 correct',line]);
    assert.equal(d.topic,key,line);assert.equal(d.focus,unit.subject);assert.equal(d.gap,key==='motion'?'data':'none');
    const only=draft('science',[line]);assert.equal(only.focus,'');assert.equal(only.topic,key);
  }
  for(const s of ['Redox','organic chemistry: 0 errors','Motion: correct','Forces: 3/3 correct','Redox: 2/3 marks','Forces: 0/1 correct, 1 blank','Motion: 710']){
    assert.equal(draft('science',[s]).topic,null,s);
  }
  const many=draft('science',['Incorrect: motion','Mistake: forces']);
  assert.equal(many.topic,'motion');assert.match(many.warnings.join(' '),/mitu/);
  assert.equal(draft('science',['Incorrect: motion','Mistake: redox']).topic,null);
  assert.equal(draft('science',['Physics 8/8 correct','Incorrect: motion']).topic,null);
  assert.equal(draft('science',['Physics 8/10 correct','Incorrect: redox']).topic,null);
  assert.equal(draft('science',['Keemia 8/10 õigesti','Viga: ühik']).gap,'units');
  assert.equal(draft('science',['Chemistry: 8/10 correct','Incorrect: concept']).gap,'concept');
  assert.equal(draft('science',['Physics: 8/10 correct','Incorrect: time']).gap,'time');
  assert.equal(draft('sat',['Incorrect: net force']).topic,null);
});

test('all distinct readings must agree and a weak numeral cannot hide behind line confidence',()=>{
  const d=M.analyse({exam:'sat',pages:[page(['Math 710','Reading & Writing 720']),page(['Math 730','Reading & Writing 720']),page(['Math 710'])]});
  assert.deepEqual(d.results,{rw:{score:720}});assert.ok(d.warnings.length);
  assert.deepEqual(draft('science',['Keemia: 4/10 õiget','Keemia: 6/10 õiget']).results,{});
  assert.deepEqual(draft('sat',[row('Math 710',20,20,90,42)]).results,{});
  assert.deepEqual(draft('science',[{...row('Chemistry 8/10 correct'),words:[row('8/10',80,20,50,21)]}]).results,{});
  for(const input of [null,{}, {exam:'toString',pages:[page(['Math 800'])]},{exam:'science',pages:[null,{},page([null,42])]}, {exam:'sat',pages:[{text:'Math 720'}]}]){
    assert.deepEqual(M.analyse(input).results,{});
  }
});

test('Estonian labels seen with the bundled OCR do not relax numeric validation',()=>{
 const x=draft('science',['Keemia: 8/10 diget','Fiilisika: 28/35 diget','Viga: j6ud']);
 assert.deepEqual(x.results,{chemistry:marks(8,10),physics:marks(28,35)});
 assert.equal(x.topic,'forces');
 assert.deepEqual(draft('science',['Keemia: 8/1O diget']).results,{});
 assert.deepEqual(draft('science',['Keemia: 8/10 punkti']).results,{});
});
