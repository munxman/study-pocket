const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../src/imat-group-model.js');

test('group model follows the displayed retry skill, including a legacy next-child first and sons-only check',()=>{
  const c={id:'xlinked'},a={stage:'retry',questionIndex:4,retryIndex:8};
  const original=JSON.stringify(a);
  assert.equal(M.isRelevant(c,a),true);
  assert.equal(M.isRelevant(c,{...a,stage:'done'}),true);
  assert.equal(M.isRelevant(c,{...a,retryIndex:6}),false,'parent-source prerequisite is a different check');
  assert.equal(M.isRelevant(c,{...a,stage:'question',questionIndex:3,retryIndex:6}),true);
  assert.equal(JSON.stringify(a),original,'qualification must not mutate a session');
});

test('relevance requires an exact probability reference and preserves a first pedigree question',()=>{
  for(const index of [0,2,3,4,7,8,9,13,14,15])assert.equal(M.isRelevant({id:'xlinked'},{stage:'question',questionIndex:index}),true);
  for(const index of [null,undefined,'8',-1,1,5,6,10,11,12,16,NaN])assert.equal(M.isRelevant({id:'xlinked'},{stage:'question',questionIndex:index}),false);
  assert.equal(M.isRelevant({id:'xlinked'},{stage:'question',questionIndex:3,familyPedigree:'maternal-grandfather'}),false);
  assert.equal(M.isRelevant({id:'xlinked'},{stage:'feedback',questionIndex:3,familyPedigree:'maternal-grandfather'}),false);
  assert.equal(M.isRelevant({id:'xlinked'},{stage:'retry',questionIndex:3,retryIndex:8,familyPedigree:'maternal-grandfather'}),true);
  assert.equal(M.isRelevant({id:'autosomal'},{stage:'question',questionIndex:3}),false);
  assert.equal(M.isRelevant(null,null),false);
});

test('all-children view has four explicit outcomes, one matching affected son and a one-in-four count',()=>{
  const html=M.render();
  assert.equal((html.match(/<li class="imat-group-outcome/g)||[]).length,4);
  assert.equal((html.match(/class="imat-group-membership">Count in this group/g)||[]).length,4);
  assert.equal((html.match(/class="imat-group-match"/g)||[]).length,1);
  assert.doesNotMatch(html,/class="imat-group-outcome is-excluded/);
  assert.match(html,/1 affected-son outcome ÷ 4 child outcomes = <strong>1\/4<\/strong>/);
  assert.match(html,/data-value="all" aria-pressed="true">All children/);
  assert.match(html,/data-value="sons" aria-pressed="false">Only sons/);
  assert.match(html,/not a prediction that a family has four children/);
  assert.match(html,/sons and daughters are equally likely/);
});

test('sons-only view visibly excludes two daughters without removing the explanation',()=>{
  const html=M.render('sons');
  assert.equal((html.match(/class="imat-group-outcome is-excluded/g)||[]).length,2);
  assert.equal((html.match(/Outside this group/g)||[]).length,2);
  assert.equal((html.match(/class="imat-group-membership">Count in this group/g)||[]).length,2);
  assert.equal((html.match(/<h3>Daughter<\/h3>/g)||[]).length,2,'excluded outcomes remain available to read');
  assert.match(html,/1 affected-son outcome ÷ 2 son outcomes = <strong>1\/2<\/strong>/);
  assert.match(html,/Do not halve the group again/);
  assert.match(html,/“among sons” does not always mean 1\/2/);
});

test('optional token transfer chooses a denominator before revealing its different fractions',()=>{
  const untouched=M.render('sons');
  assert.match(untouched,/Among the BLUE tokens/);
  assert.match(untouched,/data-coach="group-transfer" data-value="blue" aria-pressed="false">8 blue tokens/);
  assert.match(untouched,/data-coach="group-transfer" data-value="all" aria-pressed="false">20 tokens in the bag/);
  assert.doesNotMatch(untouched,/<strong>3\/8<\/strong>|<strong>3\/20<\/strong>/);
  for(const answer of ['blue','all']){
    const html=M.render('sons',answer);
    assert.match(html,/<details class="imat-group-transfer" open>/);
    assert.match(html,/<strong>3\/8<\/strong>/);
    assert.match(html,/<strong>3\/20<\/strong>/);
    assert.match(html,/role="status"/);
  }
  assert.match(M.render('all','all'),/20 counts every token in the bag/);
  assert.match(M.render('all','blue'),/Yes: first keep the 8 blue tokens/);
});

test('helper is accessible presentation only with no storage, network, scoring, identity or untrusted interpolation',()=>{
  const html=M.render('sons','blue');
  assert.match(html,/aria-label="Worked example: choose the group before calculating"/);
  assert.match(html,/aria-label="Choose the group of outcomes"/);
  assert.match(html,/aria-label="Choose the denominator for among blue tokens"/);
  assert.match(html,/<figure/);assert.match(html,/<figcaption/);assert.match(html,/<ul/);
  assert.match(html,/lang="en"/);assert.match(html,/lang="et"/);
  assert.equal((html.match(/<button /g)||[]).length,(html.match(/<button type="button"/g)||[]).length);
  assert.doesNotMatch(html,/<input|<textarea|disabled|Hendrik|Ingmar|data-session|data-correct|data-score|data-selected/);
  assert.equal(M.render('<script>bad()</script>',{privateAnswer:'secret'}),M.render('all',null));
  const source=fs.readFileSync(require.resolve('../src/imat-group-model.js'),'utf8');
  assert.doesNotMatch(source,/localStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|\.selected\s*=|\.correct\s*=|completedAt\s*=/);
  const ctx={};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(source,ctx);
  assert.deepEqual(Object.keys(ctx.ImatGroupModel).sort(),['isRelevant','render']);
  assert.equal(ctx.ImatGroupModel.render('sons','blue'),html);
});
