(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PracticeLog=api;
})(globalThis,()=>{
  'use strict';
  const exams={
    sat:{name:'SAT · Bluebook',parts:{math:'Math',rw:'Reading and Writing'}},
    imat:{name:'IMAT · proov',parts:{reading:'Lugemine ja üldteadmised',logic:'Loogika',biology:'Bioloogia',chemistry:'Keemia',quant:'Füüsika ja matemaatika'}},
    science:{name:'TÜ · füüsika ja keemia',parts:{chemistry:'Keemia',physics:'Füüsika'}},
    academic:{name:'TÜ · akadeemilise testi näidis',parts:{sample:'Näidisülesanded'}}
  };
  const extent={part:'Üks osa või valik',full:'Terve proov'};
  const familiarity={unknown:'Ei tea',fresh:'Esimest korda',seen:'Varem nähtud või segamini'};
  const gaps={none:'Veel ei tea',concept:'Teadmised või seos',wording:'Küsimuse sõnastus',data:'Joonis, tabel või graafik',units:'Arvutus või ühik',time:'Aeg sai otsa',ok:'Sain hakkama'};
  const help={
    none:'Proovi üht ülesannet enne lahenduse vaatamist uuesti. Mis oli esimene kõhklus?',
    concept:'Meenuta vajalikku seost, võrdle näitega ja proovi siis teistsugust ülesannet.',
    wording:'Sõnasta küsimus enne lahendamist oma sõnadega. Kelle või mille kohta vastust küsitakse?',
    data:'Leia kõigepealt teljed, ühikud ja võrreldavad rühmad. Milline arv sinu järeldust toetab?',
    units:'Kirjuta iga suuruse juurde ühik. Kontrolli lõpus, kas vastuse ühik sobib küsimusega.',
    time:'Tee üks pooleli jäänud ülesanne rahulikult uuesti. Seejärel proovi uut samalaadset ülesannet ajaga.',
    ok:'Proovi sama oskust mõne päeva pärast uues olukorras ilma vihjeta.'
  };
  function day(now=Date.now()){
    const parts=new Intl.DateTimeFormat('et-EE',{timeZone:'Europe/Tallinn',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
    return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
  }
  const check=(v,m='Kontrolli oma valikuid.')=>{if(!v)throw Error(m);};
  function number(v,min,max,step,label){
    check(['string','number'].includes(typeof v)&&/^\d{1,3}$/.test(String(v))&&+v>=min&&+v<=max&&+v%step===0,label);
    return +v;
  }
  // Accept only aggregate numbers and enumerated choices. Nothing here carries
  // completion credit, a topic diagnosis or a guessed score on another scale.
  function normalize(input,today=day()){
    const {exam,date,scope,seen,gap,focus,timed,results}=input;
    for(const [list,v] of [[exams,exam],[extent,scope],[familiarity,seen],[gaps,gap]])check(typeof v==='string'&&Object.hasOwn(list,v));
    const parts=exams[exam].parts;
    check(typeof timed==='boolean'&&typeof focus==='string'&&(!focus||Object.hasOwn(parts,focus)));
    check(typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=today&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date,'Vali proovi kuupäev tänase või varasema päeva järgi.');
    const values={};
    for(const [id,title] of Object.entries(parts)){
      const row=results?.[id];
      if(!row)continue;
      if(exam==='sat'){
        if(row.score==='')continue;
        values[id]={score:number(row.score,200,800,10,title+' · sisesta 200–800 punkti kümne kaupa.')};
      }else{
        if([row.right,row.total,row.blank].every(v=>v===''))continue;
        const right=number(row.right,0,999,1,title+' · märgi õigete vastuste arv.');
        const total=number(row.total,1,999,1,title+' · mitu ülesannet kokku?');
        const blank=row.blank===''||row.blank===null?null:number(row.blank,0,999,1,title+' · kontrolli tühjade vastuste arvu.');
        check(right+(blank??0)<=total,title+' · õigete ja tühjade vastuste summa on liiga suur.');
        values[id]={right,total,blank};
      }
    }
    const ids=Object.keys(values);
    check(ids.length,'Lisa vähemalt ühe osa tulemus.');
    check(scope!=='full'||ids.length===Object.keys(parts).length,'Lisa ülejäänud osad või vali „Üks osa või valik”.');
    check(!focus||ids.includes(focus),'Vali harjutamiseks osa, mille tulemuse lisasid.');
    return {exam,date,scope,seen,timed,gap,focus,results:values};
  }
  function summary(entry){
    const {exam,results,scope}=entry;
    const scores=Object.entries(results).map(([id,row])=>exams[exam].parts[id]+' '+(exam==='sat'?row.score:
      row.right+'/'+row.total+' õigesti'+(row.blank===null?'':', '+(row.total-row.right-row.blank)+' vale, '+row.blank+' tühja')));
    if(exam==='sat'&&scope==='full')scores.push('Kokku '+(results.math.score+results.rw.score));
    return scores;
  }
  function next(entry){
    const ids=Object.keys(entry.results),id=entry.focus||(ids.length===1?ids[0]:'');
    const actions={
      math:['Harjutan SAT-i matemaatikat','./sat.html?section=maths'],
      rw:['Harjutan SAT-i inglise keelt','./sat.html?section=english'],
      chemistry:['Harjutan keemiat','./quant.html?subject=chemistry&from=plan'],
      physics:['Harjutan füüsikat','./quant.html?subject=physics&from=plan'],
      biology:['Harjutan bioloogiat','./imat.html?guided=8'],
      quant:['Harjutan matemaatikat','./quant.html?subject=maths&from=plan'],
      sample:['Harjutan andmete tõlgendamist inglise keeles','./sat.html?topic=sat-quantitative-evidence']
    };
    const [label,href]=actions[id]||(entry.exam==='sat'?['Vaata Bluebooki teemade ülevaadet','./sat-official.html']:['Valin järgmise harjutuse','./index.html']);
    return {label,href,tip:help[entry.gap]};
  }
  // The app supports both unpaired and paired browsing. Never merge scopes or
  // take an unknown pairing as permission to show old results.
  const connection='study-pocket:connection:v1';
  function prefix(storage){
    const raw=storage.getItem(connection),base='opitasku-practice-log:v1:';
    if(raw===null)return base+'local:';
    const pair=JSON.parse(raw);
    check(pair?.confirmed===true&&typeof pair.invitationHash==='string'&&/^[a-f0-9]{64}$/.test(pair.invitationHash));
    return base+pair.invitationHash+':';
  }
  // A separate key per entry avoids last-writer-wins loss across tabs.
  function open(storage){
    const start=prefix(storage);
    const guard=()=>check(start===prefix(storage),'Brauseri ühendus muutus. Ava päevik uuesti.');
    function save(input,id,at=Date.now()){
      guard();
      const entry=normalize(input,day(at)),key=start+id;
      check(/^[0-9a-f-]{36}$/.test(id)&&storage.getItem(key)===null);
      const value=JSON.stringify({...entry,at});
      storage.setItem(key,value);
      check(storage.getItem(key)===value);
      return entry;
    }
    function list(){
      guard();
      const items=[];
      let unreadable=0;
      for(let i=0;i<storage.length;i++){
        const key=storage.key(i);
        if(!key?.startsWith(start))continue;
        const raw=storage.getItem(key);
        try{
          const item=JSON.parse(raw);
          check(Number.isSafeInteger(item.at)&&item.at>0);
          items.push({...normalize(item,day(item.at)),at:item.at});
        }catch{unreadable++;}
      }
      return {items:items.sort((a,b)=>b.date.localeCompare(a.date)||b.at-a.at),unreadable};
    }
    return {save,list,guard};
  }
  return {exams,extent,familiarity,gaps,normalize,summary,next,day,open,connection};
});
