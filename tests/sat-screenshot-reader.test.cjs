const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const M=require('../src/sat-screenshot-reader.js'),source=fs.readFileSync('src/sat-screenshot-reader.js','utf8');
const png=Uint8Array.from([137,80,78,71,13,10,26,10,1,2]);
function file(type='image/png',size=png.length){return {type,size,slice(){return {async arrayBuffer(){return png.buffer;}};}};}
function harness({mode='result',width=1200,height=1800}={}){
 const workers=[],revoked=[],timers=new Map(),canvases=[];let seq=0;
 class FakeImage{constructor(){this.naturalWidth=width;this.naturalHeight=height;}set src(v){if(v)queueMicrotask(()=>this.onload?.());}}
 class FakeWorker{constructor(url){this.url=url;this.terminated=false;workers.push(this);}terminate(){this.terminated=true;}postMessage(value){this.sent=value;if(mode==='result')queueMicrotask(()=>this.onmessage({data:{type:'result',result:{text:'Algebra',lines:[{text:'Algebra',confidence:97,bbox:{x0:10,y0:20,x1:100,y1:30},words:[]}]}}}));if(mode==='error')queueMicrotask(()=>this.onmessage({data:{type:'error'}}));}}
 const root={location:{href:'https://example.test/study-pocket/sat-official.html'},document:{currentScript:{src:'https://example.test/study-pocket/sat-screenshot-reader.js'},createElement(tag){assert.equal(tag,'canvas');const canvas={width:0,height:0,getContext(){return {fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray(4)};}};},toBlob(callback){callback(new Blob([png]));}};canvases.push(canvas);return canvas;}},URL:{createObjectURL(){return 'blob:test';},revokeObjectURL(url){revoked.push(url);}},Image:FakeImage,Worker:FakeWorker,setTimeout(fn){timers.set(++seq,fn);return seq;},clearTimeout(id){timers.delete(id);},localStorage:{setItem(){throw Error('unexpected persistence');}},fetch(){throw Error('unexpected image upload');}};
 const context={window:root,URL,Error,Uint8Array,Uint8ClampedArray,Number,Math,Promise};vm.createContext(context);vm.runInContext(source,context);
 return {api:root.SatScreenshotReader,workers,revoked,timers,canvases,root};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('Screenshot reader accepts raster signatures but rejects unsupported, empty and oversized input',()=>{
 assert.equal(M.imageType(png.buffer),'image/png');assert.equal(M.imageType(Uint8Array.from([255,216,255]).buffer),'image/jpeg');
 assert.equal(M.imageType(Uint8Array.from(Buffer.from('RIFF1234WEBP')).buffer),'image/webp');assert.equal(M.imageType(Uint8Array.from([1,2,3]).buffer),null);
 assert.throws(()=>M.validateMeta(file('application/pdf')),/PNG/);assert.throws(()=>M.validateMeta(file('image/png',0)));assert.throws(()=>M.validateMeta(file('image/jpeg',M.MAX_BYTES+1)));M.validateMeta(file(''));
});
test('Screenshot dimensions cap decoded/canvas work and preserve aspect ratio',()=>{
 assert.deepEqual(M.dimensions(1200,1800),{width:1200,height:1800});const fitted=M.dimensions(2400,6000);assert.ok(fitted.width<=1600&&fitted.width*fitted.height<=M.MAX_PIXELS);assert.ok(Math.abs(fitted.width/fitted.height-0.4)<0.001);
 for(const pair of [[50,800],[4000,5000],[500,30000],[NaN,500]])assert.throws(()=>M.dimensions(...pair));
});
test('Reader returns actual OCR text/positions and releases image, canvas, worker and timeout',async()=>{
 const h=harness(),updates=[];const result=await h.api.read(file(),{onProgress:v=>updates.push(v)});assert.equal(result.text,'Algebra');assert.equal(result.lines[0].confidence,97);assert.equal(result.width,1200);assert.equal(result.height,1800);assert.equal(result.pixels,undefined);assert.equal(h.workers[0].url,'https://example.test/study-pocket/sat-screenshot-worker.js');assert.equal(h.workers[0].terminated,true);assert.deepEqual(h.revoked,['blob:test']);assert.equal(h.canvases[0].width,1);assert.equal(h.timers.size,0);assert.equal(updates.at(-1).stage,'complete');
});
test('Cancellation terminates the owned worker even while OCR initialization is pending and permits retry',async()=>{
 const h=harness({mode:'hang'}),controller=new AbortController(),p=h.api.read(file(),{signal:controller.signal});await flush();assert.equal(h.workers.length,1);controller.abort();await assert.rejects(p,{name:'AbortError'});assert.ok(h.workers[0].terminated);assert.equal(h.revoked.length,1);assert.equal(h.timers.size,0);
 const done=new AbortController();done.abort();await assert.rejects(h.api.read(file(),{signal:done.signal}),{name:'AbortError'});
});
test('Timeout terminates OCR, reports no fabricated result and clears resources',async()=>{
 const h=harness({mode:'hang'}),p=h.api.read(file());await flush();[...h.timers.values()][0]();await assert.rejects(p,e=>e.code==='timeout');assert.ok(h.workers[0].terminated);assert.equal(h.timers.size,0);assert.deepEqual(h.revoked,['blob:test']);
});
test('Immediate upload replacement waits for cancelled worker cleanup instead of failing busy',async()=>{
 const h=harness({mode:'hang'}),old=new AbortController(),next=new AbortController();const first=h.api.read(file(),{signal:old.signal});first.catch(()=>{});await flush();old.abort();const second=h.api.read(file(),{signal:next.signal});second.catch(()=>{});await flush();assert.equal(h.workers.length,2);assert.equal(h.workers[0].terminated,true);assert.equal(h.workers[1].terminated,false);next.abort();await assert.rejects(first,{name:'AbortError'});await assert.rejects(second,{name:'AbortError'});assert.equal(h.workers[1].terminated,true);assert.equal(h.timers.size,0);
});
test('Recognition failures and callback errors preserve cleanup; concurrent work is bounded',async()=>{
 const bad=harness({mode:'error'});await assert.rejects(bad.api.read(file()),e=>e.code==='recognition');assert.ok(bad.workers[0].terminated);
 const good=harness();assert.equal((await good.api.read(file(),{onProgress(){throw Error('UI failure');}})).text,'Algebra');
 const busy=harness({mode:'hang'}),controller=new AbortController(),first=busy.api.read(file(),{signal:controller.signal});await flush();await assert.rejects(busy.api.read(file()),e=>e.code==='busy');controller.abort();await assert.rejects(first,{name:'AbortError'});
});
test('Disposable OCR coordinator uses fixed same-origin models with no persistence and returns word boxes',async()=>{
 let options,params,recognizeArgs,terminated=0,closed=0;const posted=[],imports=[];
 const self={location:{href:'https://example.test/study-pocket/sat-screenshot-worker.js'},postMessage:v=>posted.push(v),close:()=>closed++};
 const w={setParameters:async p=>params=p,recognize:async(...args)=>{recognizeArgs=args;return {data:{text:'Algebra',blocks:[{paragraphs:[{lines:[{text:'Algebra',confidence:91,bbox:{x0:1,y0:2,x1:30,y1:10},words:[{text:'Algebra',confidence:91,bbox:{x0:1,y0:2,x1:30,y1:10}}]}]}]}]}};},terminate:async()=>terminated++};
 const c={self,URL,Uint8Array,Number,String,importScripts:p=>imports.push(p),Tesseract:{createWorker:async(l,o,op)=>{assert.equal(l,'eng');assert.equal(o,1);options=op;return w;}}};vm.createContext(c);vm.runInContext(fs.readFileSync('src/sat-screenshot-worker.js','utf8'),c);await self.onmessage({data:{type:'read',image:png}});
 assert.equal(options.cacheMethod,'none');assert.equal(options.workerBlobURL,false);assert.equal(options.legacyCore,false);assert.equal(options.langPath,'https://example.test/study-pocket/sat-ocr-vendor');assert.equal(options.corePath,'https://example.test/study-pocket/sat-ocr-vendor/');assert.equal(imports[0],'https://example.test/study-pocket/sat-ocr-vendor/tesseract.min.js');assert.equal(params.tessedit_pageseg_mode,'6');assert.equal(recognizeArgs[2].blocks,true);assert.equal(posted.at(-1).result.lines[0].words[0].text,'Algebra');assert.equal(terminated,1);assert.equal(closed,1);
});
test('Vendored OCR files match recorded provenance and stay outside mandatory core downloads',()=>{
 const dir='src/sat-ocr-vendor/',provenance=JSON.parse(fs.readFileSync(dir+'provenance.json','utf8'));assert.equal(provenance.tesseractJs,'7.0.0');assert.equal(provenance.tesseractCore,'7.0.0');for(const item of provenance.files){const bytes=fs.readFileSync(dir+item.path);assert.equal(bytes.length,item.bytes,item.path);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),item.sha256,item.path);}
 const build=fs.readFileSync('scripts/build.cjs','utf8');assert.match(build,/p\.startsWith\('sat-ocr-vendor\/'\)\?'ocr'/);assert.match(fs.readFileSync('src/backup-sw.js','utf8'),/PACK\.filter\(a=>a\.group==='core'\)/);
});
