const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const B=require('../src/imat-english.js')(require('../src/imat-content.js')),E=require('../src/imat-engine.js');
function screen(topic='nephron-filtration'){const state=E.fresh();E.start(state,B,Date.now(),topic);let saved=JSON.stringify(state);const events={},main={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[]};const ctx={IMAT_CONTENT:B,ImatEngine:E,URLSearchParams,location:{search:'',hash:'#learn'},document:{activeElement:null,getElementById:()=>main,addEventListener:(name,fn)=>events[name]=fn},localStorage:{getItem:()=>saved,setItem:(key,value)=>saved=value},addEventListener(){},scrollTo(){}};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync('src/imat.js','utf8'),ctx);return{main,read:()=>JSON.parse(saved),click(action,value){events.click({target:{closest:()=>({dataset:{coach:action,value},disabled:false})}});}};}
test('Unfamiliar IMAT topic offers explanation before question/options without forcing a guess',()=>{const h=screen();assert.ok(h.main.innerHTML.indexOf('Õpin enne vastamist')<h.main.innerHTML.indexOf('<h1 class="imat-question"'));assert.match(h.main.innerHTML,/sa ei pea pakkuma/);h.click('help');assert.match(h.main.innerHTML,/One idea to understand/);assert.ok(h.main.innerHTML.includes(B.concepts.find(c=>c.id==='nephron-filtration').canonical));const a=E.active(h.read());assert.equal(a.selected,null);assert.equal(a.answeredAt,0);assert.equal(a.assisted,true);assert.equal(a.englishHelp,true);assert.equal(E.restore(h.read(),B).sessions[0].englishHelp,true);});
test('Hiding help does not turn a supported answer into independent recall; continuation works',()=>{const h=screen();h.click('help');h.click('help');let s=h.read(),a=E.active(s);assert.equal(a.assisted,true);assert.equal(a.englishHelp,false);h.click('select',String(E.question(B,a).answer));h.click('confidence','sure');h.click('submit');a=E.active(h.read());assert.equal(a.correct,true);assert.equal(a.delayedProbe,false);assert.equal(a.stage,'feedback');h.click('retry');a=E.active(h.read());h.click('retry-select',String(E.retryQuestion(B,a).answer));h.click('retry-submit');assert.equal(E.active(h.read()).stage,'done');h.click('more');assert.notEqual(E.active(h.read()).concept,'nephron-filtration');});

test('Worked example is opt-in; opening it records support. Ordinary questions have optional text notes without a sound-file prompt',()=>{
  const other=screen('enzyme');
  other.click('begin');
  assert.doesNotMatch(other.main.innerHTML,/data-coach="family-example"/);
  assert.doesNotMatch(other.main.innerHTML,/<reasoning-voice|Soovin salvestada helifaili/);
  const noteKey=other.main.innerHTML.match(/<study-thought lang="en-GB" data-session="([^"]+)"/)[1];
  other.click('select','0');
  assert.ok(other.main.innerHTML.includes('data-session="'+noteKey+'"'), 'same local note after answer redraw');
  const h=screen('xlinked');
  assert.doesNotMatch(h.main.innerHTML,/First choose the group/);
  h.click('family-example');
  assert.match(h.main.innerHTML,/First choose the group/);
  assert.match(h.main.innerHTML,/Both boxes already represent sons/);
  assert.equal(E.active(h.read()).assisted,true);
  h.click('family-example');
  assert.doesNotMatch(h.main.innerHTML,/First choose the group/);
  const saved=E.restore(h.read(),B);
  assert.equal(E.active(saved).familyExampleSeen,true);
  assert.equal(E.active(saved).assisted,true);
});

test('An optional worked example leads to one later different pedigree, preserving compatible keys and unaided recall',()=>{
  const s=E.fresh(), t=Date.UTC(2026,10,3,18);
  const original=E.start(s,B,t,'xlinked');
  E.expose(s,t);
  original.familyExampleSeen=true;
  original.selected=E.question(B,original).answer;
  original.confidence='sure';
  E.submit(s,B,t+1);
  E.beginRetry(s);
  original.retrySelected=E.retryQuestion(B,original).answer;
  E.retry(s,B,t+2);
  assert.notEqual(E.more(s,B,t+3).concept,'xlinked');
  E.stop(s);
  const early=E.start(s,B,t+100,'xlinked');
  assert.equal(early.familyPedigree,undefined);
  E.stop(s);
  const next=E.start(s,B,t+2*E.DAY,'xlinked');
  assert.equal(next.familyPedigree,'maternal-grandfather');
  const restored=E.restore(require('../src/sync-model.js').merge(E.KEY,null,s,null),B);
  const fresh=E.question(B,E.active(restored));
  assert.match(fresh.prompt,/grandfather/);
  assert.equal(fresh.answer,B.concepts.find(c=>c.id==='xlinked').questions[next.questionIndex].answer);
  next.selected=fresh.answer;
  next.confidence='sure';
  E.submit(s,B,t+2*E.DAY+1);
  assert.equal(next.delayedProbe,true);
  E.beginRetry(s);
  E.expose(s,t+2*E.DAY+2);
  assert.equal(next.assisted,false,'help on a follow-up must not reclassify an earlier submission');
  next.retrySelected=E.retryQuestion(B,next).answer;
  E.retry(s,B,t+2*E.DAY+3);
  E.stop(s);
  assert.equal(E.start(s,B,t+8*E.DAY,'xlinked').familyPedigree,undefined);
});

test('a confident miss gets an explicit result, the chosen reason once and a different supported ribosome application',()=>{
 const h=screen('ribosome');h.click('begin');
 const q=E.question(B,E.active(h.read())),i=q.options.findIndex(o=>o.en==='Golgi apparatus');
 assert.equal(h.main.innerHTML.split('Key terms').length,2);
 assert.ok(h.main.innerHTML.indexOf('class="imat-options"')<h.main.innerHTML.indexOf('class="imat-paraphrase"'));
 h.click('select',String(i));h.click('confidence','sure');h.click('submit');
 const html=h.main.innerHTML,first=E.active(h.read());
 assert.match(html,/See vastus on vale/);assert.match(html,/Sinu valik/);assert.match(html,/Õige vastus/);
 assert.equal(html.split(q.options[i].why).length,2);
 assert.equal(html.split(q.explanation).length,2);
 assert.doesNotMatch(html,/Compare it with/);
 h.click('retry');const a=E.active(h.read()),check=E.retryQuestion(B,a);
 assert.notEqual(q.prompt,check.prompt);
 assert.notDeepEqual(q.options.map(o=>o.en).sort(),check.options.map(o=>o.en).sort());
 assert.equal(a.questionIndex,0);assert.equal(a.retryIndex,1);
 h.click('retry-select',String(check.answer));h.click('retry-submit');
 assert.equal(E.active(h.read()).selected,first.selected);assert.equal(E.active(h.read()).correct,false);
 assert.match(h.main.innerHTML,/Meenutus oli õige/);
});
test('all legacy concept checks offer either new options or a different ungraded example and label near repeats',()=>{
 for(const c of B.concepts.filter(x=>x.questions.length===3)){
  const h=screen(c.id);h.click('begin');
  const q=E.question(B,E.active(h.read()));h.click('select',String((q.answer+1)%5));h.click('confidence','unsure');h.click('submit');
  const a=E.active(h.read()),r=E.retryQuestion(B,a),same=q.options.every(o=>r.options.some(v=>v.en===o.en));
  assert.equal(h.main.innerHTML.includes('optional, unscored'),same,c.id);
  assert.notEqual(q.prompt,r.prompt);assert.equal(h.read().sessions.length,1);assert.deepEqual(a.retryAnswers,[]);
  h.click('retry');assert.equal(h.main.innerHTML.includes('Kordus · tuttavad valikud'),same,c.id);
  assert.equal(E.retryQuestion(B,E.active(E.restore(h.read(),B))).id,r.id);
 }
});
test('unindexed historical biology attempts keep their saved check and have no inferred item index',()=>{
 const s=E.fresh(),a=E.start(s,B,12345,'ribosome');delete a.questionIndex;delete a.retryIndex;
 a.stage='question';a.selected=2;a.confidence='sure';E.submit(s,B,12346);
 const v=E.active(E.restore(s,B));
 assert.equal(v.questionIndex,undefined);assert.equal(v.retryIndex,undefined);
 assert.equal(E.retryQuestion(B,v).id,'ribosome-retry');
});
test('a new wrong initial probe favours the matched support where the rotating default can drift',()=>{
 for(const [id,index,check] of [['division',5,6],['nephron-filtration',1,3],['nerve-signals',0,4],['cell-cycle-control',1,3]]){
  const s=E.fresh(),a=E.start(s,B,12345,id);a.questionIndex=index;a.selected=(E.question(B,a).answer+1)%5;a.confidence='sure';
  E.submit(s,B,12346);assert.equal(a.retryIndex,check,id);E.beginRetry(s);a.retrySelected=(E.retryQuestion(B,a).answer+1)%5;E.retry(s,B,12347);
  const old=E.active(E.restore(s,B));assert.equal(old.stage,'done');assert.equal(old.checkCorrect,false);assert.equal(old.correct,false);
 }
});
