'use strict';
(()=>{
 const link=document.getElementById('science-home');
 if(!link)return;
 function refresh(){
  try{
   const next=ScienceModel.suggest(ScienceModel.open(localStorage).state);
   link.textContent=next.text;link.href=next.href;
  }catch{
   link.textContent='Keemia ja füüsika · lahendan ise';link.href='./science.html';
  }
 }
 refresh();
 window.addEventListener('pageshow',refresh);
 window.addEventListener('paired-work-received',refresh);
 window.addEventListener('storage',e=>{
   if(!e.key||e.key===ScienceModel.connection||e.key.startsWith('study-science:'))refresh();
 });
})();
