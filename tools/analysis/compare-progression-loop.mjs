// Read full audit artifacts and emit a small, comparable report.
import fs from "node:fs";
const read=path=>{
  const data=JSON.parse(fs.readFileSync(path,"utf8"));
  if(data.failures.length||!data.reports.length)throw Error("Incomplete campaign report "+path);
  return data.reports;
};
const total=o=>Object.values(o??{}).reduce((n,v)=>n+v,0);
const gear=(r,tier)=>Object.values(r.gearEconomyFinal.items).filter(i=>i.tier===tier)
  .reduce((n,i)=>n+i.livingEquipped,0);
const round=n=>Math.round(n*1000)/1000;
function noviceSummary(rows=[]){
  const intervals=rows.reduce((n,h)=>n+h.noviceIntervals,0);
  const fraction=key=>intervals?round(rows.reduce((n,h)=>n+h[key],0)/intervals):null;
  return {observedHeroes:rows.length,intervals,partyShare:fraction("novicePartyIntervals"),
    unaffordableShare:fraction("noviceUnaffordableIntervals"),noXpShare:fraction("noviceNoXpIntervals"),
    neverObservedArmed:rows.filter(h=>h.firstArmedTick===null).length,
    longestStagnation:rows.filter(h=>h.noviceIntervals>0).sort((a,b)=>
      b.longestNoviceNoXpTicks-a.longestNoviceNoXpTicks||a.heroId.localeCompare(b.heroId))
      .slice(0,4).map(h=>({heroId:h.heroId,role:h.role,traits:h.traits,
        longestNoXpTicks:h.longestNoviceNoXpTicks,portalArrivals:h.portalArrivals,
        firstArmedTick:h.firstArmedTick,final:h.final}))};
}
function summarize(r){
  const l=r.progressionLoop,p=r.progression,e=r.combatExposure,f=r.final;
  if(!l||!p||!e)throw Error("Missing progression telemetry");
  return {seed:r.seed,mode:r.mode,days:r.daysRequested,
    deepestFloor:p.deepestFloor,peakLevel:f.peakLevel,peakLivingLevel:f.peakLivingLevel,
    meanLivingLevel:f.meanLivingLevel,entrants:f.populationTotal,living:f.living,dead:f.dead,
    initialSurvivors:f.originalLiving,exploringShare:round(r.activitySamples.exploringShare),
    encounters:e.encounters,participants:e.participants,outcomes:e.encounterOutcomes,
    combatDeaths:total(Object.fromEntries(Object.entries(e.byRole).map(([role,v])=>[role,v.deaths]))),
    stairCrossings:p.crossingStability.participantCrossings,
    rapidStairReversals:total(p.crossingStability.rapidReversals),
    stairReversalExamples:p.crossingStability.rapidReversalExamples?.slice(0,4)??[],
    withdrawalDecisions:Object.values(p.depthDecisions).reduce((n,rows)=>
      n+Object.entries(rows).filter(([key])=>key.endsWith(":recent-depth-withdrawal"))
        .reduce((sum,[,count])=>sum+count,0),0),
    movement:{eligibleIntervals:l.eligibleIntervals,adjacentMoves:l.adjacentMoves,
      stationaryIntervals:l.stationaryIntervals,newVisitedIntervals:l.newVisitedIntervals,
      reversals:l.reversals,repeatedReversals:l.repeatedReversals,
      returningReversals:l.returningReversals,
      reversalsPer100Moves:l.adjacentMoves?round(100*l.reversals/l.adjacentMoves):null},
    novices:noviceSummary(l.individuals),retreat:l.retreat??null,resupply:l.resupply?{...l.resupply,individuals:l.resupply.individuals.sort((a,b)=>b.longestWithoutReturnTicks-a.longestWithoutReturnTicks).slice(0,5)}:null,
    portalArrivals:l.portalArrivals,arrivalsWithFinds:l.arrivalsWithFinds,
    arrivalsWithMaterials:l.arrivalsWithMaterials,carriedMaterialUnits:l.carriedMaterialUnits,
    shortReturns:r.shortExpeditions,materialsBought:r.materialsBought,
    usedGearBought:r.usedGearBought,craftedUnits:r.craftedUnits,
    discoveriesBought:r.discoveriesBought,paidUnits:r.paidUnits,paidGold:r.paidGold,
    wholesaleSpent:r.wholesaleSpent,buybackGold:r.buybackGold,
    debtOutstanding:r.debtOutstanding,debtRepaidGold:r.debtRepaidGold,
    salesUnits:r.salesUnits,merchantGold:f.shopGold,livingHeroGold:f.heroGoldLiving,
    t1EquippedSlots:gear(r,1),t2EquippedSlots:gear(r,2),
    servedCustomers:r.servedCustomers,unservedCustomers:r.unservedCustomers,
    activeCombats:f.activeCombats,materialReserve:r.remainingGoods.materialReserve};
}
const key=r=>JSON.stringify([r.seed,r.mode,r.daysRequested]);
function index(rows){
  const map=new Map();
  for(const row of rows){
    const id=key(row);
    if(map.has(id))throw Error("Duplicate campaign seed/service/horizon "+id);
    map.set(id,row);
  }
  return map;
}
const a=index(read(process.argv[2])),b=index(read(process.argv[3]));
if(a.size!==b.size||[...a.keys()].some(id=>!b.has(id)))
  throw Error("Unmatched campaign seed/service/horizon");
for(const [id,row] of a){
  console.log("PROGRESSION_COMPARE "+JSON.stringify({before:summarize(row),after:summarize(b.get(id))}));
}
