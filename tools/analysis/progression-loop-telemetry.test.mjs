import test from "node:test";
import assert from "node:assert/strict";
import {createProgressionLoopTelemetry,createRetreatTelemetry,createResupplyTelemetry} from "./progression-loop-telemetry.mjs";
const hero={id:"hero",status:"exploring",floor:1,role:"tank",level:1,xp:0,gold:3,health:55,stats:{maxHealth:55,strength:6,agility:6,intellect:6},traits:["careful"],equipment:{weapon:null,armor:null},inventory:{bread:0,healing:0,finds:{"iron-ore":2}}};
function state(tick,x,{combat=false,returning=false,arrived=false,events=[],visited=2}={}){
  return {worldClock:{tick},adventurers:[arrived?{...hero,status:"at-shop",floor:"shop"}:hero],
    events,fallenHeroes:[],dungeonWorlds:[{floor:1,world:{heroes:[{heroId:hero.id,x,z:1,visited:Array(visited).fill(0)}]}}],
    liveDungeon:{combats:combat?[{heroIds:[hero.id]}]:[],returns:returning?[{heroId:hero.id}]:[]}};
}
test("sampled repeated reversals do not count as discoveries or bridge combat gaps",()=>{
  const t=createProgressionLoopTelemetry();
  [1,2,1,2].forEach((x,i)=>t.sample(state(i*50,x,{returning:i===3})));
  t.sample(state(200,2,{combat:true}));
  t.sample(state(250,1));
  t.sample(state(300,2,{visited:3}));
  const r=t.report();
  assert.equal(r.adjacentMoves,4);
  assert.equal(r.reversals,2);
  assert.equal(r.repeatedReversals,1);
  assert.equal(r.returningReversals,1);
  assert.equal(r.newVisitedIntervals,1);
});
test("portal arrivals count carried inventory once per genuine visit, not initial customers or loot production",()=>{
  const t=createProgressionLoopTelemetry();
  const initial={id:"day-1:hero:shop-arrival",type:"shop-arrival",adventurerId:"hero"};
  const e={id:"day-1:hero:shop-arrival:20",type:"shop-arrival",adventurerId:"hero",worldTick:20};
  t.sample(state(0,1,{events:[initial]}));
  t.sample(state(50,1,{arrived:true,events:[initial,e]}));
  t.sample(state(50,1,{arrived:true,events:[initial,e]}));
  t.sample(state(100,1,{events:[initial,e]}));
  const r=t.report();
  assert.equal(r.portalArrivals,1);assert.equal(r.arrivalsWithMaterials,1);
  assert.equal(r.carriedMaterialUnits,2);assert.equal(r.arrivalItems["iron-ore"],2);
});

test("individual novice observations distinguish XP, party, affordability and gaps",()=>{
  const t=createProgressionLoopTelemetry();
  const take=(tick,{xp=0,gold=3,party=false,weapon=null}={})=>{
    const s=state(tick,1);
    s.adventurers=[{...hero,xp,gold,equipment:{weapon,armor:null}}];
    s.dungeonParties=party?[{memberIds:[hero.id,"peer"]}]:[];
    t.sample(s);
  };
  take(0,{party:true});take(50,{party:true});take(50,{party:true});
  take(100,{xp:12,gold:9});take(150,{xp:12,gold:9});
  take(250,{xp:12,gold:9});take(300,{xp:12,gold:9,weapon:"Iron Sword"});
  const [h]=t.report().individuals;
  assert.equal(h.noviceIntervals,3);
  assert.equal(h.novicePartyIntervals,1);
  assert.equal(h.noviceUnaffordableIntervals,1);
  assert.equal(h.noviceNoXpIntervals,2);
  assert.equal(h.longestNoviceNoXpTicks,50);
  assert.equal(h.firstXpTick,100);
  assert.equal(h.firstArmedTick,300);
  assert.equal(h.firstArmorTick,null);
  assert.equal(h.final.weapon,"Iron Sword");
});


test("retreat audit distinguishes party copies, physical exit, recontact, and enemy continuity",()=>{
  const t=createRetreatTelemetry();
  const actors=[{id:"hero",team:"heroes",hp:8},{id:"peer",team:"heroes",hp:4},
    {id:"monster-0",team:"monsters",hp:20},{id:"monster-0:pack:1",team:"monsters",hp:20}];
  const event=(id,tick,actors,final,outcome,walk)=>({id:"e"+id+tick,day:1,worldTick:tick,type:"dungeon-live",adventurerId:id,
    dungeonReplay:{floor:2,steps:walk?[{action:"walk",x:2,z:1}]:[{action:"retreat",x:1,z:1}],
      encounters:[{featureId:"monster-0",siteCycle:0,x:1,z:1,combat:{actors,frames:[{actors:final}],outcome,
        cues:outcome==="retreat"?[{kind:"retreat-start",actorId:"hero",t:1}]:[]}}]}});
  const final=actors.map(a=>({...a,hp:a.id==="monster-0"?0:a.id==="monster-0:pack:1"?5:a.hp}));
  t.observe(event("hero",20,actors,final,"retreat",true));
  t.observe(event("peer",20,actors,final,"retreat",true));
  t.sample({adventurers:[],liveDungeon:{combats:[{startedTick:50,heroIds:["hero"],encounter:{floor:2,featureId:"monster-0",siteCycle:0}}]}});
  t.observe({type:"shop-arrival",worldTick:60,id:"day-1:peer:shop-arrival:60",adventurerId:"peer"});
  const next=final.filter(a=>a.id!=="peer"&&a.hp>0);
  t.observe(event("hero",80,next,next.map(a=>({...a,hp:a.team==="monsters"?0:a.hp})),"heroes",false));
  const result=t.report();
  assert.equal(result.fights,2);assert.equal(result.requests,1);assert.equal(result.arenaEscapes,1);
  assert.equal(result.survivorEscapes,2);assert.equal(result.physicalSeparation,2);
  assert.equal(result.samePackWithin100Ticks,1);assert.equal(result.shopBeforeNextContact,1);
  assert.equal(result.partialKills,1);assert.equal(result.continuityChecks,1);assert.equal(result.continuityMismatches,0);
  assert.equal(result.pendingFollowUps,0);
});


test("resupply needs distinguish uncommitted choices from return movement and combat",()=>{
  const t=createResupplyTelemetry();
  function take(tick,x,{returning=false,combat=false,shopPlan=false,health=55,gold=9}={}){
    const s=state(tick,x,{returning,combat});
    s.adventurers=[{...hero,health,gold}];
    s.liveDungeon.plans=shopPlan?[{heroId:hero.id,action:"shop",goal:"resupply"}]:[];
    t.sample(s);
  }
  take(0,1);take(50,1);take(100,2);
  take(150,2,{shopPlan:true});take(200,2,{shopPlan:true});
  take(250,2,{returning:true});take(300,2,{returning:true});take(350,1,{returning:true});
  take(400,1,{combat:true,health:20});take(450,1,{combat:true,health:20});
  take(500,1,{health:20,gold:0});take(550,1,{health:20,gold:0});
  take(650,1,{health:20,gold:0});
  const r=t.report();
  assert.equal(r.needWithoutReturnIntervals,3);
  assert.equal(r.needWithShopPlanOnlyIntervals,1);
  assert.equal(r.needWithReturnIntervals,2);
  assert.equal(r.returningStationaryIntervals,1);
  assert.equal(r.returningMovingIntervals,1);
  assert.equal(r.needDuringCombatIntervals,1);
  assert.equal(r.byNeed.affordableStarterWeapon.withoutReturn,2);
  assert.equal(r.byNeed.health.withoutReturn,1);
  assert.equal(r.individuals[0].longestWithoutReturnTicks,100);
});


test("resupply audit separates scheduler-finished intervals and reads only the current floor",()=>{
  const t=createResupplyTelemetry();
  function take(tick,x,finished=false,returning=false){
    const s=state(tick,x,{returning});
    s.adventurers=[{...hero,gold:9}];
    s.liveDungeon.heroes=[{heroId:hero.id,steps:1,finished}];
    // An old, higher-floor checkpoint must not replace the current one.
    s.dungeonWorlds.push({floor:2,world:{heroes:[{heroId:hero.id,x:99,z:99,visited:[0]}]}});
    t.sample(s);
  }
  take(0,1);take(50,1);take(100,1,true);take(150,1,true);take(200,1,true);
  take(250,1,false,true);take(300,2,false,true);
  const r=t.report();
  assert.equal(r.needWithoutReturnIntervals,4);
  assert.equal(r.activeWithoutReturnIntervals,1);
  assert.equal(r.finishedWithoutReturnIntervals,2);
  assert.equal(r.schedulerTransitionWithoutReturnIntervals,1);
  assert.equal(r.byNeed.affordableStarterWeapon.finishedWithoutReturn,2);
  assert.equal(r.returningMovingIntervals,1);
  assert.equal(r.returningPositionUnobservedIntervals,0);
  assert.equal(r.individuals[0].longestFinishedWithoutReturnTicks,100);
  assert.equal(r.individuals[0].final.x,2);
  assert.equal(r.individuals[0].final.z,1);
});

test("both audit snapshots preserve detached trait arrays, including empty lists",()=>{
  for(const traits of [[],["brave","careful","generous"],["reckless","greedy","stubborn"]]){
    const progression=createProgressionLoopTelemetry(),resupply=createResupplyTelemetry();
    const sample=state(0,1);
    sample.adventurers=[{...hero,traits:[...traits]}];
    progression.sample(sample);resupply.sample(sample);
    sample.adventurers[0].traits.push("quiet");
    assert.deepEqual(progression.report().individuals[0].traits,traits);
    assert.deepEqual(resupply.report().individuals[0].traits,traits);
  }
});

test("cross-version comparison exports historical category objects as arrays without mutating the baseline",()=>{
  const progression=createProgressionLoopTelemetry(),resupply=createResupplyTelemetry();
  const sample=state(0,1);
  // Current runtime still requires a canonical array. Only this fixture's
  // report input stands for the baseline: its own decision functions are
  // supplied by the baseline checkout in the real comparison workflow.
  const legacy={positive:"careful",neutral:"quiet",negative:"stubborn"};
  const legacyWithMembership={...legacy};
  Object.defineProperty(legacyWithMembership,"includes",{value:id=>Object.values(legacy).includes(id),enumerable:false});
  sample.adventurers=[{...hero,traits:legacyWithMembership}];
  progression.sample(sample);resupply.sample(sample);
  legacyWithMembership.positive="brave";
  assert.deepEqual(progression.report().individuals[0].traits,["careful","quiet","stubborn"]);
  assert.deepEqual(resupply.report().individuals[0].traits,["careful","quiet","stubborn"]);
});
