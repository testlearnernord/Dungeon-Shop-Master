import test from "node:test";
import assert from "node:assert/strict";
import {createProgressionLoopTelemetry} from "./progression-loop-telemetry.mjs";
const hero={id:"hero",status:"exploring",floor:1,role:"tank",level:1,xp:0,gold:3,health:55,traits:{positive:"careful"},equipment:{weapon:null,armor:null},inventory:{finds:{"iron-ore":2}}};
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
