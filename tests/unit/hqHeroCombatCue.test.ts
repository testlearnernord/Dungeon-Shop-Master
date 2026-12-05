import assert from "node:assert/strict";
import test from "node:test";
import {hqCombatCue} from "../../src/game/hqCombatCue.ts";
import type {CombatantSpec,GroupReplayFrame,GroupCombatCue} from "../../src/game/groupCombat.ts";

const spec:CombatantSpec={id:"hero",team:"heroes",role:"tank",style:"melee",x:0,z:0,hp:100,maxHp:100,damage:12,armor:3,speed:2,reach:1.75,equipment:{weapon:"Iron Sword",armor:null},healCharges:1};
const actor:GroupReplayFrame["actors"][number]={id:"hero",x:0,z:0,hp:100,stamina:100,heading:0,phase:"move"};
const at=(phase:typeof actor.phase,age:number,changes:Partial<CombatantSpec>={},events:GroupCombatCue[]=[])=>hqCombatCue({...spec,...changes},{...actor,phase},2,age,[],events);
test("combat cue projection follows committed phases and never substitutes an unsupported weapon",()=>{
  assert.deepEqual(at("windup",0),{status:"hq",action:"combat.attack.sword_shield",progress:0});
  assert.deepEqual(at("strike",0),{status:"hq",action:"combat.attack.sword_shield",progress:.36});
  assert.equal(at("recover",.38).status,"hq");
  assert.deepEqual(at("strike",0,{equipment:{weapon:null,armor:null}}),{status:"hq",action:"combat.attack.unarmed",progress:.36});
  assert.deepEqual(at("strike",.2,{role:"DPS",equipment:{weapon:"Spear",armor:null}}),{status:"legacy",reason:"unapproved-melee"});
  assert.deepEqual(at("strike",.2,{equipment:undefined}),{status:"legacy",reason:"unknown-equipment"});
  for(const phase of ["roll","grabbed","thrown"] as const)assert.equal(at(phase,.1).status,"legacy");
  assert.deepEqual(at("dead",5),{status:"hq",action:"combat.death",progress:1});
  assert.equal(at("parry",.2).status,"hq");
  assert.deepEqual(at("heal",.1),{status:"hq",action:"combat.heal.item",progress:.1/.92});
  const healer={role:"healer",style:"ranged",magicHeals:2,equipment:{weapon:"Staff",armor:null}} as const;
  const used:GroupCombatCue={t:.5,actorId:"hero",kind:"heal",targetId:"hero",amount:25};
  assert.deepEqual(at("heal",.1,healer,[used]),{status:"hq",action:"combat.heal.spell",progress:.1/.92});
  assert.equal(at("cast",.4,healer).status,"hq");
});
test("locomotion and reverse seek depend on recorded geometry, not renderer state",()=>{
  const frames:GroupReplayFrame[]=[{t:0,actors:[actor],projectiles:[]},{t:.1,actors:[{...actor,z:.2}],projectiles:[]}];
  const next=frames[1].actors[0];
  const first=hqCombatCue(spec,next,.1,.1,frames,[]);
  assert.equal(first.status==="hq"&&first.action,"hero.walk");
  assert.deepEqual(hqCombatCue(spec,{...next,heading:Math.PI},.1,.1,frames,[]),{status:"legacy",reason:"backstep"});
  assert.equal(hqCombatCue(spec,actor,0,0,frames,[]).status,"hq");
  assert.deepEqual(hqCombatCue(spec,next,.1,.1,frames,[]),first);
});
