const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const M=require('../src/sat-official-model.js');
const NOW=Date.UTC(2026,10,29,10);
const SCRIPT=fs.readFileSync(require.resolve('../src/sat-official.js'),'utf8');
const HTML=fs.readFileSync(require.resolve('../src/sat-official.html'),'utf8');
function screen({prefs,raw,failRead=false,failWrite=false,online=true}={}){
 const rows=new Map([[M.PREF_KEY,raw??(prefs===undefined?null:JSON.stringify(prefs))],['hendrik-chemistry-v1','untouched study work']]);
 const writes=[],events={},main={innerHTML:'',events:{},addEventListener(k,v){this.events[k]=v;},focus(){}};
 class Clock extends Date{static now(){return NOW;}}
 const context={SatOfficial:M,document:{getElementById:id=>id==='sat-official'?main:null},navigator:{onLine:online},Date:Clock,
 localStorage:{getItem(k){if(failRead)throw Error('No storage');return rows.get(k)??null;},setItem(k,v){if(failWrite)throw Error('Full');rows.set(k,v);writes.push(k);}},
 addEventListener(k,v){events[k]=v;}};
 context.window=context;vm.runInNewContext(SCRIPT,context,{filename:'sat-official.js'});
 return{main,rows,writes,prefs:()=>JSON.parse(rows.get(M.PREF_KEY)),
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
