(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.SatScreenshotReader=api;
})(typeof window!=='undefined'?window:null,root=>{
 'use strict';
 const MAX_BYTES=15*1024*1024,MAX_SOURCE_PIXELS=16000000,MAX_PIXELS=4000000,TIMEOUT_MS=45000;
 const workerURL=root?new URL('./sat-screenshot-worker.js',root.document.currentScript?.src||root.location.href).href:null;
 let current=null;
 function failure(code,message){const e=Error(message);e.code=code;if(code==='cancelled')e.name='AbortError';return e;}
 const cancelled=()=>failure('cancelled','Pildi lugemine on peatatud. Võid õppimist jätkata.');
 function validateMeta(file){
  if(!file||!Number.isSafeInteger(file.size)||file.size<=0||typeof file.slice!=='function')throw failure('format','Vali tulemuste kuvatõmmis PNG-, JPG- või WebP-failina.');
  if(file.size>MAX_BYTES)throw failure('size','See pilt on liiga suur. Vali kuvatõmmis, millel on tulemuste teemade ülevaade.');
  if(file.type&&!['image/png','image/jpeg','image/webp'].includes(file.type.toLowerCase()))throw failure('format','Vali tulemuste kuvatõmmis PNG-, JPG- või WebP-failina. PDF-i asemel tee tulemuste ülevaatest kuvatõmmis.');
 }
 function imageType(bytes){
  const b=new Uint8Array(bytes);
  if(b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return 'image/png';
  if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
  if(b.length>=12&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP')return 'image/webp';
  return null;
 }
 function dimensions(width,height){
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<100||height<100||width>20000||height>20000||width*height>MAX_SOURCE_PIXELS)throw failure('dimensions','Vali selge kuvatõmmis tulemuste teemade ülevaatest. See pilt on lugemiseks liiga väike või liiga suur.');
  const scale=Math.min(1,1600/width,10000/height,Math.sqrt(MAX_PIXELS/(width*height)));
  return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale))};
 }
 function progress(callback,stage,value){if(typeof callback==='function')try{callback({stage,progress:Math.max(0,Math.min(1,Number(value)||0))});}catch{/* UI callbacks cannot break reading or cleanup. */}}
 async function read(file,{onProgress,signal}={}){
  validateMeta(file);
  if(signal?.aborted)throw cancelled();
  // A replacement upload may arrive in the same turn as abort(). Wait until the
  // aborted owner has released its worker and canvas before starting another.
  while(current){if(!current.signal?.aborted)throw failure('busy','Ühe pildi lugemine on juba pooleli. Võid selle peatada ja valida uue pildi.');await current.done;if(signal?.aborted)throw cancelled();}
  if(!root||!root.Worker||!root.document||!root.URL?.createObjectURL)throw failure('unsupported','See brauser ei toeta pildi lugemist. Ametlikud tulemused ja lühiharjutused töötavad edasi.');
  let release;const owner={signal,done:new Promise(resolve=>{release=resolve;})};current=owner;
  let objectURL,worker,canvas,image,timeout,abort;
  let stopped=false,rejectStop;
  const stopPromise=new Promise((resolve,reject)=>{rejectStop=reject;});
  // Attach a handler before image decoding begins, including synchronously aborted signals.
  stopPromise.catch(()=>{});
  function stop(error){if(stopped)return;stopped=true;worker?.terminate();if(image)image.src='';rejectStop(error);}
  abort=()=>stop(cancelled());
  signal?.addEventListener('abort',abort,{once:true});
  timeout=root.setTimeout(()=>stop(failure('timeout','Pildi lugemine võttis liiga kaua. Proovi selgemat kuvatõmmist või jätka kohe harjutusega.')),TIMEOUT_MS);
  const active=()=>{if(stopped||signal?.aborted)throw cancelled();};
  try{
   progress(onProgress,'preparing',0);
   const signature=await Promise.race([file.slice(0,16).arrayBuffer(),stopPromise]);active();
   if(!imageType(signature))throw failure('format','Seda faili ei saanud pildina lugeda. Vali PNG-, JPG- või WebP-kuvatõmmis.');
   objectURL=root.URL.createObjectURL(file);
   image=new root.Image();
   const loaded=new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(failure('decode','Pilt ei avanenud. Proovi uuesti salvestatud kuvatõmmist.'));image.src=objectURL;});
   await Promise.race([loaded,stopPromise]);active();
   const size=dimensions(image.naturalWidth,image.naturalHeight);
   canvas=root.document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;
   const context=canvas.getContext('2d');
   if(!context)throw failure('memory','Pildi lugemiseks ei jätkunud brauseris ruumi. Võid kohe jätkata harjutusega.');
   context.fillStyle='#fff';context.fillRect(0,0,size.width,size.height);context.drawImage(image,0,0,size.width,size.height);
   // Drop the full-resolution decoder promptly. The parser needs positioned
   // text, so never retain a second full RGBA copy alongside several results.
   image.onload=null;image.onerror=null;image.src='';root.URL.revokeObjectURL(objectURL);objectURL=null;
   const blob=await Promise.race([new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(failure('decode','Pildi ettevalmistamine ei õnnestunud.')),'image/png')),stopPromise]);active();
   const buffer=await Promise.race([blob.arrayBuffer(),stopPromise]);active();canvas.width=1;canvas.height=1;
   progress(onProgress,'loading',0);
   worker=new root.Worker(workerURL);
   const recognised=new Promise((resolve,reject)=>{
    worker.onmessage=e=>{const m=e.data||{};if(m.type==='progress')progress(onProgress,m.stage==='recognising'?'recognising':'loading',m.progress);else if(m.type==='result')resolve(m.result);else if(m.type==='error')reject(failure('recognition','Pildi lugemine ei õnnestunud. Esimene kord vajab internetti; proovi selgemat kuvatõmmist või jätka lühiharjutusega.'));};
    worker.onerror=e=>{e.preventDefault?.();reject(failure('recognition','Pildi lugemine ei õnnestunud. Esimene kord vajab internetti; lühiharjutustega saad jätkata.'));};
    worker.postMessage({type:'read',image:new Uint8Array(buffer)},[buffer]);
   });
   const result=await Promise.race([recognised,stopPromise]);active();
   progress(onProgress,'complete',1);
   return {text:typeof result.text==='string'?result.text.slice(0,50000):'',lines:Array.isArray(result.lines)?result.lines.slice(0,1500):[],width:size.width,height:size.height};
  }finally{
   root.clearTimeout(timeout);signal?.removeEventListener('abort',abort);worker?.terminate();
   if(objectURL)root.URL.revokeObjectURL(objectURL);
   if(image){image.onload=null;image.onerror=null;image.src='';}
   if(canvas){canvas.width=1;canvas.height=1;}
   if(current===owner)current=null;release();
  }
 }
 return {read,validateMeta,imageType,dimensions,MAX_BYTES,MAX_SOURCE_PIXELS,MAX_PIXELS,TIMEOUT_MS};
});
