import test from "node:test";
import assert from "node:assert/strict";
import {dioramaRoster,dioramaMotion} from "../../src/game/liveCombatDioramaPose.ts";
import type {LiveFloorFight} from "../../src/game/liveFloorSpectator.ts";
import type {CombatantSpec} from "../../src/game/groupCombat.ts";

const spec=(id:string,team:CombatantSpec["team"],role:CombatantSpec["role"],style:CombatantSpec["style"]):CombatantSpec=>
  ({id,team,role,style,x:99,z:-99,hp:20,maxHp:20,damage:2,armor:0,speed:1,reach:1});
const cast=[spec("mage","heroes","healer","ranged"),spec("tank","heroes","tank","melee"),
  spec("a","monsters","monster","melee"),spec("b","monsters","monster","melee")];
const fight:LiveFloorFight={id:"test",featureId:"test",x:2,z:3,heroIds:["mage","tank"],actors:cast,
  frame:{t:1,actors:cast.map(a=>({id:a.id,x:99,z:99,hp:a.id==="a"?0:12,stamina:1,heading:1,phase:"move"})),projectiles:[]},
  frames:[],cues:[]};
test("diorama uses the real cast and HP with compact stable slots and no arena position dependency",()=>{
  const before=JSON.stringify(fight);
  const a=dioramaRoster(fight);
  assert.deepEqual(a.map(s=>s.actor.id),["tank","mage","a","b"]);
  assert.deepEqual(a.map(s=>s.hp),[12,12,0,12]);
  assert(Math.abs(a[0].z)<Math.abs(a[1].z),"ranged support stands behind the tank");
  assert(a.every(s=>Math.abs(s.x)<=1&&Math.abs(s.z)<=1.02));
  const later=dioramaRoster({...fight,frame:{...fight.frame,t:2,actors:fight.frame.actors.map(s=>({...s,x:40,z:-40,hp:0}))}});
  assert.deepEqual(a.map(s=>[s.x,s.z]),later.map(s=>[s.x,s.z]));
  assert.equal(JSON.stringify(fight),before);
});
test("cosmetic phase is staggered, bounded and never animates dead actors",()=>{
  assert.equal(dioramaMotion(100,2,true).swing,0);
  assert.equal(dioramaMotion(100,2,true).lean,Math.PI/2);
  assert.notDeepEqual(dioramaMotion(.2,0,false),dioramaMotion(.2,1,false));
  for(let i=0;i<100;i++){const m=dioramaMotion(i*.1,i,false);assert(m.lunge>=0&&m.lunge<=.12);}
});
test("LIVE duel faces inward at near floor size and larger formations fit a corridor",()=>{
  const duel=dioramaRoster({...fight,actors:[cast[1],cast[2]]});
  for(const slot of duel){
    assert(slot.scale>=.85);
    assert(Math.cos(slot.heading)*slot.z<0,"+Z model forward points across the ring");
    assert(Math.abs(slot.z)+slot.scale*.55<1.25);
  }
  const group=dioramaRoster({...fight,actors:[...cast,{...cast[2],id:"c"}]});
  for(const slot of group){
    assert(Math.abs(slot.x)+slot.scale*.5<1.25);
    assert(Math.abs(slot.z)+slot.scale*.5<1.25);
    assert(slot.scale>.5);
  }
});
