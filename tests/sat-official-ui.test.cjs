const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const M=require('../src/sat-official-model.js');
const R=require('../src/sat-result-model.js');
const P=require('../src/practice-log-model.js');
const G=require('../src/baseline-guide.js');
const Parser=require('../src/result-reader-model.js');
const NOW=Date.UTC(2026,10,29,10);
const SCRIPT=fs.readFileSync(require.resolve('../src/sat-official.js'),'utf8');
const HTML=fs.readFileSync(require.resolve('../src/sat-official.html'),'utf8');
function screen({prefs,raw,failRead=false,failWrite=false,online=true,reader,now=NOW}={}){
 const rows=new Map([[M.PREF_KEY,raw??(prefs===undefined?null:JSON.stringify(prefs))],['hendrik-chemistry-v1','untouched study work']]);
 const syncWindow=new EventTarget(),dispatched=[],writes=[],events={},main={innerHTML:'',events:{},addEventListener(k,v){this.events[k]=v;},focus(){}};
 class Clock extends Date{static now(){return now;}}
 const context={PracticeLog:P,BaselineGuide:G,ResultReaderModel:Parser,Event,crypto:require('node:crypto'),
 dispatchEvent(event){dispatched.push(event.type);syncWindow.dispatchEvent(event);},SatOfficial:M,SatResultModel:R,SatScreenshotReader:reader,AbortController,document:{getElementById:id=>id==='sat-official'?main:null},navigator:{onLine:online},Date:Clock,
 localStorage:{get length(){return rows.size;},key(i){return [...rows.keys()][i];},getItem(k){if(failRead)throw Error('No storage');return rows.get(k)??null;},setItem(k,v){if(failWrite)throw Error('Full');rows.set(k,v);writes.push(k);}},
 addEventListener(k,v){events[k]=v;}};
 context.window=context;vm.runInNewContext(SCRIPT,context,{filename:'sat-official.js'});
 return{main,rows,writes,events,dispatched,syncWindow,store:context.localStorage,entries:()=>P.open(context.localStorage).list().items,
 correct(name,value){main.events.input({target:{form:{id:'sat-scores'},name,value,checked:value}});},
 saveScore(scope){main.events.submit({preventDefault(){},target:{id:'sat-scores'},submitter:{value:scope}});},
 upload(files){return main.events.change({target:{name:"satResultImages",files}});},prefs:()=>JSON.parse(rows.get(M.PREF_KEY)),
 change(name,value){main.events.change({target:{name,value}});},
 click(action){assert.ok(main.innerHTML.includes('data-action="'+action+'"'));main.events.click({target:{closest:s=>s==='[data-action]'?{dataset:{action}}:null}});},
 submit(){assert.match(main.innerHTML,/id="sat-official-topics"/);main.events.submit({preventDefault(){}});},
 connection(value){context.navigator.onLine=value;events[value?'online':'offline']();}};
}
function exits(h){for(const href of ['./sat.html','./ielts.html?guided=1','./quant.html?subject=chemistry&from=plan','./imat.html?guided=8','./index.html'])assert.ok(h.main.innerHTML.includes('href="'+href+'"'));assert.match(h.main.innerHTML,/https:\/\/mypractice.collegeboard.org\/dashboard/);assert.match(h.main.innerHTML,/practice-tests\/bluebook/);}
test('official SAT entry leaves studying available, explains device needs and does not write a result',()=>{
 const h=screen();exits(h);assert.deepEqual(h.writes,[]);
 assert.match(h.main.innerHTML,/Windowsi või Maci arvutit, iPadi või kooli hallatavat Chromebooki/);
 assert.match(h.main.innerHTML,/iPhone selle täisproovi jaoks ei sobi/);
 assert.ok(h.main.innerHTML.indexOf('iPhone selle täisproovi jaoks ei sobi')<h.main.innerHTML.indexOf('Ava ametlik Bluebooki proov'));
 assert.match(h.main.innerHTML,/pole veel lahendanud ega läbi vaadanud/);
 assert.match(h.main.innerHTML,/Hoia teine selline test/);
 assert.match(h.main.innerHTML,/tulemust ei loeta College Boardist automaatselt/);
 assert.doesNotMatch(SCRIPT,/fetch\(|XMLHttpRequest|StudySync|BackupStore/);
 assert.match(HTML,/<label|sat-official.js/);
});
test('marking a test done opens optional review, preserving unrelated local preferences and all study records',()=>{
 const original={deferred:{chemistry:NOW+999},official:{ielts:{doneAt:NOW-1000}},family:'unchanged'};
 const h=screen({prefs:original});h.click('done');exits(h);
 assert.equal(h.prefs().satDoneAt,NOW);assert.deepEqual(h.prefs().deferred,original.deferred);assert.deepEqual(h.prefs().official.ielts,original.official.ielts);
 assert.equal(h.rows.get('hendrik-chemistry-v1'),'untouched study work');assert.deepEqual(h.writes,[M.PREF_KEY]);
 assert.match(h.main.innerHTML,/Get Tailored Practice/);assert.match(h.main.innerHTML,/for="sat-topic-one"/);assert.match(h.main.innerHTML,/for="sat-topic-two"/);
 assert.doesNotMatch(h.main.innerHTML,/<option[^>]+selected/);
 const reload=screen({prefs:h.prefs()});assert.match(reload.main.innerHTML,/id="sat-official-topics"/);assert.deepEqual(reload.writes,[]);
});
test('one or two self-selected topics produce honest supported and unsupported next links',()=>{
 const h=screen({prefs:{satDoneAt:NOW-100}});h.change('topic1','sat-linear-equation');h.change('topic2','sat-advanced-math');h.submit();exits(h);
 assert.deepEqual(h.prefs().satReview.topicIds,['sat-linear-equation','sat-advanced-math']);assert.equal(h.prefs().satReview.source,'self_reported_bluebook_review');
 assert.match(h.main.innerHTML,/href="\.\/sat.html\?topic=sat-linear-equation"/);
 assert.doesNotMatch(h.main.innerHTML,/sat.html\?topic=sat-advanced-math/);
 assert.match(h.main.innerHTML,/pole Õpitaskus veel vastavat harjutuste kogu/);
 assert.match(h.main.innerHTML,/Teemavalik on salvestatud selles brauseris/);
 assert.deepEqual(Object.keys(h.prefs().satReview).sort(),['reviewedAt','source','topicIds','version']);
});
test('empty topic selection is optional and cannot create false review evidence',()=>{
 const h=screen({prefs:{satDoneAt:NOW-100}}),before=h.rows.get(M.PREF_KEY);h.submit();
 assert.equal(h.rows.get(M.PREF_KEY),before);assert.deepEqual(h.writes,[]);assert.match(h.main.innerHTML,/Vali üks või kaks teemat või jätka praegu teemavalikuta/);exits(h);
 assert.match(h.main.innerHTML,/Jätkan praegu teemavalikuta/);
});
test('review choices can be edited and removed while other preferences and done marker survive',()=>{
 const prefs=M.saveReview({deferred:{chemistry:NOW+500}},['sat-inferences'],NOW-100),h=screen({prefs});
 h.click('edit');assert.match(h.main.innerHTML,/<option value="sat-inferences" selected/);
 h.change('topic1','sat-transitions');h.submit();assert.deepEqual(h.prefs().satReview.topicIds,['sat-transitions']);
 h.click('clear');assert.equal(h.prefs().satReview,undefined);assert.equal(h.prefs().satDoneAt,NOW);assert.equal(h.prefs().deferred.chemistry,NOW+500);exits(h);
 assert.match(h.main.innerHTML,/id="sat-official-topics"/);
});
test('malformed or unavailable preference storage never overwrites prior values or blocks links',()=>{
 for(const settings of [{raw:'{broken'},{failRead:true},{raw:'[]'}]){
  const h=screen(settings),before=[...h.rows];h.click('done');
  assert.deepEqual([...h.rows],before);assert.deepEqual(h.writes,[]);exits(h);
  assert.match(h.main.innerHTML,/Valikuid ei õnnestunud salvestada/);assert.doesNotMatch(h.main.innerHTML,/Sinu märge on salvestatud/);
 }
});
test('failed save retains selections without claiming persistence or advancing the saved stage',()=>{
 const h=screen({prefs:{satDoneAt:NOW-100},failWrite:true}),before=h.rows.get(M.PREF_KEY);
 h.change('topic1','sat-transitions');h.submit();assert.equal(h.rows.get(M.PREF_KEY),before);assert.deepEqual(h.writes,[]);
 assert.match(h.main.innerHTML,/value="sat-transitions" selected/);assert.match(h.main.innerHTML,/Valikuid ei õnnestunud salvestada/);
 assert.doesNotMatch(h.main.innerHTML,/Teemavalik on salvestatud|3\. Proovi oma valitud/);exits(h);
});
test('explicit preference write re-reads other page updates and offline choices survive reload',()=>{
 const h=screen({prefs:{satDoneAt:NOW-100},online:false});assert.match(h.main.innerHTML,/Oled võrguühenduseta/);
 h.rows.set(M.PREF_KEY,JSON.stringify({satDoneAt:NOW-100,deferred:{ielts:NOW+500},official:{ielts:{until:NOW+600}}}));
 h.change('topic1','sat-mean-median');h.submit();assert.equal(h.prefs().deferred.ielts,NOW+500);assert.equal(h.prefs().official.ielts.until,NOW+600);
 const reload=screen({prefs:h.prefs(),online:false});assert.match(reload.main.innerHTML,/sat.html\?topic=sat-mean-median/);exits(reload);
 const before=reload.rows.get(M.PREF_KEY);reload.connection(true);assert.equal(reload.rows.get(M.PREF_KEY),before);assert.deepEqual(reload.writes,[]);
});
function reportPage(levels=['easy','hard']){
 const lines=levels.flatMap((level,i)=>[{text:['Algebra','Expression of Ideas'][i],confidence:95,bbox:{x0:20,y0:i*100+20,x1:230,y1:i*100+40}},
 {text:'Difficulty level: '+level,confidence:95,bbox:{x0:20,y0:i*100+65,x1:250,y1:i*100+85}}]);
 return {text:'PRIVATE PERSON NAME AND RAW REPORT',lines,width:500,height:300};
}
test('screenshot automatically selects practice without retaining image, name, OCR text, score or test completion',async()=>{
 const h=screen({prefs:{deferred:{chemistry:NOW+100},family:'keep'},reader:{async read(){return reportPage();}}});
 assert.match(h.main.innerHTML,/Bluebook on College Boardi ametlik äpp/);assert.match(h.main.innerHTML,/Knowledge and Skills/);
 await h.upload([{name:'private-person.png',type:'image/png'}]);exits(h);
 const p=h.prefs();assert.equal(p.satReview.source,'unverified_sat_screenshot');assert.equal(p.satReview.version,2);
 assert.deepEqual(M.getReview(p,NOW).topicIds,['sat-linear-equation','sat-transitions']);
 assert.equal(p.satDoneAt,undefined);assert.equal(p.official?.sat?.doneAt,undefined);
 assert.equal(p.deferred.chemistry,NOW+100);assert.equal(p.family,'keep');
 assert.deepEqual(h.writes,[M.PREF_KEY]);assert.equal(h.rows.get('hendrik-chemistry-v1'),'untouched study work');
 assert.doesNotMatch(JSON.stringify(p),/PRIVATE|RAW REPORT|private-person|image\/png|data:image|base64|totalScore/);
 assert.match(h.main.innerHTML,/Järgmine kontroll pildi põhjal/);assert.match(h.main.innerHTML,/sat.html\?topic=sat-linear-equation/);
 assert.match(h.main.innerHTML,/Pildilugeja võib eksida/);assert.doesNotMatch(h.main.innerHTML,/Valisid need teemad oma proovi ülevaate põhjal/);
 const reload=screen({prefs:p,online:false});exits(reload);assert.match(reload.main.innerHTML,/Järgmine kontroll pildi põhjal/);
});
test('total-only or contradictory screenshots never replace saved practice choices',async()=>{
 const previous=M.saveReview({},['sat-area-volume'],NOW-100);
 const h=screen({prefs:previous,reader:{async read(file){return file.kind==='total'?{text:'SAT TOTAL 1200',lines:[],width:400,height:600}:reportPage(file.levels);}}});
 const before=h.rows.get(M.PREF_KEY);await h.upload([{kind:'total'}]);assert.equal(h.rows.get(M.PREF_KEY),before);assert.match(h.main.innerHTML,/Ainult koguskoori järgi/);exits(h);
 await h.upload([{levels:['easy','hard']},{levels:['hard','easy']}]);assert.equal(h.rows.get(M.PREF_KEY),before);assert.match(h.main.innerHTML,/ei olnud üheselt loetavad/);exits(h);
});
test('cancel and later manual choice cannot be overwritten by stale OCR completion',async()=>{
 let resolve,signal;
 const h=screen({prefs:{satDoneAt:NOW-100},reader:{read(file,options){signal=options.signal;return new Promise(r=>resolve=r);}}});
 const job=h.upload([{}]);assert.match(h.main.innerHTML,/Katkestan pildi lugemise/);exits(h);
 h.click('cancel-image');assert.equal(signal.aborted,true);resolve(reportPage());await job;assert.equal(h.prefs().satReview,undefined);
 const job2=h.upload([{}]);h.change('topic1','sat-mean-median');h.submit();resolve(reportPage());await job2;
 assert.equal(h.prefs().satReview.source,'self_reported_bluebook_review');assert.deepEqual(h.prefs().satReview.topicIds,['sat-mean-median']);
});
test('a newer screenshot wins even when an earlier reader ignores cancellation',async()=>{
 const pending=[];const h=screen({reader:{read(){return new Promise(resolve=>pending.push(resolve));}}});
 const first=h.upload([{}]),second=h.upload([{}]);pending[1](reportPage(['hard','easy']));await second;
 const before=h.rows.get(M.PREF_KEY);pending[0](reportPage());await first;assert.equal(h.rows.get(M.PREF_KEY),before);
 assert.equal(M.getReview(h.prefs(),NOW).topicIds[0],'sat-transitions');
});
test('reader failures, too many files and failed storage leave study open and never claim a saved result',async()=>{
 for(const settings of [{reader:{async read(){throw Error('PRIVATE raw failure');}}},{failWrite:true,reader:{async read(){return reportPage();}}}]){
  const h=screen({...settings,prefs:{satDoneAt:NOW-100}}),before=h.rows.get(M.PREF_KEY);await h.upload([{}]);
  assert.equal(h.rows.get(M.PREF_KEY),before);assert.deepEqual(h.writes,[]);exits(h);
  assert.doesNotMatch(h.main.innerHTML,/PRIVATE|Pilt loetud|Järgmine kontroll pildi põhjal/);
 }
 let calls=0;const h=screen({reader:{async read(){calls++;return reportPage();}}});await h.upload([1,2,3,4,5]);
 assert.equal(calls,0);assert.deepEqual(h.writes,[]);exits(h);
});
test('screenshot writes preserve concurrent unrelated preferences and pagehide cancels recognition',async()=>{
 let resolve,signal;const h=screen({prefs:{family:'original'},reader:{read(file,options){signal=options.signal;return new Promise(r=>resolve=r);}}});
 const job=h.upload([{}]);h.rows.set(M.PREF_KEY,JSON.stringify({family:'newer',deferred:{ielts:NOW+10}}));resolve(reportPage());await job;
 assert.equal(h.prefs().family,'newer');assert.equal(h.prefs().deferred.ielts,NOW+10);
 const before=h.rows.get(M.PREF_KEY),job2=h.upload([{}]);h.events.pagehide();assert.equal(signal.aborted,true);resolve(reportPage(['hard','easy']));await job2;assert.equal(h.rows.get(M.PREF_KEY),before);
});
test('Safari back-cache return resets cancelled reading and refreshes newer preferences',async()=>{
 let resolve;const h=screen({reader:{read(){return new Promise(r=>resolve=r);}}});
 const job=h.upload([{}]);assert.match(h.main.innerHTML,/Katkestan pildi lugemise/);
 h.events.pagehide();const newer=M.saveReview({},['sat-transitions'],NOW-1);h.rows.set(M.PREF_KEY,JSON.stringify(newer));
 h.events.pageshow();assert.doesNotMatch(h.main.innerHTML,/Katkestan pildi lugemise|Avan pildilugejat/);
 assert.match(h.main.innerHTML,/sat.html\?topic=sat-transitions/);resolve(reportPage());await job;
 assert.deepEqual(h.prefs(),newer);exits(h);
 h.rows.set(M.PREF_KEY,'{unreadable');h.events.pageshow();assert.equal(h.rows.get(M.PREF_KEY),'{unreadable');assert.match(h.main.innerHTML,/ei saanud lugeda/);exits(h);
});
test('another tab changing preferences cancels pending screenshot rather than overwriting the newer choice',async()=>{
 let resolve,signal;const h=screen({reader:{read(file,options){signal=options.signal;return new Promise(r=>resolve=r);}}});
 const job=h.upload([{}]);const newer=M.saveReview({},['sat-mean-median'],NOW-1);h.rows.set(M.PREF_KEY,JSON.stringify(newer));
 h.events.storage({key:M.PREF_KEY});assert.equal(signal.aborted,true);resolve(reportPage());await job;
 assert.deepEqual(h.prefs(),newer);assert.match(h.main.innerHTML,/sat.html\?topic=sat-mean-median/);exits(h);
});
test('after review the local science preference is optional, reversible and stores no score',()=>{
 const now=Date.parse('2027-01-09T12:00:00Z'),prefs=M.saveReview({},['sat-inferences'],now-10000);
 const h=screen({prefs,now});exits(h);assert.deepEqual(h.writes,[]);
 h.click('science-plan');assert.deepEqual(h.prefs(),{...prefs,scienceChoiceAt:now});
 h.click('usual-plan');assert.deepEqual(h.prefs(),prefs);exits(h);
 const fail=screen({prefs,now,failWrite:true});
 fail.click('science-plan');assert.deepEqual(fail.prefs(),prefs);exits(fail);
});
function scorePage(...values){
 return {text:'PRIVATE name and test ID',width:600,height:400,lines:values.map((text,i)=>({text,confidence:95,bbox:{x0:20,x1:400,y0:i*35+20,y1:i*35+40}}))};
}
const pair=JSON.stringify({confirmed:true,invitationHash:'b'.repeat(64),key:'k'.repeat(43)});
test('a single SAT upload supports both practice suggestions and a correctable log entry, with one sync event only after confirmation',async()=>{
 assert.ok(HTML.includes('./result-reader-model.js')&&HTML.indexOf('result-reader-model.js')<HTML.indexOf('sat-official.js'));
 const h=screen({reader:{async read(f){return f;}}});
 h.rows.set(P.connection,pair);
 await h.upload([scorePage('Reading & Writing: 610','Math 750'),reportPage()]);
 assert.deepEqual(h.writes,[]);assert.deepEqual(h.entries(),[]);assert.deepEqual(h.dispatched,[]);
 assert.match(h.main.innerHTML,/id="sat-scores"/);
 assert.match(h.main.innerHTML,/name="rw"[^>]+value="610"/);
 assert.match(h.main.innerHTML,/name="math"[^>]+value="750"/);
 assert.match(h.main.innerHTML,/Lineaarvõrrandid/);exits(h);
 h.correct('math','760');h.correct('date','2026-11-25');h.correct('timed',true);h.correct('seen','fresh');
 h.connection(false);
 assert.match(h.main.innerHTML,/name="math"[^>]+value="760"/);
 h.saveScore('full');
 const [item]=h.entries();
 assert.equal(item.exam,'sat');assert.equal(item.scope,'full');assert.equal(item.date,'2026-11-25');
 assert.equal(item.seen,'fresh');assert.equal(item.timed,true);assert.equal(item.gap,'none');
 assert.deepEqual(item.results,{math:{score:760},rw:{score:610}});
 assert.equal(h.writes.length,2);assert.ok(h.writes[0].startsWith('opitasku-practice-log:v1:'+'b'.repeat(64)+':'));
 assert.deepEqual(h.dispatched,['paired-work-changed']);assert.equal(h.writes[1],M.PREF_KEY);
 assert.match(h.main.innerHTML,/sat.html\?topic=sat-linear-equation/);
 assert.doesNotMatch(JSON.stringify([...h.rows]),/PRIVATE|test ID|image\/png/);
 assert.doesNotMatch(h.main.innerHTML,/id="sat-scores"/);exits(h);
 h.saveScore('full');assert.equal(h.entries().length,1);assert.deepEqual(h.dispatched,['paired-work-changed']);
});
test('one SAT score can only save as partial, without inventing timing, exposure or domains',async()=>{
 const h=screen({reader:{async read(){return scorePage('Math 650');}}});
 await h.upload([{}]);assert.deepEqual(h.writes,[]);assert.equal(h.prefs(),null);exits(h);
 assert.match(h.main.innerHTML,/ainult sellesse brauserisse/);
 h.saveScore('full');assert.deepEqual(h.entries(),[]);assert.match(h.main.innerHTML,/Lisa ülejäänud osad/);
 h.correct('math','278');h.saveScore('part');assert.deepEqual(h.entries(),[]);assert.match(h.main.innerHTML,/kümne kaupa/);
 h.correct('math','630');h.saveScore('part');
 const [item]=h.entries();assert.deepEqual(item.results,{math:{score:630}});
 assert.equal(item.scope,'part');assert.equal(item.timed,false);assert.equal(item.seen,'unknown');
 assert.equal(h.prefs(),null);assert.match(h.main.innerHTML,/SAT-i osa punktid on päevikus/);exits(h);
});
test('scores cannot cross browser pairing during reading, review, redraw or saving',async()=>{
 for(const when of ['reading','submit','draw','storage']){
   let resolve;
   const h=screen({reader:{read(){return new Promise(r=>resolve=r);}}});
   const pending=h.upload([{}]);
   if(when==='reading')h.rows.set(P.connection,pair);
   resolve(scorePage('Reading & Writing: 610','Math 750'));await pending;
   if(when!=='reading'){assert.match(h.main.innerHTML,/id="sat-scores"/);h.rows.set(P.connection,pair);}
   if(when==='draw')h.connection(false);
   if(when==='storage')h.events.storage({key:P.connection});
   h.saveScore('full');
   assert.deepEqual(h.writes,[]);assert.deepEqual(h.dispatched,[]);assert.deepEqual(h.entries(),[]);
   assert.doesNotMatch(h.main.innerHTML,/id="sat-scores"|value="750"/);assert.match(h.main.innerHTML,/ühendus muutus/);exits(h);
 }
});
test('SAT score review is optional, recoverable on write failure and cannot silently store totals',async()=>{
 const h=screen({failWrite:true,reader:{async read(f){return f;}}});
 await h.upload([scorePage('Your Total Score 1400')]);
 assert.doesNotMatch(h.main.innerHTML,/id="sat-scores"/);assert.match(h.main.innerHTML,/practice-log.html\?exam=sat&amp;baseline=sat/);
 await h.upload([scorePage('Math 710')]);h.saveScore('part');
 assert.match(h.main.innerHTML,/Punkte ei saanud salvestada/);assert.match(h.main.innerHTML,/value="710"/);
 assert.deepEqual(h.dispatched,[]);assert.deepEqual(h.entries(),[]);exits(h);
 h.click('discard-score');assert.doesNotMatch(h.main.innerHTML,/id="sat-scores"/);assert.deepEqual(h.writes,[]);exits(h);
});
test('a score plus topic upload, even one section, leaves preferences alone before a successful opt-in save',async()=>{
 for(const mode of ['discard','skip','failed','switch','concurrent']){
   const h=screen({failWrite:mode==='failed',reader:{async read(f){return f;}}});
   await h.upload([scorePage('Math 630'),reportPage()]);
   assert.deepEqual(h.writes,[]);assert.match(h.main.innerHTML,/name="useReview" type="checkbox" checked/);
   if(mode==='discard')h.click('discard-score');
   else{
     if(mode==='skip')h.correct('useReview',false);
     if(mode==='switch')h.rows.set(P.connection,pair);
     if(mode==='concurrent'){
       h.rows.set(M.PREF_KEY,JSON.stringify(M.saveReview({},['sat-transitions'],NOW-1)));
       h.events.storage({key:M.PREF_KEY});
       assert.doesNotMatch(h.main.innerHTML,/name="useReview" type="checkbox" checked/);
     }
     h.saveScore('part');
   }
   assert.ok(!h.writes.includes(M.PREF_KEY));exits(h);
   assert.equal(h.entries().length,['skip','concurrent'].includes(mode)?1:0);
 }
});
test('two-column photo to a paired log and the actual sync handler, using only an in-memory endpoint',async()=>{
 const h=screen({reader:{async read(f){return f;}}});
 h.rows.set(P.connection,pair);
 const W=require('../src/paired-work-model.js'),S=require('../src/science-model.js');
 const sent=[];
 let run;
 const w=Object.assign(h.syncWindow,{localStorage:h.store,ScienceModel:S,PracticeLog:P,PairedWorkModel:W,
   crypto:require('node:crypto'),Event,navigator:{onLine:true},document:Object.assign(new EventTarget(),{hidden:false,getElementById:()=>null}),
   setTimeout(fn){run=fn;return 1;},clearTimeout(){run=null;},setInterval(){},
   async fetch(url,options){
     const payload=JSON.parse(options.body),{module,revision,data}=payload;
     if(module==='paired-work-index-v1')return Response.json({format:'paired-work-v1',work:{}});
     sent.push(payload);
     return Response.json({revision:revision+1,data:W.merge(module,undefined,data)});
   }
 });
 const sync=require('../src/paired-sync.js')(w);
 sync.start();await run();run=null;
 const line=(text,x0,y0,width)=>({text,confidence:95,bbox:{x0,y0,x1:x0+width,y1:y0+22}});
 const columns={text:'PRIVATE name',width:1000,height:500,lines:[
   line('Reading and Writing',30,20,220),line('Math',580,20,80),
   line('680',580,74,60),line('610',30,74,60)]};
 await h.upload([columns]);assert.equal(run,null);assert.deepEqual(sent,[]);
 h.saveScore('full');assert.equal(typeof run,'function');
 await run();assert.equal(sync.status().state,'saved');
 assert.equal(sent.length,1);assert.equal(sent[0].module,'practice-results-v1');
 assert.deepEqual(sent[0].data.items,h.entries());
 assert.deepEqual(sent[0].data.items[0].results,{math:{score:680},rw:{score:610}});
 assert.doesNotMatch(JSON.stringify(sent),/PRIVATE|image|bbox|lines|confidence/);
 assert.match(HTML,/src="\.\/backup-client\.js"/);
});
