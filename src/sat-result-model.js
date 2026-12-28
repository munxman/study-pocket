(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SatResultModel = api;
})(typeof window !== 'undefined' ? window : globalThis, () => {
  'use strict';

  // These are broad College Board report domains, not diagnosed exact skills.
  // A route selects a useful initial check; app answers then supply skill evidence.
  const DOMAINS = Object.freeze([
    {id:'algebra', label:'Algebra', topicId:'sat-linear-equation'},
    {id:'advanced-math', label:'Advanced Math', topicId:'sat-advanced-math'},
    {id:'problem-solving-data', label:'Problem-Solving and Data Analysis', topicId:'sat-mean-median'},
    {id:'geometry-trigonometry', label:'Geometry and Trigonometry', topicId:'sat-area-volume'},
    {id:'information-ideas', label:'Information and Ideas', topicId:'sat-inferences'},
    {id:'craft-structure', label:'Craft and Structure', topicId:'sat-craft-structure'},
    {id:'expression-ideas', label:'Expression of Ideas', topicId:'sat-transitions'},
    {id:'standard-conventions', label:'Standard English Conventions', topicId:'sat-sentence-boundaries'}
  ].map(Object.freeze));
  const byId = new Map(DOMAINS.map(d => [d.id,d]));
  const norm = text => String(text || '').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
  const labels = DOMAINS.map(d => ({...d, normalized:norm(d.label)}));
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const keys = (x,wanted) => Object.keys(x).every(key => wanted.includes(key));
  const levels = ['easy','medium','hard'];
  const validBox = b => object(b) && ['x0','y0','x1','y1'].every(k => Number.isFinite(b[k])) && b.x0 >= 0 && b.y0 >= 0 && b.x1 > b.x0 && b.y1 > b.y0;
  const failure = (status,explanationCode) => ({status,domains:[],topicIds:[],explanationCode});

  function validateEvidence(input) {
    if (!Array.isArray(input) || input.length < 2 || input.length > 8) return null;
    const seen = new Set(), out = [];
    for (const d of input) {
      if (!object(d) || !byId.has(d.id) || seen.has(d.id)) return null;
      const base = {id:d.id,label:byId.get(d.id).label,measure:d.measure};
      if (d.label !== undefined && d.label !== base.label) return null;
      if (d.measure === 'difficulty' && keys(d,['id','label','measure','level']) && levels.includes(d.level)) out.push({...base,level:d.level});
      else if (d.measure === 'band' && keys(d,['id','label','measure','low','high']) && Number.isInteger(d.low) && Number.isInteger(d.high) && d.low >= 200 && d.high <= 800 && d.low < d.high && !(d.low === 200 && d.high === 800)) out.push({...base,low:d.low,high:d.high});
      else return null;
      seen.add(d.id);
    }
    // Difficulty labels and score bands must not be numerically equated.
    return new Set(out.map(d => d.measure)).size === 1 ? out : null;
  }

  function recommend(input) {
    const domains = validateEvidence(input);
    if (!domains) return {status:'insufficient',topicIds:[],domainIds:[],explanationCode:'insufficient_domain_evidence'};
    const rank = d => d.measure === 'difficulty' ? levels.indexOf(d.level) : d.low;
    const ordered = [...domains].sort((a,b) => rank(a)-rank(b) || DOMAINS.findIndex(d => d.id === a.id)-DOMAINS.findIndex(d => d.id === b.id));
    const equal = domains.every(d => rank(d) === rank(domains[0]));
    return {status:'ready',topicIds:ordered.slice(0,2).map(d => byId.get(d.id).topicId),domainIds:ordered.slice(0,2).map(d => d.id),explanationCode:equal?'comparable_domains_start_with_checks':'lower_reported_domains_start_with_checks'};
  }

  function splitLine(line) {
    if (!object(line) || typeof line.text !== 'string' || !validBox(line.bbox)) return [];
    if (!Array.isArray(line.words) || line.words.length < 2) return [line];
    const words = line.words.filter(w => object(w) && typeof w.text === 'string' && validBox(w.bbox)).sort((a,b) => a.bbox.x0-b.bbox.x0);
    if (words.length !== line.words.length) return [line];
    const threshold = Math.max(30,(line.bbox.y1-line.bbox.y0)*2.8), groups = [[]];
    for (const word of words) {
      const group=groups[groups.length-1],prev=group[group.length-1];
      if (prev && word.bbox.x0-prev.bbox.x1 > threshold) groups.push([word]); else group.push(word);
    }
    return groups.filter(g => g.length).map(g => ({text:g.map(w => w.text).join(' '),confidence:Math.min(...g.map(w => Number.isFinite(w.confidence)?w.confidence:line.confidence ?? 0)),bbox:{x0:g[0].bbox.x0,y0:Math.min(...g.map(w => w.bbox.y0)),x1:g[g.length-1].bbox.x1,y1:Math.max(...g.map(w => w.bbox.y1))}}));
  }

  function measure(text) {
    const value = norm(text), difficulty = value.match(/^difficulty level (easy|medium|hard)$/);
    if (difficulty) return {measure:'difficulty',level:difficulty[1]};
    // Ignore total/section scores, question counts, percentages and scale endpoints.
    const band = String(text).trim().match(/^(?:performance(?:\s+score)?(?:\s+(?:range|band))?\s*:?\s*)?(\d{3})\s*[-–—]\s*(\d{3})$/i);
    if (!band) return null;
    const low=Number(band[1]),high=Number(band[2]);
    return low >= 200 && high <= 800 && low < high && !(low === 200 && high === 800) ? {measure:'band',low,high} : null;
  }

  function pageEvidence(page) {
    if (!object(page) || !Array.isArray(page.lines) || page.lines.length > 1500 || !Number.isFinite(page.width) || !Number.isFinite(page.height) || page.width <= 0 || page.height <= 0) return {domains:[],seenIds:[],ambiguous:false};
    const rows=page.lines.flatMap(splitLine).filter(l => l.bbox.x1 <= page.width+1 && l.bbox.y1 <= page.height+1);
    const anchors=[], measures=[];
    for (const row of rows) {
      // Some crops put a domain and its labelled measure on a single line.
      // Accept that exact pair only. A second possible measure is ambiguous.
      const inline=row.text.trim().match(/^(.{1,100}?)\s*[:|]?\s+((?:difficulty level|performance)\b.{1,55})$/i);
      if(inline){
        const domain=labels.find(d=>norm(inline[1])===d.normalized),value=measure(inline[2]);
        if(domain&&value){anchors.push({...row,domain,inline:value});continue;}
      }
      // The current score-report layout appends the exam weight on the same
      // line as its domain. Remove only that explicit parenthesised metadata.
      const clean=norm(row.text.replace(/\s*\(\s*\d{1,2}%\s+of\s+test\s+section[^)]*\)\s*$/i,'')), found=labels.filter(d => clean === d.normalized);
      if (found.length === 1) anchors.push({...row,domain:found[0]});
      // A combined column line is not paired by reading order.
      else if (labels.filter(d => clean.includes(d.normalized)).length > 1) return {domains:[],ambiguous:true};
      const m=measure(row.text);if(m && Number.isFinite(row.confidence) && row.confidence >= 65)measures.push({...row,...m});
    }
    const used=new Set(),domains=[];
    for (const anchor of anchors) {
      if (!Number.isFinite(anchor.confidence) || anchor.confidence < 65) continue;
      const tolerance=Math.max(20,(anchor.bbox.y1-anchor.bbox.y0)*3),maxGap=Math.max(70,(anchor.bbox.y1-anchor.bbox.y0)*8);
      const sameColumn = row => Math.abs(row.bbox.x0-anchor.bbox.x0) <= tolerance;
      const next=anchors.filter(a => a !== anchor && sameColumn(a) && a.bbox.y0 > anchor.bbox.y0).sort((a,b) => a.bbox.y0-b.bbox.y0)[0];
      const candidates=measures.filter(m => sameColumn(m) && m.bbox.y0 >= anchor.bbox.y1-1 && m.bbox.y0-anchor.bbox.y1 <= maxGap && (!next || m.bbox.y0 < next.bbox.y0));
      if(anchor.inline)candidates.push(anchor.inline);
      if (candidates.length > 1) return {domains:[],ambiguous:true};
      if (!candidates.length) continue;
      const match=candidates[0];if(used.has(match))return {domains:[],ambiguous:true};used.add(match);
      domains.push({id:anchor.domain.id,label:anchor.domain.label,measure:match.measure,...(match.measure==='difficulty'?{level:match.level}:{low:match.low,high:match.high})});
    }
    return {domains,seenIds:[...new Set(anchors.map(a=>a.domain.id))],ambiguous:false};
  }

  function analyse(input) {
    const pages=object(input) && Array.isArray(input.pages)?input.pages:[input];
    if (!pages.length || pages.length > 4) return failure('insufficient','unsupported_report');
    const byDomain=new Map(),seenIds=new Set();
    for(const page of pages){
      const result=pageEvidence(page);
      if(result.ambiguous)return failure('ambiguous','ambiguous_domain_layout');
      for(const id of result.seenIds)seenIds.add(id);
      for(const d of result.domains){
        const old=byDomain.get(d.id);
        if(old && JSON.stringify(old)!==JSON.stringify(d))return failure('ambiguous','conflicting_domain_results');
        byDomain.set(d.id,d);
      }
    }
    // A missing value must not make an unreadable domain disappear from the
    // comparison. Another overlapping screenshot may supply its value first.
    if([...seenIds].some(id=>!byDomain.has(id)))return failure('insufficient','incomplete_domain_evidence');
    const evidence=[...byDomain.values()];
    if(new Set(evidence.map(d=>d.measure)).size>1)return failure('ambiguous','mixed_report_measures');
    const domains=validateEvidence(evidence);
    if(!domains)return failure('insufficient','need_domain_details');
    return {status:'ready',domains,...recommend(domains)};
  }

  return {DOMAINS,analyse,validateEvidence,recommend};
});
