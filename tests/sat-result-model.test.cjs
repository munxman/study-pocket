const test = require('node:test');
const assert = require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const M=require('../src/sat-result-model.js');
const row=(text,x=20,y=20,confidence=95,w=270)=>({text,confidence,bbox:{x0:x,y0:y,x1:x+w,y1:y+16}});
const card=(label,level,x=20,y=20)=>[row(label,x,y),row('(35% of test section, 13–15 questions)',x,y+22),row('Difficulty level: '+level,x,y+48)];
const page=lines=>({width:900,height:1100,lines,text:lines.map(l=>l.text).join('\n')});
const difficulty=(id,level)=>({id,measure:'difficulty',level});

test('known broad domains have immutable canonical labels and fixed study routes',()=>{
 const context={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../src/sat-result-model.js'),'utf8'),context);
 assert.deepEqual(Object.keys(context.window.SatResultModel),Object.keys(M));
 assert.equal(M.DOMAINS.length,8);assert.ok(Object.isFrozen(M.DOMAINS));assert.ok(M.DOMAINS.every(Object.isFrozen));
 assert.equal(M.DOMAINS.find(d=>d.id==='advanced-math').topicId,'sat-advanced-math');
 assert.equal(M.DOMAINS.find(d=>d.id==='craft-structure').topicId,'sat-craft-structure');
});

test('actual College Board practice layout pairs eight domains with same-column difficulty labels',()=>{
 // 2026–27 official Practice Quick Start Guide, p6: real two-column layout.
 const input=page([
  ...card('Information and Ideas','Medium',20,20),...card('Expression of Ideas','Easy',480,20),
  ...card('Craft and Structure','Medium',20,130),...card('Standard English Conventions','Hard',480,130),
  ...card('Algebra','Easy',20,260),...card('Advanced Math','Easy',480,260),
  ...card('Problem-Solving and Data Analysis','Medium',20,390),...card('Geometry and Trigonometry','Medium',480,390)
 ]);
 const before=JSON.stringify(input),result=M.analyse(input);
 assert.equal(result.status,'ready');assert.equal(result.domains.length,8);
 assert.equal(result.domains.find(d=>d.id==='information-ideas').level,'medium');
 assert.equal(result.domains.find(d=>d.id==='expression-ideas').level,'easy');
 assert.deepEqual(result.topicIds,['sat-linear-equation','sat-advanced-math']);
 assert.equal(JSON.stringify(input),before);assert.equal('text' in result,false);
});

test('real OCR of the official public practice example preserves both columns and all eight levels',()=>{
 const input=require('./fixtures/sat-practice-public-example-ocr.json');
 const result=M.analyse(input);assert.equal(result.status,'ready');assert.equal(result.domains.length,8);
 assert.deepEqual(Object.fromEntries(result.domains.map(d=>[d.id,d.level])),{
  'information-ideas':'medium','expression-ideas':'easy','craft-structure':'medium','standard-conventions':'hard',
  algebra:'easy','advanced-math':'easy','problem-solving-data':'medium','geometry-trigonometry':'medium'
 });
 assert.deepEqual(result.topicIds,['sat-linear-equation','sat-advanced-math']);
 assert.ok(!JSON.stringify(result).includes('Difficulty level'));
});

test('a lower official domain band selects broad checks without using section weights or inferred scores',()=>{
 const input=page([
 row('Algebra (35% of test section, 13–15 questions)',20,20),row('Performance: 610–670',20,70),
 row('Advanced Math',20,130),row('470–540',20,180),
 row('Problem Solving & Data Analysis',20,240),row('420–460',20,290),
 row('Geometry & Trigonometry',20,350),row('420–460',20,400)
 ]);
 const result=M.analyse(input);assert.equal(result.status,'ready');assert.equal(result.domains.length,4);
 assert.deepEqual(result.topicIds,['sat-mean-median','sat-area-volume']);
 assert.equal('score' in result,false);assert.ok(result.domains.every(d=>!('accuracy' in d)));
});

test('real OCR of the official public numeric-band example reads all four Math domains',()=>{
 const input=require('./fixtures/sat-score-public-example-ocr.json'),result=M.analyse(input);
 assert.equal(result.status,'ready');assert.deepEqual(result.domains.map(d=>[d.id,d.low,d.high]),[
  ['algebra',610,670],['advanced-math',470,540],['problem-solving-data',420,460],['geometry-trigonometry',420,460]
 ]);
 assert.deepEqual(result.topicIds,['sat-mean-median','sat-area-volume']);
});

test('multiple phone screenshots combine readable domains without cross-page position pairing',()=>{
 const one=page(card('Algebra','Easy')),two=page(card('Standard English Conventions','Hard'));
 assert.equal(M.analyse(one).status,'insufficient');assert.equal(M.analyse(two).status,'insufficient');
 const result=M.analyse({pages:[one,two]});assert.equal(result.status,'ready');
 assert.deepEqual(result.topicIds,['sat-linear-equation','sat-sentence-boundaries']);
 assert.equal(M.analyse({pages:[page([row('Algebra')]),page([row('Difficulty level: Easy')])]}).status,'insufficient');
});

test('total/section scores, percentages, counts and scale endpoints do not identify domain performance',()=>{
 for(const lines of [
  [row('SAT Total Score 1100'),row('Math 500',20,50),row('Reading and Writing 600',20,90)],
  [row('Algebra'),row('(35% of test section, 13–15 questions)',20,50),row('Advanced Math',20,100),row('(35% of test section, 13–15 questions)',20,130)],
  [row('Algebra'),row('200–800',20,50),row('Advanced Math',20,110),row('200–800',20,160)],
  [row('Algebra'),row('35% correct',20,50),row('Advanced Math',20,110),row('26% correct',20,160)]
 ]){const result=M.analyse(page(lines));assert.equal(result.status,'insufficient');assert.deepEqual(result.domains,[]);assert.deepEqual(result.topicIds,[]);}
});

test('the parser requires at least two readable domains and never invents missing ones',()=>{
 const result=M.analyse(page(card('Algebra','Easy')));assert.equal(result.status,'insufficient');
 const withOneUnreadable=page([...card('Algebra','Easy'),...card('Advanced Math','Medium',20,120)]);
 withOneUnreadable.lines[5].confidence=40;
 assert.equal(M.analyse(withOneUnreadable).status,'insufficient');
 const missingLabel=page([...card('Algebra','Easy'),...card('Advanced Matb','Medium',20,120)]);
 assert.equal(M.analyse(missingLabel).status,'insufficient');
});

test('missing performance cannot steal the next same-column domain result or disappear from the comparison',()=>{
 const result=M.analyse(page([row('Algebra'),...card('Advanced Math','Easy',20,60),...card('Geometry and Trigonometry','Medium',20,180)]));
 assert.equal(result.status,'insufficient');assert.equal(result.explanationCode,'incomplete_domain_evidence');
});

test('unreadable visible domain values cannot make other readable high domains look weakest',()=>{
 const input=page([...card('Algebra','Easy'),...card('Advanced Math','Hard',20,130),...card('Geometry and Trigonometry','Hard',20,260)]);
 input.lines[2].confidence=40;
 assert.equal(M.analyse(input).status,'insufficient');
 const repaired=M.analyse({pages:[input,page(card('Algebra','Easy'))]});
 assert.equal(repaired.status,'ready');assert.equal(repaired.topicIds[0],'sat-linear-equation');
 const lowAnchor=page([...card('Algebra','Easy'),...card('Advanced Math','Hard',20,130),...card('Geometry and Trigonometry','Hard',20,260)]);
 lowAnchor.lines[0].confidence=40;assert.equal(M.analyse(lowAnchor).status,'insufficient');
});

test('ambiguous duplicate rows or conflicting screenshots never replace an established route',()=>{
 const one=page([...card('Algebra','Easy'),...card('Advanced Math','Medium',20,130)]);
 assert.equal(M.analyse({pages:[one,one]}).status,'ready','overlapping phone screenshots deduplicate identical evidence');
 const conflict=page([...card('Algebra','Hard'),...card('Advanced Math','Medium',20,130)]);
 assert.equal(M.analyse({pages:[one,conflict]}).status,'ambiguous');
 assert.equal(M.analyse(page([...one.lines,row('Difficulty level: Hard',20,90)])).status,'ambiguous');
 assert.equal(M.analyse({pages:[one,one,one,one,one]}).status,'insufficient');
});

test('multi-column reading order is not guessed when the OCR merged both labels',()=>{
 const result=M.analyse(page([row('Algebra Advanced Math',20,20,95,750),row('Difficulty level: Easy Difficulty level: Hard',20,70,95,750)]));
 assert.equal(result.status,'ambiguous');
});

test('word boxes safely split merged columns before domain-result pairing',()=>{
 const merge=(left,right)=>({text:left.text+' '+right.text,confidence:95,bbox:{x0:left.bbox.x0,y0:left.bbox.y0,x1:right.bbox.x1,y1:right.bbox.y1},words:[left,right]});
 const label=merge(row('Algebra',20,20,95,90),row('Advanced Math',480,20,95,130));
 const level=merge(row('Difficulty level: Easy',20,70,95,190),row('Difficulty level: Hard',480,70,95,190));
 const result=M.analyse(page([label,level]));assert.equal(result.status,'ready');
 assert.equal(result.domains.find(d=>d.id==='algebra').level,'easy');assert.equal(result.domains.find(d=>d.id==='advanced-math').level,'hard');
});

test('equal or high reports choose checks without asserting a weak domain',()=>{
 for(const level of ['easy','medium','hard']){
  const result=M.recommend([difficulty('standard-conventions',level),difficulty('craft-structure',level)]);
  assert.equal(result.status,'ready');assert.equal(result.explanationCode,'comparable_domains_start_with_checks');
 }
});

test('mixed difficulty and band reports are not numerically equated',()=>{
 const input=page([...card('Algebra','Easy'),row('Advanced Math',20,150),row('470–540',20,195)]);
 assert.equal(M.analyse(input).status,'ambiguous');
 assert.equal(M.validateEvidence([difficulty('algebra','easy'),{id:'advanced-math',measure:'band',low:470,high:540}]),null);
});

test('stored evidence is a strict bounded allowlist without private/freeform fields',()=>{
 const valid=[difficulty('algebra','easy'),difficulty('advanced-math','medium')];
 assert.equal(M.validateEvidence(valid).length,2);
 for(const input of [null,[],valid.slice(0,1),[valid[0],valid[0]],Array(9).fill(valid[0]),
  [{...valid[0],label:'private name'},valid[1]],[{...valid[0],text:'raw OCR'},valid[1]],
  [{...valid[0],id:'invented'},valid[1]],[{...valid[0],level:'poor'},valid[1]],
  [{id:'algebra',measure:'band',low:0,high:1600},{id:'advanced-math',measure:'band',low:470,high:540}]
 ])assert.equal(M.validateEvidence(input),null);
 const normalized=M.validateEvidence(valid);normalized[0].level='hard';assert.equal(valid[0].level,'easy');
});

test('unsupported, empty, mispositioned and untrusted OCR input fails closed',()=>{
 for(const input of [null,{},'text',{text:'Algebra Difficulty level: Easy'},page([]),page([{text:'Algebra',confidence:95,bbox:{x0:0,y0:0,x1:NaN,y1:10}}])])assert.equal(M.analyse(input).status,'insufficient');
 const over=page([...card('Algebra','Easy'),...card('Advanced Math','Medium',2000,120)]);assert.equal(M.analyse(over).status,'insufficient');
});

test('single-line SAT topic measures work in photos without pairing ambiguous captions',()=>{
 const first=row('Algebra: Difficulty level: Easy',20,10),last=row('Geometry and Trigonometry: Difficulty level: Hard',20,130);
 const result=M.analyse(page([first,last]));
 assert.equal(result.status,'ready');assert.equal(result.topicIds[0],'sat-linear-equation');
 assert.equal(M.analyse(page([first,row('Difficulty level: Hard',20,40),last])).status,'ambiguous');
 assert.notEqual(M.analyse(page([{...first,confidence:20},last])).status,'ready');
 assert.notEqual(M.analyse(page([row('Algebra: 640'),last])).status,'ready');
});
