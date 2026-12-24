import { summarizeEnglish } from './ielts-overview.js';
import { trialParticipantName, quantSkillDetail } from './learning-report.js';
import '../quant-engine.js';
import '../imat-engine.js';
const Quant=globalThis.QuantEngine;
const quantBanks=Object.fromEntries([...Object.values(globalThis.QuantContent?.subjects||{}),globalThis.ChemistryContent].filter(Boolean).map(b=>[b.key,b]));
const DAY=86400000;
const array=x=>Array.isArray(x)?x:[];
const unique=xs=>[...new Map(xs.filter(x=>x&&typeof x.id==='string').map(x=>[x.id,x])).values()];
const day=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Tallinn',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
const stats=()=>({attempts:0,correct:0,independent:0,independentCorrect:0,unsure:0,unknown:0,sureWrong:0,checks:0,checkCorrect:0,delayed:0,delayedCorrect:0,delayedSure:0,unclassified:0,
 delayedFresh:0,delayedFreshCorrect:0,delayedFamiliar:0,delayedFamiliarCorrect:0,delayedUnknown:0,delayedUnknownCorrect:0,
 delayedFormula:0,delayedFormulaCorrect:0,assisted:0,assistedCorrect:0,recent:0,recentCorrect:0});

// Exact-skill support needs use the full saved history. A later success in a
// different skill cannot clear a failure through the shared topic-card cache.
function quantSupport(key,sessions,c,now,cards,probes){
 const bank=quantBanks[key],topic=bank?.topics.find(t=>t.id===c.id);
 if(!bank||!topic)return {...c,unresolvedSkills:[],skillEvidenceUnknown:true};
 let unknown=false,unknownWrong=false;
 const past=t=>Number.isFinite(t)&&t>0&&t<=now;
 const known=sessions.filter(a=>a.concept===c.id).map(a=>{
  const detail=quantSkillDetail(key,a),first=past(a.answeredAt)&&typeof a.correct==='boolean',check=past(a.checkAnsweredAt||a.completedAt)&&typeof a.checkCorrect==='boolean';
  if(first&&!detail.initialSkill||check&&!detail.checkSkill)unknown=true;
  if(first&&!detail.initialSkill&&!a.correct||check&&!detail.checkSkill&&!a.checkCorrect)unknownWrong=true;
  return {...a,questionIndex:detail.initialSkill?a.questionIndex:-1,checkIndex:detail.checkSkill?a.checkIndex:-1,answeredAt:past(a.answeredAt)?a.answeredAt:0,taughtAt:past(a.taughtAt)?a.taughtAt:0,checkAnsweredAt:past(a.checkAnsweredAt)?a.checkAnsweredAt:0,completedAt:past(a.completedAt)?a.completedAt:0};
 });
 const evidence=Object.entries(Quant.skillEvidence({sessions:known,cards:cards||{}},bank,c.id,probes)).filter(([,value])=>value.attempts>0);
 const unresolvedSkills=evidence.filter(([,value])=>value.needsHelp).map(([skill])=>({skill,title:Object.values(topic.followups||{}).find(r=>r.skill===skill)?.title||null}));
 return {...c,needsHelp:!!(unresolvedSkills.length||unknownWrong||unknown&&c.needsHelp),unresolvedSkills,skillEvidenceUnknown:unknown,due:evidence.length?Math.min(...evidence.map(([,value])=>value.due)):c.due};
}

export function summarize(modules,period='7',now=Date.now()) {
  // Rolling 7/30 days; activity is grouped into local Estonian calendar days.
  const since=period==='all'?0:now-Number(period)*DAY;
  const inRange=t=>Number.isFinite(t)&&t>0&&t>=since&&t<=now;
  const activity=new Map(),timeline=[];
  const touch=(at,n=1)=>{if(inRange(at))activity.set(day(at),(activity.get(day(at))||0)+n);};
  let lastAnswer=0;
  const report={period,since,now,modules:[],other:[],activeDays:0,lastAnswer:0,days:[],timeline:[]};
  for(const [key,id] of [['hendrik-bio-basics-v1','basics'],['hendrik-imat-bio-v1','imat'],['hendrik-maths-v1','maths'],['hendrik-physics-v1','physics'],['hendrik-chemistry-v1','chemistry']]) {
    const data=modules[key]||{},sessions=unique(array(data.sessions)).filter(a=>!a.paper&&!a.id.startsWith('trial-')&&(!a.participant||['learner','hendrik'].includes(a.participant)));
    // Classify against the entire local record BEFORE selecting this period.
    // Exposure evidence is read-only and stays separate from saved item flags.
    const probes=new Map(),support=new Map(),bank=quantBanks[key];
    for(const concept of new Set(sessions.map(a=>a.concept))){
      if(id==='imat'){
        const questions=globalThis.IMAT_CONTENT?.concepts.find(t=>t.id===concept)?.questions;
        const history=globalThis.ImatEngine.probeHistory({sessions,cards:data.cards},concept,now,questions);
        for(const [id,status] of history)probes.set(id,status);
      }else if(bank){
        const card=data.cards?.[concept];
        const c={id:concept,needsHelp:!!card?.needsHelp||card?.failures>0,due:card?.due||0};
        support.set(concept,quantSupport(key,sessions,c,now,data.cards,probes));
      }
    }
    const result={id,...stats(),completed:0,more:0,openedUnanswered:0,unfinished:0,unfinishedDay:0,concepts:[],readingSelfReport:0,supportChecks:0,supportCorrect:0,supportHistory:[]};
    const concepts=new Map();
    for(const a of sessions) {
      if(typeof a.concept!=='string'||a.concept.length>100)continue;
      const first=inRange(a.answeredAt)&&typeof a.correct==='boolean',completion=inRange(a.completedAt);
      const p=id==='basics'&&a.support;
      if(p&&typeof p.correct==='boolean'&&typeof p.id==='string'){
        if(p.answeredAt>0&&p.answeredAt<=now)lastAnswer=Math.max(lastAnswer,p.answeredAt);
        if(inRange(p.answeredAt)){result.supportChecks++;result.supportCorrect+=p.correct?1:0;touch(p.answeredAt);result.supportHistory.push({id:p.id,concept:a.concept,correct:p.correct,unknown:p.selected===null,at:p.answeredAt});}
      }
      if(a.answeredAt>0&&a.answeredAt<=now)lastAnswer=Math.max(lastAnswer,a.answeredAt);
      if(id==='basics'&&a.firstLesson&&typeof a.checkCorrect==='boolean'&&a.completedAt>0&&a.completedAt<=now)lastAnswer=Math.max(lastAnswer,a.completedAt);
      if(inRange(a.startedAt)&&!a.answeredAt&&!a.completedAt)result.openedUnanswered++;
      if(!first&&!completion)continue;
      if(!concepts.has(a.concept))concepts.set(a.concept,{id:a.concept,...stats(),unfinishedDay:0,lastAnswer:0,needsHelp:!!data.cards?.[a.concept]?.needsHelp||!!data.cards?.[a.concept]?.highPending||data.cards?.[a.concept]?.failures>0,due:data.cards?.[a.concept]?.due||0,history:[]});
      const c=concepts.get(a.concept);
      if(first){
        // In foundations, assisted is assigned AFTER the first answer. That answer
        // still precedes the explanation. IMAT can expose teaching before answering.
        const helped=id!=='basics'&&(a.assisted===true||a.helpedAt>0&&a.helpedAt<=a.answeredAt);
        const independent=id==='basics'||a.assisted===false&&!helped;
        const status=probes.get(a.id);
        const supplied=status==='Fresh'&&bank&&Quant.suppliedFormula(bank.topics.find(t=>t.id===a.concept)?.questions[a.questionIndex]);
        for(const target of [result,c]){
          target.attempts++;target.correct+=a.correct?1:0;
          target.independent+=independent?1:0;target.independentCorrect+=independent&&a.correct?1:0;
          target.unsure+=!a.unknown&&a.confidence==='unsure'?1:0;target.unknown+=a.unknown?1:0;
          target.sureWrong+=!a.unknown&&!a.correct&&a.confidence==='sure'?1:0;
          if(helped){target.assisted++;target.assistedCorrect+=a.correct?1:0;}
          else if(status==='Recent'){target.recent++;target.recentCorrect+=a.correct?1:0;}
          else if(a.delayedProbe===true&&independent){
            target.delayed++;target.delayedCorrect+=a.correct?1:0;target.delayedSure+=a.correct&&a.confidence==='sure'?1:0;
            if(id!=='basics'){
              const group='delayed'+(status||'Unknown');
              target[group]++;target[group+'Correct']+=a.correct?1:0;
              if(supplied){target.delayedFormula++;target.delayedFormulaCorrect+=a.correct?1:0;}
            }
          }else if(typeof a.delayedProbe!=='boolean'||!independent)target.unclassified++;
        }
        c.lastAnswer=Math.max(c.lastAnswer,a.answeredAt);touch(a.answeredAt);
        if(!a.completedAt){result.unfinished++;if(now-a.answeredAt>=DAY){result.unfinishedDay++;c.unfinishedDay++;}}
        if(a.error==='Lugesin valesti')result.readingSelfReport++;
        c.history.push({at:a.answeredAt,correct:a.correct,confidence:a.unknown?null:a.confidence,unknown:!!a.unknown,independent,delayed:a.delayedProbe===true&&independent&&status!=='Recent',exposure:status||null,level:a.level,completed:!!a.completedAt});
        timeline.push({at:a.answeredAt,module:id,concept:a.concept,correct:a.correct,unknown:!!a.unknown,completed:!!a.completedAt});
      }
      // Count the FIRST immediate check, not the eventually correct retry.
      const checked=id!=='imat'?completion&&typeof a.checkCorrect==='boolean':first&&array(a.retryAnswers).length>0;
      if(checked){
        const correct=id!=='imat'||(a.targetedPractice&&typeof a.checkCorrect==='boolean')?a.checkCorrect:a.retryErrors?.[0]===null&&a.retryAnswers.length===1&&!!a.completedAt;
        // For IMAT a failed retry cannot finish the session; a single successful
        // retry does. Repeated retries remain an initial miss even after completion.
        for(const target of [result,c]){target.checks++;target.checkCorrect+=correct?1:0;}
        if(id==='basics'&&a.firstLesson){
          // A teaching-first unit has a real check answer, but no independent
          // pre-teaching attempt. Keep the two denominators separate.
          touch(a.completedAt);lastAnswer=Math.max(lastAnswer,a.completedAt);c.lastAnswer=Math.max(c.lastAnswer,a.completedAt);
        }
      }
      if(completion){result.completed++;result.more+=a.moreChosen?1:0;touch(a.completedAt,0);}
    }
    result.concepts=[...concepts.values()].map(c=>({...c,...support.get(c.id),history:c.history.sort((a,b)=>b.at-a.at).slice(0,8)})).sort((a,b)=>Number(b.needsHelp)-Number(a.needsHelp)||(b.attempts-b.correct)-(a.attempts-a.correct)||b.lastAnswer-a.lastAnswer);
    result.supportHistory.sort((a,b)=>b.at-a.at);result.supportHistory=result.supportHistory.slice(0,12);
    report.modules.push(result);
  }
  // Legacy exercises are separate: incompatible task formats must not produce a
  // blended "biology accuracy" or inferred examination readiness.
  for(const [key,id] of [['hendrik-bioloogia-v1','school'],['hendrik-akadeemiline-v1','academic'],['hendrik-tekst-v1','reading']]) {
    const data=modules[key]||{},sessions=unique(id==='academic'?array(data.attempts):[...array(data.sessions),...(data.active?[data.active]:[])]);
    let completed=0,answers=0,correct=0,self=0;
    for(const s of sessions){
      const end=id==='school'?s.completedAt:s.finished;
      if(inRange(end)&&(id!=='school'||s.completed)){completed++;touch(end,0);}
      for(const a of array(id==='reading'?s.solo:s.answers)){
        // Reading has no per-answer timestamp; only finished solo checks can be
        // assigned to a reporting period. Guided checks are deliberately excluded.
        const at=id==='reading'?end:a.at;
        if(!inRange(at)||typeof a.correct!=='boolean')continue;
        if(a.type==='self'){self++;continue;}answers++;correct+=a.correct?1:0;touch(at);lastAnswer=Math.max(lastAnswer,at);
      }
    }
    report.other.push({id,completed,answers,correct,self});
  }
  const nerve=array(modules['hendrik-nerves-feedback-v1']?.firstAnswers).filter(x=>typeof x==='boolean');
  report.nerve={answered:nerve.length,correct:nerve.filter(Boolean).length}; // Lifetime, no reliable answer dates.
  report.english=summarizeEnglish(modules['hendrik-ielts-v1'],since,now);
  const videoSessions=unique(array(modules['hendrik-video-practice-v1']?.sessions));
  const videoAnswers=videoSessions.filter(s=>inRange(s.answeredAt)&&typeof s.correct==='boolean');
  const independentVideo=s=>s.independent===true&&s.assisted===false;
  const videoDays=new Set(videoAnswers.map(s=>day(s.answeredAt)));
  report.videoPractice={applications:videoAnswers.length,correct:videoAnswers.filter(s=>s.correct).length,independent:videoAnswers.filter(independentVideo).length,independentCorrect:videoAnswers.filter(s=>independentVideo(s)&&s.correct).length,delayed:videoAnswers.filter(s=>independentVideo(s)&&s.delayedProbe===true).length,delayedCorrect:videoAnswers.filter(s=>independentVideo(s)&&s.delayedProbe===true&&s.correct).length,firstSeen:videoAnswers.filter(s=>s.repeatedQuestion===false).length,repeated:videoAnswers.filter(s=>s.repeatedQuestion===true).length,unsure:videoAnswers.filter(s=>s.confidence==='unsure').length,sureWrong:videoAnswers.filter(s=>s.confidence==='sure'&&!s.correct).length,opened:videoSessions.filter(s=>inRange(s.openedAt||s.startedAt)).length,unfinished:videoSessions.filter(s=>!s.answeredAt&&inRange(s.startedAt)).length,activeDays:videoDays.size,days:[...videoDays].sort(),completed:0,ordinaryBlockCredit:false,chainCredit:false,masteryCredit:false};
  for(const s of videoAnswers){touch(s.answeredAt);lastAnswer=Math.max(lastAnswer,s.answeredAt);}
  const trialSummaries=unique(array(modules['hendrik-imat-trial-v1']?.sessions)).filter(s=>inRange(s.timedSubmittedAt)).map(s=>({id:s.id,at:s.timedSubmittedAt,paper:s.paper,paperTitle:typeof s.paperTitle==='string'?s.paperTitle.slice(0,120):null,paperOrigin:typeof s.paperOrigin==='string'?s.paperOrigin.slice(0,40):null,participant:['learner','guest'].includes(s.participant)?s.participant:null,participantName:trialParticipantName(s),repeated:!!s.repeated,timed:s.timedResult,untimed:s.secondResult||null}));
  report.trials=trialSummaries.filter(s=>s.participant!=='guest');
  report.guestTrials=trialSummaries.filter(s=>s.participant==='guest');
  report.activeDays=activity.size;report.lastAnswer=lastAnswer;
  report.days=[...activity].sort(([a],[b])=>a.localeCompare(b)).map(([date,answers])=>({date,answers}));
  report.timeline=timeline.sort((a,b)=>b.at-a.at).slice(0,12);
  return report;
}
