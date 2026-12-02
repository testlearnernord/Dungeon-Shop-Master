import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const [offPath,onPath]=process.argv.slice(2);
const off=JSON.parse(readFileSync(offPath,"utf8")),on=JSON.parse(readFileSync(onPath,"utf8"));
assert.deepEqual(off.failures,[]);assert.deepEqual(on.failures,[]);
assert.equal(off.reports.length,on.reports.length);
assert(off.reports.length>0);
for(let i=0;i<off.reports.length;i++){
  const baseline=off.reports[i],{utilityShadow,...candidate}=on.reports[i];
  assert.match(baseline.stateDigest,/^[a-f0-9]{64}$/);
  assert.equal(candidate.stateDigest,baseline.stateDigest,"Sampled committed campaign state changed");
  assert.deepEqual(candidate,baseline,"Non-shadow report changed");
  assert(utilityShadow.samples>0);
  assert(utilityShadow.comparisons>0);
  assert.equal(Object.values(utilityShadow.chosen).reduce((a,b)=>a+b,0),utilityShadow.samples);
  assert.equal(Object.values(utilityShadow.cross).reduce((a,b)=>a+b,0),utilityShadow.comparisons);
  const a=utilityShadow.feedbackAblation;
  assert.equal(a.wouldChooseShopWithoutFeedback,a.changedAwayFromShop+a.unchangedShop);
  assert.equal(Object.values(a.transitions).reduce((x,y)=>x+y,0),a.unavailableFreeSamples);
  assert.equal(Object.values(utilityShadow.byDisagreement).reduce((x,y)=>x+y.count,0),utilityShadow.freeComparisons-utilityShadow.freeAgreements);
  const {examples,byDisagreement,feedbackAblation,...summary}=utilityShadow;
  summary.disagreements=Object.fromEntries(Object.entries(byDisagreement).map(([k,v])=>[k,v.count]));
  const {examples:feedbackExamples,...ablation}=feedbackAblation;
  summary.feedbackAblation=ablation;
  console.log("UTILITY_SHADOW "+JSON.stringify({seed:baseline.seed,mode:baseline.mode,
    days:baseline.daysRequested,stateDigest:baseline.stateDigest,identical:true,
    paidGold:baseline.paidGold,walkouts:baseline.unservedCustomers,shadow:summary}));
}
