// Read-only observer of the actual campaign. No gameplay action is applied.
import {evaluateHeroStrategicUtility,strategicActionOf} from "../../src/game/heroStrategicUtility.ts";
import {generateExpeditionLayout} from "../../src/game/dungeonLayout.ts";
import {getSpatialDungeonProgress,chooseSpatialDungeonStep} from "../../src/game/spatialDungeonExploration.ts";
import {selectKnownResourceSite} from "../../src/game/dungeonDecisions.ts";
import {hasDungeonLineOfSight} from "../../src/game/heroPerception.ts";
import {canGroupChallengeVisiblePacks,willingToSeekOrdinarySupport} from "../../src/game/dungeonThreatDecisions.ts";

export function createObservedShopFeedback(){
  const visits=new Map(),feedback=new Map();
  let cursor=0;
  function observeEvents(s){
    if(s.events.length<cursor)throw Error("Shadow event ledger shrank");
    for(const e of s.events.slice(cursor)){
      if(!e.adventurerId)continue;
      const id=e.adventurerId;
      if(e.type==="shop-arrival")visits.set(id,{served:false,unavailable:false});
      if(["sale","shop-credit","hero-buyback","discovery-buyback","shop-walkout"].includes(e.type)){
        const v=visits.get(id)??{served:false,unavailable:false};
        if(e.type==="shop-walkout"){if(e.shopReason==="unavailable")v.unavailable=true;}
        else v.served=true;
        visits.set(id,v);
      }
      if(e.type==="shop-departure"&&e.worldTick!==undefined){
        const v=visits.get(id);
        if(!v)continue;
        const outcome=v.served?(v.unavailable?"mixed":"served"):v.unavailable?"unavailable":"neutral";
        feedback.set(id,{atTick:e.worldTick,outcome,consecutiveUnavailable:outcome==="unavailable"?
          (feedback.get(id)?.consecutiveUnavailable??0)+1:0});
        visits.delete(id);
      }
    }
    cursor=s.events.length;
  }
  return {observeEvents,get:id=>feedback.get(id)};
}

export function createHeroUtilityShadow(){
  const feedback=createObservedShopFeedback(),chosen={},cross={},byTrait={},examples=[],byDisagreement={},
    feedbackExamples=[],feedbackTransitions={},feedbackOutcomes={},ascentContext={};
  let samples=0,comparisons=0,agreements=0,forced=0,feedbackSamples=0,freeComparisons=0,freeAgreements=0;
  let unavailableFreeSamples=0,unavailableEligibleShopSamples=0,nonzeroPenaltySamples=0,
    wouldChooseShopWithoutFeedback=0,changedAwayFromShop=0,unchangedShop=0;
  const inc=(o,k)=>o[k]=(o[k]??0)+1;
  function sample(s){
    feedback.observeEvents(s);
    const busy=new Set(s.liveDungeon.combats.flatMap(c=>c.heroIds));
    for(const b of s.fallenHeroes)if(b.search)busy.add(b.search.heroId);
    const returns=new Set(s.liveDungeon.returns.map(j=>j.heroId));
    const plans=new Map(s.liveDungeon.plans.map(p=>[p.heroId,p]));
    const roster=new Map(s.adventurers.map(h=>[h.id,h]));
    const parties=s.dungeonParties??[];
    for(const h of s.adventurers){
      if(h.status!=="exploring"||h.health<=0||typeof h.floor!=="number"||h.floor>8||busy.has(h.id))continue;
      const world=s.dungeonWorlds.find(w=>w.floor===h.floor)?.world;
      if(!world)continue;
      const layout=generateExpeditionLayout(s.seed,h.floor),p=getSpatialDungeonProgress(world,h.id,layout);
      const party=parties.find(p=>p.floor===h.floor&&p.memberIds.includes(h.id));
      const group=party?party.memberIds.map(id=>roster.get(id)).filter(m=>m?.status==="exploring"&&m.floor===h.floor):[h];
      const visible=(world.monsters??[]).filter(m=>m.mode!=="ENGAGED"&&hasDungeonLineOfSight(layout,p,m));
      const unsafe=visible.length>0&&!canGroupChallengeVisiblePacks(group,layout,visible);
      const support=willingToSeekOrdinarySupport(h)&&s.adventurers.some(m=>m.id!==h.id&&m.floor===h.floor&&
        m.status==="exploring"&&!busy.has(m.id)&&!returns.has(m.id)&&
        !parties.some(p=>p.memberIds.includes(m.id))&&willingToSeekOrdinarySupport(m)&&
        hasDungeonLineOfSight(layout,p,getSpatialDungeonProgress(world,m.id,layout)));
      const o={hero:h,tick:s.worldClock.tick,visitedCount:p.visited.length,
        hasFrontier:!!chooseSpatialDungeonStep(layout,p),knownChest:!!selectKnownResourceSite(layout,p,world,"treasure",group),
        challengeablePack:!!selectKnownResourceSite(layout,p,world,"monster",group),
        unsafeVisiblePack:unsafe,visibleSupport:support,inParty:!!party,backtracking:returns.has(h.id),
        prior:plans.get(h.id),shopFeedback:feedback.get(h.id)};
      const result=evaluateHeroStrategicUtility(o),actual=strategicActionOf(o.prior);
      samples++;inc(chosen,result.chosen);if(result.forcedBy)forced++;
      if(o.shopFeedback){
        feedbackSamples++;inc(feedbackOutcomes,o.shopFeedback.outcome);
      }
      // Exact paired ablation: identical observations, only the observed
      // feedback removed. This measures the marginal scorer effect, NOT
      // visits prevented in a live campaign.
      if(!result.forcedBy&&o.shopFeedback?.outcome==="unavailable"){
        unavailableFreeSamples++;
        const shop=result.candidates.find(c=>c.action==="shop");
        if(shop.eligible)unavailableEligibleShopSamples++;
        const penalty=shop.factors.find(f=>f.name==="observed-unavailable")?.value??0;
        if(penalty<0)nonzeroPenaltySamples++;
        const without=evaluateHeroStrategicUtility({...o,shopFeedback:undefined});
        inc(feedbackTransitions,without.chosen+" -> "+result.chosen);
        if(without.chosen==="shop"){
          wouldChooseShopWithoutFeedback++;
          if(result.chosen==="shop")unchangedShop++;
          else{
            changedAwayFromShop++;
            if(feedbackExamples.length<12)feedbackExamples.push({heroId:h.id,tick:o.tick,floor:h.floor,
              before:without.chosen,after:result.chosen,penalty,feedback:o.shopFeedback,
              candidates:result.candidates});
          }
        }
      }
      if(result.chosen==="ascend")inc(ascentContext,result.currentFloorUnderprepared?
        "underprepared-current-floor":o.unsafeVisiblePack?"unsafe-without-local-alternative":"urgent-recovery");
      if(actual!==null){
        comparisons++;if(actual===result.chosen)agreements++;
        inc(cross,actual+" -> "+result.chosen);
        for(const trait of Object.values(h.traits))inc(byTrait,trait+":"+result.chosen);
        if(!result.forcedBy){
          freeComparisons++;if(actual===result.chosen)freeAgreements++;
          if(actual!==result.chosen){
            const key=actual+" -> "+result.chosen;
            const bucket=byDisagreement[key]??={count:0,examples:[]};
            bucket.count++;
            const example={heroId:h.id,tick:o.tick,floor:h.floor,traits:h.traits,actual,
              chosen:result.chosen,gold:h.gold,health:h.health,visitedCount:o.visitedCount,
              currentFloorUnderprepared:result.currentFloorUnderprepared,hasFrontier:o.hasFrontier,
              unsafeVisiblePack:o.unsafeVisiblePack,knownChest:o.knownChest,visibleSupport:o.visibleSupport,
              feedback:o.shopFeedback??null,candidates:result.candidates};
            if(examples.length<50)examples.push(example);
            // Keep at most one sample per distinct hero, and a final
            // example, rather than saturating the report at dawn.
            if(bucket.examples.length<3&&!bucket.examples.some(e=>e.heroId===h.id))
              bucket.examples.push(example);
            bucket.latest=example;
          }
        }
      }
    }
  }
  function report(){return {samples,comparisons,agreements,forced,freeComparisons,freeAgreements,
    feedbackSamples,feedbackOutcomes,chosen,cross,byTrait,examples,byDisagreement,ascentContext,
    feedbackAblation:{unavailableFreeSamples,unavailableEligibleShopSamples,nonzeroPenaltySamples,
      wouldChooseShopWithoutFeedback,changedAwayFromShop,unchangedShop,transitions:feedbackTransitions,
      examples:feedbackExamples},
    interpretation:"Shadow samples every 200 ticks of the unchanged scripted campaign. Compare sampled incumbent plan to alternative score winner, not a simultaneous real decision or a causal outcome. Visible peer is a candidate, not a guaranteed safe rendezvous. Feedback is an unsaved observation of actual visit receipts and explicit unavailable walkouts; no shelf knowledge. Floors 9/10, combat and corpse searches excluded. Feedback ablation removes only feedback in the same sampled observation. Counts are exposure, not visits prevented. Free comparisons exclude forced returns and urgent-health overrides. No actions applied."};}
  return {sample,report};
}
