const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const M=require('../src/practice-log-model.js');
const now=Date.parse('2024-12-22T22:30:00Z');
const id='54321432-2134-4367-a890-123456789012';
const sat={date:'2024-12-23',exam:'sat',scope:'part',seen:'unknown',timed:false,focus:'',gap:'none',results:{math:{score:'700'}}};
const row={right:'0',total:'6',blank:''};
function store(){
 const data=new Map();
 return {data,get length(){return data.size;},key:i=>Array.from(data.keys())[i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
}
test('SAT parts stay separate, partial scores are never scaled and a full test needs both scores',()=>{
 assert.equal(M.day(now),'2024-12-23');
 const normalized=M.normalize(sat);
 assert.deepEqual(M.summary(normalized),['Math 700']);
 assert.equal(M.next(normalized).href,'./sat.html?section=maths');
 const results={...sat.results,rw:{score:620}};
 assert.throws(()=>M.normalize({...sat,scope:'full'}));
 assert.equal(M.summary(M.normalize({...sat,results})).length,2);
 const full=M.normalize({...sat,results,scope:'full',focus:'rw',timed:true,seen:'fresh'});
 assert.equal(M.summary(full).at(-1),'Kokku 1320');
 assert.equal(M.next(full).href,'./sat.html?section=english');
 assert.equal(M.next({...full,focus:''}).href,'./sat-official.html');
});
test('Reject invalid rows without substituting a zero or creating a scaled result',()=>{
 for(const score of ['',null,0,180,815,1000,712,'7e2',{},'  ',undefined])assert.throws(()=>M.normalize({...sat,results:{math:{score}}}));
 for(const fields of [{seen:'maybe'},{timed:'yes'},{exam:'toString'},{focus:'rw'},{gap:'__proto__'},{date:'2026-02-29'},{date:'2024-12-24'}])assert.throws(()=>M.normalize({...sat,...fields},'2024-12-23'));
});
test('Partial IMAT and Tartu totals distinguish blank, zero, unknown, reviewed and partial',()=>{
 for(const [exam,id] of [['imat','biology'],['science','chemistry'],['academic','sample']]){
  const raw={...sat,exam,seen:'seen',gap:'units',results:{[id]:row}};
  const n=M.normalize(raw);
  assert.deepEqual(n.results[id],{right:0,total:6,blank:null});
  assert.equal(n.seen,'seen');assert.match(M.next(n).tip,/ühik/);
  assert.match(M.summary(n)[0],/0\/6 õigesti$/);
  for(const entry of [{total:0},{right:7},{blank:'-1'},{right:3,blank:4},{right:''}]){
   assert.throws(()=>M.normalize({...raw,results:{[id]:{...row,...entry}}}));
  }
  assert.match(M.summary(M.normalize({...raw,results:{[id]:{...row,blank:2}}}))[0],/4 vale, 2 tühja/);
 }
});
test('Full IMAT captures five raw sections, uses chosen gap and has no extrapolated total',()=>{
 const results=Object.fromEntries(Object.keys(M.exams.imat.parts).map(id=>[id,row]));
 const n=M.normalize({...sat,exam:'imat',focus:'biology',scope:'full',results});
 assert.equal(M.summary(n).length,5);
 assert.equal(M.next(n).href,'./imat.html?guided=8');
});
test('Separate offline rows survive second-tab saves, bad records and conflicting keys. No extra fields persisted',()=>{
 const s=store(),a=M.open(s),b=M.open(s);
 a.save({...sat,essay:'omitted',results:{math:{score:700,secret:42}}},id,now);
 assert.throws(()=>b.save(sat,id,now));
 b.save({...sat,seen:'seen'},id.replace(/^5/,'2'),now+1);
 const first=s.key(0);
 s.setItem(first+'broken','{');
 const view=a.list();
 assert.equal(view.items.length,2);assert.equal(view.unreadable,1);assert.equal(view.items[0].seen,'seen');
 assert.doesNotMatch(s.getItem(first),/omitted|essay|secret/);
 assert.equal(s.getItem(first+'broken'),'{');
 s.setItem=()=>{throw Error('quota');};
 assert.throws(()=>a.save(sat,id.replace(/^5/,'3'),now+2));assert.equal(a.list().items.length,2);
});
test('Pairing changes hide other history, refuse writes from stale tabs and never copy connection data into results',()=>{
 const s=store(),local=M.open(s);local.save(sat,id,now);
 for(const tag of ['a','b']){
  s.setItem(M.connection,JSON.stringify({confirmed:true,invitationHash:tag.repeat(64),key:'do-not-copy'}));
  const paired=M.open(s);
  assert.equal(paired.list().items.length,0);
  assert.throws(()=>local.list());assert.throws(()=>local.save(sat,id,now));
  paired.save(sat,id,now);
  assert.equal(paired.list().items.length,1);
 }
 for(const [k,v] of s.data)if(k!==M.connection)assert.doesNotMatch(k+v,/do-not-copy/);
 s.setItem(M.connection,'{"confirmed":false}');assert.throws(()=>M.open(s));
 s.data.delete(M.connection);assert.equal(M.open(s).list().items.length,1);
});
test('The summary cannot modify official study records or upload input',()=>{
 for(const f of ['practice-log.js','practice-log-model.js']){
  const src=fs.readFileSync('src/'+f,'utf8');
  assert.doesNotMatch(src,/fetch\(|XMLHttpRequest|sendBeacon|\.innerHTML|StudySync|BackupStore|\.removeItem\(/);
 }
 const html=fs.readFileSync('src/practice-log.html','utf8');
 assert.match(html,/href="\.\/index.html"/);assert.match(html,/ainult sellesse brauserisse/);
 assert.doesNotMatch(html,/type="file"|name="score"|backup-sync.js/);
});
