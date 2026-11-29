'use strict';
// This disposable coordinator owns the OCR worker. Its owner can terminate the
// complete worker tree during loading, recognition, cancellation or timeout.
// Images and OCR text remain in memory; only fixed public model files are fetched.
const vendor=new URL('./sat-ocr-vendor/',self.location.href).href;
let started=false;
function box(value){return value&&['x0','y0','x1','y1'].every(k=>Number.isFinite(value[k]))?{x0:value.x0,y0:value.y0,x1:value.x1,y1:value.y1}:null;}
function item(value){return {text:String(value?.text||'').slice(0,2000),confidence:Number(value?.confidence)||0,bbox:box(value?.bbox)};}
self.onmessage=async e=>{
 if(started||e.data?.type!=='read'||!(e.data.image instanceof Uint8Array))return;
 started=true;let worker;
 try{
  importScripts(vendor+'tesseract.min.js');
  worker=await Tesseract.createWorker('eng',1,{workerPath:vendor+'worker.min.js',corePath:vendor,langPath:vendor.slice(0,-1),workerBlobURL:false,cacheMethod:'none',gzip:true,legacyCore:false,legacyLang:false,logger:m=>self.postMessage({type:'progress',stage:m.status==='recognizing text'?'recognising':'loading',progress:Number(m.progress)||0}),errorHandler:()=>self.postMessage({type:'error'})});
  await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1',user_defined_dpi:'150'});
  const {data}=await worker.recognize(e.data.image,{}, {text:true,blocks:true});
  const lines=[];
  for(const block of data.blocks||[])for(const paragraph of block.paragraphs||[])for(const line of paragraph.lines||[]){
   if(lines.length>=1500)break;
   lines.push({...item(line),words:(line.words||[]).slice(0,200).map(item)});
  }
  self.postMessage({type:'result',result:{text:String(data.text||'').slice(0,50000),lines}});
 }catch{self.postMessage({type:'error'});}finally{await worker?.terminate();self.close();}
};
