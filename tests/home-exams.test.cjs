'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plan = require('../src/medical-plan.js');
const {dates} = require('../src/exam-plan-content.js');
const {calendar,install} = require('../src/home-exams.js');
const focus = plan.ieltsFocus;
const show = (day, confirmed, hidden=false) => calendar(day,dates,focus,confirmed,hidden);

test('tentative planning, official sittings, deadlines and unknown dates are never personal countdowns', () => {
  const view=show('2026-12-17');
  assert.equal(view.items[0].status,'planning');
  assert.equal(view.line,'');
  assert.equal(show('2026-12-17','2026-12-20').line,'');
  assert.equal(show('2026-12-17',focus.endsOn,true).line,'');
  assert.deepEqual(view.items.map(x=>x.id),['ielts','estonian-exam','maths-exam']);
  const other=[{id:'sat',status:'confirmed',date:'2027-01-03',kind:'exam'}, {...dates.find(d=>d.id==='maths-exam'),date:'2027-02-29'}];
  assert.deepEqual(calendar('2027-01-01',other,focus).items,[]);
  assert.equal(show('2027-01-15',focus.endsOn).line,'');
});

test('one nearest exam, final two days with no numbers, no overdue or catch-up state',()=>{
  const tomorrow=show('2026-12-20',focus.endsOn);
  assert.match(tomorrow.line,/homme/);
  assert.match(show('2026-12-17',focus.endsOn).line,/21\. detsember · 4 päeva/);
  for (const [i,word] of ['ülehomme','homme','täna'].entries()) {
    const {line}=show('2026-12-'+(19+i),focus.endsOn);
    assert.ok(line.includes(word)); assert.match(line,/Võta rahulikult/);
    assert.doesNotMatch(line,/[0-9!]/);
  }
  assert.equal(show('2026-12-22',focus.endsOn).line,'');
  assert.equal(show('2027-02-28').line,'');
  assert.match(show('2027-03-01').line,/42 päeva/);
  const two=show('2027-04-10');
  assert.equal(two.items.length,2);
  assert.match(two.line,/Eesti keele riigieksam ülehomme/);
  assert.doesNotMatch(two.line,/Matemaatika/);
  assert.match(show('2027-04-13').line,/Matemaatika riigieksam/);
  assert.deepEqual(show('2027-05-20'),{items:[],line:''});
});

test('Tallinn dates at midnight and the spring DST transition use calendar days',()=>{
  const at=t=>show(plan.day(Date.parse(t)),focus.endsOn);
  assert.match(at('2026-12-18T21:59:59Z').line,/3 päeva/);
  assert.match(at('2026-12-18T22:00:00Z').line,/ülehomme/);
  assert.match(at('2027-03-28T20:59:59Z').line,/15 päeva/);
  assert.match(at('2027-03-28T21:00:00Z').line,/14 päeva/);
});

function fixture(fail=false){
  const events={}, data=new Map(), listeners={}, nodes={}, writes=[];
  function element(id){return {id,textContent:'',children:[],addEventListener(key,fn){listeners[id]=fn;},
    replaceChildren(){this.children=[];}, append(...children){this.children.push(...children);},
    remove(){delete nodes.hint;},after(node){nodes.hint=node;}};}
  const doc={hidden:false,getElementById:id=>nodes[id]??=element(id),createElement:element,
    addEventListener:(e,fn)=>events[e]=fn};
  doc.getElementById('today-plan').querySelector=q=>q==='h2'?doc.getElementById('heading'):nodes.hint;
  const root={document:doc,MedicalPlan:{day:()=>root.today,ieltsFocus:focus},today:'2026-12-17',
    ExamPlanContent:{dates},localStorage:{getItem:k=>data.get(k)??null,setItem(k,v){
      if(fail)throw Error('quota');writes.push(k);data.set(k,v);
    }},setInterval:fn=>events.tick=fn,addEventListener:(e,fn)=>events[e]=fn};
  install(root);
  return {nodes,events,data,root,writes,choose(id,value){nodes[id].checked=value;listeners[id]();}};
}

test('no automatic storage write, reversible confirmation and quiet setting persist across refreshes',()=>{
 const f=fixture();
 assert.deepEqual(f.writes,[]);
 assert.equal(f.nodes.hint,undefined);
 f.choose('exam-confirm',true);
 assert.match(f.nodes.hint.textContent,/4 päeva/);
 f.choose('exam-visible',false);assert.equal(f.nodes.hint,undefined);
 install(f.root);assert.equal(f.nodes.hint,undefined);
 f.choose('exam-visible',true);assert.ok(f.nodes.hint);
 f.choose('exam-confirm',false);assert.equal(f.nodes.hint,undefined);
 assert.ok(f.writes.every(k=>k.startsWith('opitasku-calendar-')));
 f.data.set(f.writes[0],focus.endsOn);
 f.events.storage({key:f.writes[0]});assert.ok(f.nodes.hint);
 f.root.today='2026-12-20';f.events.tick();assert.match(f.nodes.hint.textContent,/homme/);
 f.root.today='2026-12-22';f.events.visibilitychange();assert.equal(f.nodes.hint,undefined);
 assert.equal(f.nodes['exam-confirm-row'].hidden,true);
});

test('unavailable storage keeps hide effective in memory and needs no intervention',()=>{
 const f=fixture(true);
 f.choose('exam-confirm',true);assert.ok(f.nodes.hint);
 f.choose('exam-visible',false);f.events.pageshow();assert.equal(f.nodes.hint,undefined);
 assert.match(f.nodes['exam-note'].textContent,/ainult sellel lehel/);
 assert.equal(f.data.size,0);
 assert.equal(install({document:{getElementById:()=>null}}),undefined);
});

test('one quiet dated summary with at most four deadline links, no inferred booking or optional countdown', () => {
  const f = fixture();
  const links = () => f.nodes['exam-dates'].children.map(row => row.children[0]).filter(a => a.href);
  const ids = () => links().map(a=>a.href.replace('./exam-plan.html#date-',''));
  const summary = () => f.nodes['exam-summary'].children[0]?.textContent || '';
  f.root.today = '2026-12-29'; f.events.tick();
  assert.equal(f.nodes.hint,undefined);
  assert.equal(f.nodes['exam-summary'].textContent,'Järgmine oluline kuupäev');
  assert.equal(summary(),'20. jaanuar · EIS ja IELTS');
  assert.deepEqual(ids(),['school-certificate','unisr-register','sat-spring','academic-register']);
  assert.match(links()[3].textContent,/1\.–10\. märts 2027/);
  f.root.today = '2027-01-21'; f.events.tick();
  assert.match(summary(),/5\. veebruar.*San Raffaele.*soovitus/);
  assert.equal(f.nodes.hint,undefined);
  f.root.today = '2027-02-06'; f.events.tick();
  assert.match(summary(),/12\. veebruar.*eelhindamine.*valikuline/);
  f.root.today = '2027-02-13'; f.events.tick();
  assert.match(summary(),/19\. veebruar.*SAT.*valikuline/);
  assert.doesNotMatch(summary(),/päeva|!|jäänud/);
  f.root.today = '2027-03-01'; f.events.tick();
  assert.match(f.nodes.hint.textContent,/Eesti keele riigieksam/);
  assert.match(summary(),/1\.–10\. märts.*SAIS/);
  assert.ok(!ids().includes('sat-spring'));
  f.root.today = '2027-03-11'; f.events.tick();
  assert.ok(!ids().includes('academic-register'));
  assert.ok(ids().includes('humanitas-register'));
  f.root.today = '2027-07-10'; f.events.tick();
  assert.match(summary(),/15\. juuli.*SAIS-is/);
  f.root.today = '2027-08-20'; f.events.tick();
  assert.equal(summary(),'');
  assert.equal(f.nodes['home-exams'].hidden,true);
  assert.deepEqual(f.writes,[]);
});

test('the same quiet option hides the deadline preview without hiding the date links',()=>{
  const f=fixture();
  f.root.today='2027-01-04';f.events.tick();
  f.choose('exam-visible',false);
  assert.equal(f.nodes['exam-summary'].textContent,'Eksamikuupäevad');
  assert.deepEqual(f.nodes['exam-summary'].children,[]);
  assert.ok(f.nodes['exam-dates'].children[0].children[0].href.includes('school-certificate'));
  f.root.today='2027-01-24';f.events.pageshow();
  assert.deepEqual(f.nodes['exam-summary'].children,[]);
  f.choose('exam-visible',true);
  assert.match(f.nodes['exam-summary'].children[0].textContent,/soovitus/);
});

test('overlapping applications are visible together even when collapsed, and hiding respects both',()=>{
  const f=fixture();
  const hints=day=>{
    f.root.today=day;
    f.events.pageshow();
    return f.nodes['exam-summary'].children.map(child=>child.textContent);
  };
  const feb=hints('2027-02-05');
  assert.match(feb[0],/5\. veebruar.*San Raffaele.*soovitus/);
  assert.match(feb[1],/19\. veebruar.*SAT/);
  assert.match(hints('2027-02-07')[0],/12\. veebruar kl 13\.00.*eelhindamine/);
  const march=hints('2027-03-09');
  assert.equal(march.length,2);
  assert.match(march[0],/1\.–10\. märts.*SAIS/);
  assert.match(march[1],/11\. märts kl 13\.00.*Humanitas/);
  assert.match(f.nodes.hint.textContent,/Eesti keele riigieksam/);
  assert.ok(!f.nodes['home-exams'].open);
  assert.deepEqual(f.writes,[]);
  f.choose('exam-visible',false);
  assert.deepEqual(hints('2027-03-09'),[]);
  assert.equal(f.nodes.hint,undefined);
  assert.ok(f.nodes['exam-dates'].children.some(li=>li.children[0].href?.includes('humanitas-register')));
});

test('enrolment, dispatch and later offer reminders remain conditional and separate from an exam countdown',()=>{
  const f=fixture();
  const text=day=>{
    f.root.today=day;
    f.events.pageshow();
    return f.nodes['exam-summary'].children.map(child=>child.textContent).join(' ');
  };
  assert.match(text('2027-04-20'),/28\. aprill kl 13\.00.*Humanitas.*kui kandideerisid.*20\. mai kl 16\.00.*San Raffaele/);
  assert.match(text('2027-05-17'),/20\. mai.*San Raffaele.*21\. mai.*SAT/);
  assert.match(text('2027-06-05'),/SAT-i tulemuse tellimine.*soovitus.*14\.–28\. juuni.*SAIS/);
  assert.match(text('2027-06-24'),/14\.–28\. juuni.*SAIS/);
  assert.match(text('2027-07-14'),/15\. juuli.*SAIS.*19\. juuli kl 16\.00.*San Raffaele/);
  assert.match(text('2027-07-16'),/San Raffaele.*kaks kalendripäeva/);
  assert.match(text('2027-07-30'),/Kui ootad TÜ pakkumist/);
  assert.doesNotMatch(text('2027-07-30'),/19\. august|IMAT|jäänud/);
  assert.equal(f.nodes.hint,undefined);
  assert.deepEqual(f.writes,[]);
});
