const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../src/result-focus.js');
const PracticeLog=require('../src/practice-log-model.js');
const ResultReaderModel=require('../src/result-reader-model.js');
const SatResultModel=require('../src/sat-result-model.js');
const SatOfficial=require('../src/sat-official-model.js');
const MedicalPlan=require('../src/medical-plan.js');
const ScienceBank=require('../src/science-content.js');
const now=Date.parse('2027-01-05T13:00:00Z');
function env(){
  const data=new Map(),state={sessions:[]};
  const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),key:i=>[...data.keys()][i],get length(){return data.size;}};
  const win={localStorage,PracticeLog,ResultReaderModel,SatResultModel,SatOfficial,MedicalPlan,ScienceBank,ScienceModel:{open:()=>({state})}};
  const book=PracticeLog.open(localStorage);
  return {win,book,state,data};
}
const page=(...rows)=>({width:980,height:850,lines:rows.map((text,i)=>({text,bbox:{x0:10,y0:20+i*50,x1:400,y1:40+i*50},confidence:94}))});
const chem={kind:'chemistry-practice',subject:'chemistry',href:'./quant.html?subject=chemistry'};
test('marked challenge gives a fixed first exercise with no implicit record or saved image',()=>{
 const {win,data,book}=env();
 const r=F.analyse(win,[page('sample-private-text','Chemistry: 8/10 correct','Incorrect: redox')],'science','chemistry');
 assert.equal(r.target.href,'./science.html?unit=redox');assert.equal(data.size,0);
 assert.equal(JSON.stringify(r).includes('sample-private-text'),false);
 F.remember(win.localStorage,book,r.target,now);
 assert.deepEqual(book.list(),{items:[],unreadable:0});
 assert.deepEqual(JSON.parse([...data.values()][0]),{id:'redox',at:now});
 assert.equal(F.adjust(win,chem,{},now).href,r.target.href);
 for(const kind of ['resume','chemistry-skill','video-help']){
   const x={...chem,kind};assert.equal(F.adjust(win,x,{},now),x);
 }
 assert.equal(F.adjust(win,chem,{},now-1),chem);
 assert.equal(F.adjust(win,chem,{},now+14*86400000),chem);
});
test('photo suggestion cannot cross pairing or force an untrusted URL',()=>{
 const {win,book,data}=env();
 const t=F.route('organic');
 F.remember(win.localStorage,book,t,now);
 win.localStorage.setItem(PracticeLog.connection,JSON.stringify({confirmed:true,invitationHash:'b'.repeat(64)}));
 assert.equal(F.read(win,t.subject,{},now),null);
 assert.throws(()=>F.remember(win.localStorage,book,t,now));
 data.delete(PracticeLog.connection);data.set([...data.keys()][0],JSON.stringify({id:'https://invalid.example',at:now}));
 assert.equal(F.read(win,t.subject,{},now),null);
 assert.equal(F.route('__proto__',SatOfficial),null);
});
test('pending work wins and one matching attempt retires the suggestion irrespective of correctness',()=>{
 const {win,book,state}=env();
 F.remember(win.localStorage,book,F.route('motion'),now);
 const a={kind:'quant-practice',subject:'physics',href:'./quant.html?subject=physics&next=1'};
 const matched={...a,href:'./quant.html?subject=physics&skill=one'};
 assert.equal(F.adjust(win,matched,{},now),matched);
 assert.equal(F.adjust(win,a,{},now).href,'./science.html?unit=motion');
 const id=ScienceBank.units.find(u=>u.id==='motion').steps[0].id;
 state.sessions.push({ended:0,work:{}});
 assert.equal(F.adjust(win,a,{},now),a);
 state.sessions[0].ended=now;
 state.sessions[0].work[id]={at:now,correct:false};
 assert.equal(F.adjust(win,a,{},now),a);
});
test('SAT topical evidence targets the matching scheduled section. Totals and section scores give no topic',()=>{
 const {win,book}=env();
 assert.equal(F.analyse(win,[page('Math: 710','Reading and Writing: 640')],'sat').target,null);
 const d=F.analyse(win,[page('Math: 710','Reading and Writing: 640','Algebra','Difficulty Level: Easy','Geometry and Trigonometry','Difficulty Level: Hard')],'sat');
 assert.equal(d.focus,'math');assert.equal(d.target.id,'sat-linear-equation');
 F.remember(win.localStorage,book,d.target,now);
 const x={kind:'sat-practice',subject:'sat',section:'maths',href:'./sat.html?section=maths'},eng={...x,section:'english'};
 assert.equal(F.adjust(win,eng,{},now),eng);
 const a={kind:'video-practice',videoId:d.target.id,id:'example',stage:'done',answeredAt:now,completedAt:now,correct:false,participant:'guest'};
 const modules={'hendrik-video-practice-v1':{sessions:[a]}};
 assert.equal(F.adjust(win,x,modules,now).href,d.target.href);
 a.participant='learner';assert.equal(F.adjust(win,x,modules,now),x);
});
