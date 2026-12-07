'use strict';
(function(root){
  // Presentation only. The caller owns temporary view state and records help
  // exposure through the existing engine; this module never touches answers.
  const relevantIndices = new Set([0,2,3,4,7,8,9,13,14,15]);
  const outcomes = [
    {kind:'daughter', label:'Daughter', maternal:'Xᴿ', paternal:'Xᴿ', genotype:'XᴿXᴿ', trait:'Does not show the trait', affectedSon:false},
    {kind:'daughter', label:'Daughter', maternal:'Xʳ', paternal:'Xᴿ', genotype:'XᴿXʳ', trait:'Carrier; does not show the trait', affectedSon:false},
    {kind:'son', label:'Son', maternal:'Xᴿ', paternal:'Y', genotype:'XᴿY', trait:'Does not show the trait', affectedSon:false},
    {kind:'son', label:'Son', maternal:'Xʳ', paternal:'Y', genotype:'XʳY', trait:'Shows the trait', affectedSon:true}
  ];
  function isRelevant(c,a){
    if(c?.id!=='xlinked'||!a)return false;
    const check=['retry','done'].includes(a.stage);
    if(a.familyPedigree&&!check)return false;
    const index=check?a.retryIndex:a.questionIndex;
    return Number.isInteger(index)&&relevantIndices.has(index);
  }
  function render(group='all',answer=null){
    group=group==='sons'?'sons':'all';
    answer=answer==='blue'||answer==='all'?answer:null;
    const sons=group==='sons';
    const kept=outcomes.filter(o=>!sons||o.kind==='son');
    const matching=kept.filter(o=>o.affectedSon).length;
    const cards=outcomes.map(o=>{
      const excluded=sons&&o.kind!=='son';
      return `<li class="imat-group-outcome${excluded?' is-excluded':''}${o.affectedSon?' is-match':''}"><p class="imat-group-membership">${excluded?'Outside this group':'Count in this group'}</p><h3>${o.label}</h3><p class="imat-group-genotype">${o.genotype}</p><p class="imat-group-source">Mother: ${o.maternal}<br>Father: ${o.paternal}</p><p>${o.trait}</p>${o.affectedSon?'<strong class="imat-group-match">Matching outcome: affected son</strong>':''}</li>`;
    }).join('');
    const feedback=answer===null?'':`<p class="imat-group-transfer-feedback" role="status">${answer==='blue'?'Yes: first keep the 8 blue tokens.':'20 counts every token in the bag. The question has already restricted the group to blue tokens, so keep only those 8.'} Of those 8 blue tokens, 3 have a star: <strong>3/8</strong>. For a different question — a token chosen from the whole bag is both blue and starred — the answer would be <strong>3/20</strong>.</p>`;
    return `<section class="imat-group-model" lang="en" aria-label="Worked example: choose the group before calculating"><h2>Which group are we counting?</h2><p>Start with the group named in the question. <span lang="et">“Among sons” tähendab “poegade hulgas”.</span></p><p><strong>Worked example:</strong> carrier mother XᴿXʳ and unaffected father XᴿY. In this simple fully penetrant X-linked recessive model, sons and daughters are equally likely. Xʳ carries the variant; Xᴿ does not.</p><div class="imat-group-controls" role="group" aria-label="Choose the group of outcomes"><button type="button" class="secondary" data-coach="group-view" data-value="all" aria-pressed="${!sons}">All children</button><button type="button" class="secondary" data-coach="group-view" data-value="sons" aria-pressed="${sons}">Only sons</button></div><figure class="imat-group-figure"><figcaption>Four equally likely possible outcomes — not a prediction that a family has four children.</figcaption><ul class="imat-group-outcomes" aria-label="Four possible child outcomes">${cards}</ul></figure><div class="imat-group-count" aria-live="polite"><p><strong>${sons?'Only sons: keep the two son outcomes.':'All children: keep all four outcomes.'}</strong> ${sons?'The daughters are outside this group. Each remaining son receives Y from his father; which maternal X he receives is still uncertain.':'One of the four child outcomes is an affected son.'}</p><p>${matching} affected-son outcome ÷ ${kept.length} ${sons?'son':'child'} outcomes = <strong>${matching}/${kept.length}</strong>.</p><p>${sons?'Do not halve the group again: these outcomes are already sons.':'Switch to “Only sons” and see what changes in the group you count.'}</p></div><p class="imat-group-rule">Choose the group, then count the matching outcomes. The mother’s genotype still matters: “among sons” does not always mean 1/2.</p><details class="imat-group-transfer"${answer!==null?' open':''}><summary>Optional: try the same logic without genetics</summary><p>A bag contains 20 tokens, each equally likely to be picked. Eight are blue; 3 of those blue tokens have a star.</p><p><strong>Among the BLUE tokens, what fraction have a star?</strong> First choose the size of the group you count from.</p><div class="imat-group-controls" role="group" aria-label="Choose the denominator for among blue tokens"><button type="button" class="secondary" data-coach="group-transfer" data-value="blue" aria-pressed="${answer==='blue'}">8 blue tokens</button><button type="button" class="secondary" data-coach="group-transfer" data-value="all" aria-pressed="${answer==='all'}">20 tokens in the bag</button></div>${feedback}</details></section>`;
  }
  const api={isRelevant,render};
  root.ImatGroupModel=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
