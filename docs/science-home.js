'use strict';
(()=>{
 const link=document.getElementById('science-home');
 if(!link)return;
 function refresh(){
  try{
   const next=ScienceModel.suggest(ScienceModel.open(localStorage).state);
   const now=Date.now();
   const tip=['chemistry','physics'].map(s=>window.ResultFocus?.read(window,s,{},now)).filter(Boolean).sort((a,b)=>b.at-a.at)[0];
   link.textContent=tip?'Proovi põhjal · '+tip.label:next.text;link.href=tip?.href||next.href;
  }catch{
   link.textContent='Keemia ja füüsika · lahendan ise';link.href='./science.html';
  }
 }
 refresh();
 window.addEventListener('pageshow',refresh);
 window.addEventListener('paired-work-received',refresh);
 window.addEventListener('storage',e=>{
   if(!e.key||e.key===ScienceModel.connection||e.key.startsWith('study-science:')||e.key.startsWith('opitasku-result-focus:'))refresh();
 });
})();
