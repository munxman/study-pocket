(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.ResultReaderModel=api;
})(typeof window==='undefined'?null:window,()=>{
  'use strict';
  // This is a draft for review. Never copy a line of OCR into the draft, guess
  // a section from a total, or convert marks into numbers of correct answers.
  const parts={
    sat:{rw:'reading (?:and|&) writing|r&w',math:'math(?:ematics)?'},
    science:{chemistry:'chemistry|keemia',physics:'physics|fuusika'},
    imat:{reading:'reading(?: (?:and|&) general knowledge)?|reading skills and knowledge acquired in studies|lugemine(?: ja uldteadmised)?',
      logic:'logic(?:al reasoning(?: and problem solving)?)?|loogika',biology:'biology|bioloogia',chemistry:'chemistry|keemia',
      quant:'(?:physics (?:and|&) math(?:ematics)?|math(?:ematics)? (?:and|&) physics)|fuusika ja matemaatika'},
    academic:{sample:'academic test(?: sample)?|sample questions|akadeemili(?:ne test|se testi naidis)|naidisulesanded'}
  };
  const labels=Object.fromEntries(Object.entries(parts).map(([exam,fields])=>[exam,
    Object.entries(fields).map(([id,name])=>[id,new RegExp('^(?:'+(exam==='sat'?'(?:your )?(?:sat )?':'')+'(?:'+name+'))(?=$|[ :|])(?:[ :|]+(.*))?$')])
  ]));
  // The bundled English OCR can misread Estonian letters. Correct only
  // observed whole labels, never a digit or punctuation inside a score.
  const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[−–—]/g,'-').toLowerCase().trim().replace(/\s+/g,' ')
    .replace(/\bdige(t|sti|id|d)\b/g,'oige$1')
    .replace(/\bfiilisika\b/g,'fuusika').replace(/\bj6ud\b/g,'joud');
  const trusted=x=>Number.isFinite(x?.confidence)&&x.confidence>=65&&x.confidence<=100;
  const validBox=(box,page)=>box&&['x0','x1','y0','y1'].every(k=>Number.isFinite(box[k]))&&
    box.x0>=0&&box.y0>=0&&box.x1>box.x0&&box.y1>box.y0&&box.x1<=page.width+1&&box.y1<=page.height+1;
  function rowsOf(page,exam){
    if(!Array.isArray(page?.lines)||page.lines.length>1500)return [];
    const rows=[];
    for(const l of page.lines){
      if(rows.length>3000)return [];
      if(!trusted(l)||typeof l.text!=='string'||l.text.length>2000)continue;
      const words=Array.isArray(l.words)?l.words:[];
      if(words.length>200||words.some(w=>typeof w?.text!=='string'||w.text.length>2000||(/\d/.test(w.text)&&!trusted(w))))continue;
      const text=clean(l.text),box=validBox(l.bbox,page)?l.bbox:null;
      // Tesseract often merges both SAT columns into a single OCR line. Split
      // *only* on a physical gap and never split an apparent score range.
      if(exam!=='sat'||!box||words.length<2||!words.every(w=>validBox(w.bbox,page))
        ||/\d\s*(?:-|to)\s*\d/.test(text.replace(/200\s*-\s*800/g,''))){
        rows.push({text,box});continue;
      }
      const groups=[];
      for(const w of words.slice().sort((a,b)=>a.bbox.x0-b.bbox.x0)){
        const last=groups[groups.length-1];
        if(!last||w.bbox.x0-last.box.x1>Math.max(30,(box.y1-box.y0)*2.5))groups.push({text:w.text,box:{...box,x0:w.bbox.x0,x1:w.bbox.x1}});
        else{last.text+=' '+w.text;last.box.x1=w.bbox.x1;}
      }
      for(const g of groups)rows.push({text:clean(g.text),box:g.box});
    }
    return rows;
  }
  function section(exam,text){
    for(const [id,re] of labels[exam]){
      const match=text.match(re);
      if(match)return {id,tail:match[1]||''};
    }
    return null;
  }

  const satPrefix=/^(?:section(?: score)?|score)(?:[ :|]+|$)/;
  function satScore(s){
    // Accept a printed scale beside the score. Performance bands, total
    // scores, percentiles and scales by themselves are never section scores.
    const m=s.replace(satPrefix,'').match(/^(\d{3})(?:\s*\/\s*800| out of 800| \(?200\s*-\s*800\)?)?$/);
    if(m&&+m[1]>=200&&+m[1]<=800&&+m[1]%10===0)return {score:+m[1]};
    return null;
  }
  function readSat(rows,add){
    const labels=[],numbers=[];
    for(const row of rows){
      // Some crops place both explicitly labelled scores on one line
      // without a large gap. Never use two unlabelled values by order.
      const inline=row.text.split(/ +(?=(?:reading (?:and|&) writing|math)[: ]+\d)/);
      if(inline.length===2){
        const [left,right]=inline.map(value=>section('sat',value));
        if(left&&right&&left.id!==right.id&&satScore(left.tail)&&satScore(right.tail)){
          add(left.id,satScore(left.tail));add(right.id,satScore(right.tail));continue;
        }
      }
      const entry=section('sat',row.text);
      if(entry){
        const score=satScore(entry.tail);
        if(score)add(entry.id,score);
        else if(row.box&&!entry.tail.replace(satPrefix,''))labels.push({...row,id:entry.id});
      }else if(row.box){
        const score=satScore(row.text);
        if(score)numbers.push({...row,score});
      }
    }
    // A standalone number belongs to a label only when the pairing is
    // unambiguous in BOTH directions. Never pair by OCR reading order.
    if(labels.length>24||numbers.length>64)return;
    const uses=new Map(),edges=[];
    for(const label of labels){
      const a=label.box,h=a.y1-a.y0;
      const candidates=numbers.filter(({box:b})=>{
        const beside=b.x0>=a.x1&&b.x0-a.x1<=16*h&&b.y0<a.y1&&b.y1>a.y0;
        const below=b.y0>=a.y1-1&&b.y0-a.y1<=5*h&&
          (Math.abs(b.x0-a.x0)<=2*h||Math.abs((b.x0+b.x1-a.x0-a.x1)/2)<=2*h);
        return (beside||below)&&!rows.some(({box:c})=>c&&c!==a&&c!==b&&(
          (beside&&c.x0>=a.x1&&c.x1<=b.x0&&c.y0<a.y1&&c.y1>a.y0)||
          (below&&c.y0>=a.y1&&c.y1<=b.y0&&c.x0<Math.max(a.x1,b.x1)&&c.x1>Math.min(a.x0,b.x0))));
      });
      for(const n of candidates)uses.set(n,(uses.get(n)||0)+1);
      if(candidates.length===1)edges.push([label.id,candidates[0]]);
    }
    for(const [id,n] of edges)if(uses.get(n)===1)add(id,n.score);
  }

  const right='(?:correct(?: (?:answers?|responses?))?|(?:answers?|questions?) correct|oige(?:id|t|sti|d)?(?: (?:vastust|vastuseid|vastused|vastatud|lahendatud))?)';
  const count='(\\d{1,3})',of='(?:\\s*/\\s*| (?:out of|of) )';
  const fraction=new RegExp('^'+count+of+count+'(?: questions?)?(?: '+right+')?$');
  const prefixed=new RegExp('^'+right+'[ :]+');
  const labelled=new RegExp(' '+right+'$');
  const separated=new RegExp('^'+count+' '+right+'(?: out of | of | )'+count+'(?: questions?|-st)?$');
  const fields=new RegExp('^'+right+'[ :]+(\\d{1,3})[, |]+(?:total questions|questions|ulesandeid kokku|ulesandeid|kusimusi kokku)[ :]+(\\d{1,3})$');
  function counts(text){
    const blanks=text.match(/[, |]+(?:(?:blanks?|unanswered|tuhje|tuhjad|vastamata)[ :]+(\d{1,3})|(\d{1,3}) (?:blanks?|unanswered|tuhi|tuhja|vastamata))$/);
    if(blanks)text=text.slice(0,blanks.index);
    const m=separated.exec(text)||fields.exec(text)||((prefixed.test(text)||labelled.test(text))&&fraction.exec(text.replace(prefixed,'')));
    if(!m)return null;
    const right=+m[1],total=+m[2],blank=blanks?+(blanks[1]??blanks[2]):null;
    return total>0&&right+(blank??0)<=total?{right,total,blank}:null;
  }
  // An error beside one of these topics can suggest a matching question.
  // It cannot establish why the answer was wrong, or establish a weakness.
  const topics=[
    ['moles','chemistry',/^(?:moles?|mole ratios?|stoichiometry|amount of substance|ainehulk|moolsuhe|stohhiomeetria)$/],
    ['redox','chemistry',/^(?:redox(?: reactions?)?|oxidation (?:numbers?|states?)|redoks(?:reaktsioon(?:id)?)?|oksudatsioonias(?:te|tmed))$/],
    ['organic','chemistry',/^(?:organic chemistry|functional groups?|orgaaniline keemia|funktsionaalruhm(?:ad)?)$/],
    ['motion','physics',/^(?:motion(?: graphs?)?|kinematics|liikumine|liikumisgraafik(?:ud)?|liikumise graafik(?:ud)?|kinemaatika)$/],
    ['forces','physics',/^(?:(?:net )?forces?(?: and acceleration)?|joud(?: ja kiirendus)?|resultantjoud)$/]
  ];
  const gaps={units:/^(?:units?|calculation|uhik(?:ud)?|arvutus)$/,data:/^(?:graphs?|diagram|table|graafik|joonis|tabel)$/,
    wording:/^(?:wording|question wording|sonastus)$/,concept:/^(?:concept|moiste|seos)$/,time:/^(?:time|time limit|aeg)$/};
  function missed(s){
    if(s.length>160)return null;
    const mark='(?:incorrect|wrong|missed|errors?|mistakes?|vale|valesti|viga|vead|eksimus)';
    const tag=s.match(new RegExp('^'+mark+'[ :]+(.+)$'))||s.match(new RegExp('^(.+?)[ :]+(?:'+mark+'|[1-9]\\d{0,2} (?:incorrect|wrong|errors?|mistakes?|viga|valesti))$'));
    let name=tag?.[1];
    if(!name){
      const split=s.match(/^(.+?)[ :]+((?:\d|correct|oige).*)$/);
      const n=split&&counts(split[2]);
      if(!n||n.right+(n.blank??0)>=n.total)return null;
      name=split[1];
    }
    const topic=topics.find(([, ,re])=>re.test(name));
    const gap=Object.keys(gaps).find(id=>gaps[id].test(name))||(/graph|graafik/.test(name)?'data':'none');
    if(topic||gap!=='none'&&gaps[gap].test(name))return {topic:topic?.[0]||null,subject:topic?.[1],gap};
    return null;
  }
  function analyse(input={}){
    const {pages,exam,subject}=input||{};
    const results={},warnings=[],conflicts=new Set(),hints=new Map();
    function add(id,result){
      if(!result||conflicts.has(id))return;
      if(results[id]&&JSON.stringify(results[id])!==JSON.stringify(result)){
        conflicts.add(id);delete results[id];return;
      }
      results[id]=result;
    }
    const valid=typeof exam==='string'&&Object.hasOwn(parts,exam);
    const chosen=valid&&typeof subject==='string'&&Object.hasOwn(parts[exam],subject)?subject:'';
    if(valid&&Array.isArray(pages)&&pages.length<=12)for(const page of pages){
      const rows=rowsOf(page,exam);
      if(exam==='sat'){readSat(rows,add);continue;}
      const keys=new Set(rows.map(r=>section(exam,r.text)?.id).filter(Boolean));
      // A part pre-selected in the form can identify a cropped result only
      // when the image does not name another part or another exam.
      const otherExam=rows.some(r=>Object.keys(parts).some(k=>k!==exam&&section(k,r.text)&&!section(exam,r.text)));
      const fallback=keys.size===1?[...keys][0]:!keys.size&&!otherExam?(chosen||(exam==='academic'?'sample':'')):'';
      for(const [i,row] of rows.entries()){
        const info=section(exam,row.text),id=info?.id||fallback,s=info?.tail??row.text;
        // A subtopic row below the section heading is not a section total.
        const heading=i>0&&section(exam,rows[i-1].text);
        if(id&&(!chosen||chosen===id)&&(info||i===0||heading&&heading.id===id&&!heading.tail))add(id,counts(s));
        const hint=missed(s);
        if(!hint)continue;
        if(hint.subject){
          const key=exam==='imat'&&hint.subject==='physics'?'quant':hint.subject;
          if(!Object.hasOwn(parts[exam],key)||chosen&&chosen!==key||id&&id!==key)continue;
          hint.id=key;
        }else hint.id=id;
        if(!chosen||!hint.id||hint.id===chosen)hints.set(JSON.stringify(hint),hint);
      }
    }
    const ids=Object.keys(results);
    const suggestions=[...hints.values()].filter(h=>!conflicts.has(h.id)&&
      (!h.id||!ids.length||ids.includes(h.id)&&results[h.id].right+(results[h.id].blank??0)<results[h.id].total));
    // With multiple explicit misses in one section, offer the first as a
    // starting point. Their order on the report is not an ability ranking.
    const shared=suggestions.length>1&&suggestions.every(h=>h.topic&&h.subject===suggestions[0].subject);
    const hint=suggestions.length===1||shared?suggestions[0]:null;
    const topic=hint?.topic||null,gap=hint?.gap||'none';
    const focus=hint&&ids.includes(hint.id)?hint.id:ids.length===1?ids[0]:'';
    if(conflicts.size)warnings.push('Sama osa kohta leidsin erinevad tulemused. Kontrolli neid ja sisesta õige tulemus ise.');
    if(!ids.length&&!conflicts.size)warnings.push(exam==='sat'?'Ma ei leidnud selgeid SAT-i osade tulemusi. Võid punktid ise lisada.':
      'Ma ei leidnud õigete vastuste arvu koos ülesannete arvuga. Võid need ise lisada. Punkte ei saa lugeda õigeteks vastusteks.');
    if(shared)warnings.push('Pildil on mitu harjutusteemat. Pakun alustuseks neist esimest.');
    else if(suggestions.length>1)warnings.push('Pildil on mitu võimalikku harjutusteemat. Vali ise, millest alustad.');
    return {results,gap,focus,topic,warnings};
  }
  return {analyse};
});
