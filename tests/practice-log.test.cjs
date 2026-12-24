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
 assert.doesNotMatch(html,/name="score"|backup-sync.js|action="https?:|type="file"[^>]+name=/);
 assert.match(html,/id="restore-file" type="file" accept="\.json,application\/json"/);
 assert.match(html,/id="restore-confirm"/);
});
const science={...sat,exam:'science',scope:'subject',seen:'fresh',timed:true,results:{physics:row}};
const nextId=()=>{let i=0;return ()=>id.replace(/^5432/,String(++i).padStart(4,'0'));};
test('a timed single Tartu discipline may be logged as its own complete sample without pretending to cover both',()=>{
 assert.ok(M.scopes('science').subject);assert.equal(M.scopes('sat').subject,undefined);
 assert.equal(M.normalize(science).scope,'subject');
 assert.throws(()=>M.normalize({...science,scope:'full'}));
 assert.throws(()=>M.normalize({...science,results:{physics:row,chemistry:row}}));
 assert.throws(()=>M.normalize({...sat,scope:'subject'}));
});
test('v1 export and restore of all four practice types is opt-in and idempotent, including earlier pretty-printed backups',()=>{
 const source=store(),dest=store(),original=M.open(source),restored=M.open(dest),uuid=nextId();
 for(const [i,input] of [sat,science,{...sat,exam:'academic',results:{sample:row}},{...sat,exam:'imat',results:{logic:row}}].entries()){
  original.save(input,uuid(),now+i);
 }
 const file=original.exportFile();
 assert.equal(file.unreadable,0);
 const oldFormat=JSON.stringify({format:'practice-summary-v1',items:original.list().items},null,2);
 const initial=restored.preview(oldFormat);
 assert.deepEqual(initial.counts,{sat:1,academic:1,science:1,imat:1});
 assert.equal(initial.newCount,4);assert.equal(dest.length,0);
 assert.deepEqual(initial.confirm(uuid),{added:4,remaining:0});
 assert.deepEqual(restored.list(),original.list());
 const again=restored.preview(file.text);
 assert.equal(again.newCount,0);assert.equal(again.existing,4);
 assert.deepEqual(again.confirm(uuid),{added:0,remaining:0});
 assert.equal(dest.length,4);
});
test('restore preserves same-time distinct attempts, exact duplicate multiplicity, corrections, overflow and unreadable originals',()=>{
 const source=store(),dest=store(),a=M.open(source),b=M.open(dest),uuid=nextId();
 a.save(sat,uuid(),now);a.save(sat,uuid(),now);a.save({...sat,results:{math:{score:730}}},uuid(),now);
 b.save(sat,id,now);
 const key=dest.key(0)+'bad';dest.setItem(key,'[');
 const file=a.exportFile().text;
 const originalKey=dest.key(0),saved=dest.getItem(originalKey);
 assert.deepEqual(b.preview(file).confirm(()=>id),{added:0,remaining:2});
 const write=dest.setItem;
 dest.setItem=(k,v)=>{if(dest.length>=3)throw Error('quota');write(k,v);};
 assert.deepEqual(b.preview(file).confirm(uuid),{added:1,remaining:1});
 dest.setItem=write;
 assert.deepEqual(b.preview(file).confirm(uuid),{added:1,remaining:0});
 assert.equal(dest.getItem(originalKey),saved);assert.equal(dest.getItem(key),'[');
 assert.equal(b.exportFile().unreadable,1);assert.equal(b.list().items.length,3);
 assert.equal(b.preview(file).newCount,0);
});
test('invalid file formats and unknown fields cannot write data and a valid subset requires confirmation',()=>{
 const data=store(),book=M.open(data),good={...M.normalize(sat),at:now};
 const file=items=>JSON.stringify({format:'practice-summary-v1',items});
 for(const bad of ['{','[3]','{}',file([]),file([good]).replace('v1','v2'),file([good]).replace('items','sessions')])assert.throws(()=>book.preview(bad));
 const rows=[good,{...good,at:-1},{...good,at:1e22},{...good,at:'4'},{...good,answer:'private'},null,
  {...good,results:{math:{score:700,secret:42}}},{...good,date:'2030-07-14'},{...good,results:{math:{score:700},alien:{score:600}}}];
 const plan=book.preview(file(rows));
 assert.equal(plan.newCount,1);assert.equal(plan.rejected,rows.length-1);assert.equal(data.length,0);
 plan.confirm(nextId());
 assert.equal(data.length,1);assert.deepEqual(book.list().items,[good]);
 assert.doesNotMatch(book.exportFile().text,/private|secret|alien/);
});
test('two previews cannot duplicate rows, and changing the connection invalidates a preview without leaking scope',()=>{
 const s=store(),file=JSON.stringify({format:'practice-summary-v1',items:[{...M.normalize(sat),at:now}]});
 const a=M.open(s),b=M.open(s),first=a.preview(file),second=b.preview(file),uuid=nextId();
 first.confirm(uuid);assert.deepEqual(second.confirm(uuid),{added:0,remaining:0});
 const earlier=a.preview(file);
 const tag='e'.repeat(64);
 s.setItem(M.connection,JSON.stringify({confirmed:true,invitationHash:tag}));
 assert.throws(()=>earlier.confirm(uuid));assert.throws(()=>a.exportFile());
 const paired=M.open(s);
 assert.equal(paired.paired,true);assert.equal(paired.list().items.length,0);
 assert.equal(paired.preview(file).confirm(uuid).added,1);
 assert.ok(!paired.exportFile().text.includes(tag));
 const key=s.key(2),keep=s.getItem(key);
 const pending=paired.preview(file);s.data.delete(key);
 assert.throws(()=>pending.confirm(uuid));assert.equal(s.getItem(key),null);
 s.setItem(key,keep);
 assert.equal(paired.list().items.length,1);
});
