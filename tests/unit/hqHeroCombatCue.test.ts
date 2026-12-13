import assert from "node:assert/strict";
import test from "node:test";
import {hqCombatCue,hqCombatTransition,HQ_COMBAT_WALK_SECONDS,HQ_COMBAT_WALK_DISTANCE} from "../../src/game/hqCombatCue.ts";
import {readFileSync} from "node:fs";
import type {CombatantSpec,GroupReplayFrame,GroupCombatCue} from "../../src/game/groupCombat.ts";

const spec:CombatantSpec={id:"hero",team:"heroes",role:"tank",style:"melee",x:0,z:0,hp:100,maxHp:100,damage:12,armor:3,speed:2,reach:1.75,equipment:{weapon:"Iron Sword",armor:null},healCharges:1};
const actor:GroupReplayFrame["actors"][number]={id:"hero",x:0,z:0,hp:100,stamina:100,heading:0,phase:"move"};
const at=(phase:typeof actor.phase,age:number,changes:Partial<CombatantSpec>={},events:GroupCombatCue[]=[])=>hqCombatCue({...spec,...changes},{...actor,phase},2,age,[],events);
test("combat cue projection follows committed phases and never substitutes an unsupported weapon",()=>{
  assert.deepEqual(at("windup",0),{status:"hq",action:"combat.attack.sword_shield",progress:0});
  assert.deepEqual(at("strike",0),{status:"hq",action:"combat.attack.sword_shield",progress:.36});
  assert.equal(at("recover",.38).status,"hq");
  assert.deepEqual(at("strike",0,{equipment:{weapon:null,armor:null}}),{status:"hq",action:"combat.attack.unarmed",progress:.36});
  for(const weapon of ["Spear","Forged Spear"] as const){const s=at("strike",.2,{role:"DPS",equipment:{weapon,armor:null}});assert(s.status==="hq"&&s.action==="combat.attack.spear"&&s.progress>.5);}
  assert.deepEqual(at("strike",.2,{role:"healer",equipment:{weapon:"Staff",armor:null}}),{status:"legacy",reason:"unapproved-melee"});
  assert.deepEqual(at("strike",.2,{equipment:undefined}),{status:"legacy",reason:"unknown-equipment"});
  const held=at("grabbed",.1);assert(held.status==="hq"&&held.action==="combat.grapple.grabbed"&&held.physical==="held"&&held.progress>.1);
  assert.notDeepEqual(at("grabbed",1),held);
  const escape={t:1.9,actorId:"hero",targetId:"troll",kind:"escape" as const};
  assert.equal((at("move",.1,{},[escape]) as any).action,"combat.grapple.escape");
  assert.notEqual((at("move",.1,{},[{...escape,t:2.1}]) as any).action,"combat.grapple.escape");
  assert.deepEqual(at("thrown",0),{status:"hq",action:"combat.grapple.thrown",progress:.5,physical:"flight"});
  assert.deepEqual(at("thrown",.45),{status:"hq",action:"combat.grapple.thrown",progress:.625,physical:"flight"});
  assert.deepEqual(at("thrown",.90),{status:"hq",action:"combat.grapple.thrown",progress:.75,physical:"flight"});
  assert.deepEqual(at("thrown",5),at("thrown",.90));
  const roll=at("roll",.1);
  assert(roll.status==="hq"&&roll.action==="combat.defend.roll");
  assert(roll.progress>.49&&roll.progress<1);
  assert.deepEqual(at("parry",.265,{equipment:{weapon:null,armor:null}}),
    {status:"hq",action:"combat.defend.block",progress:.5});
  assert.equal(at("parry",.2,{equipment:undefined}).status,"legacy");
  assert.deepEqual(at("strike",.16),{status:"hq",action:"combat.attack.sword_shield",progress:.5});
  assert.deepEqual(at("strike",.2,{meleeAbility:"heavy"}),{status:"hq",action:"combat.attack.sword_shield",progress:.5});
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
  const reverse=hqCombatCue(spec,{...next,heading:Math.PI},.1,.1,frames,[]);
  assert(first.status==="hq"&&reverse.status==="hq");
  assert.equal(reverse.action,"combat.move.backstep");
  assert(Math.abs(first.progress-reverse.progress)<1e-8);
  assert.equal(hqCombatCue(spec,actor,0,0,frames,[]).status,"hq");
  assert.deepEqual(hqCombatCue(spec,next,.1,.1,frames,[]),first);
});

test("recorded gait distance uses authored full-clip cadence, preserves stops and reversals",()=>{
  const audit=JSON.parse(readFileSync(new URL("../../assets/tripo/hq-heroes.audit.json",import.meta.url),"utf8"));
  assert.equal(HQ_COMBAT_WALK_SECONDS,audit.bodies.find(b=>b.body==="female").clips.find(c=>c.id==="female-020").duration);
  const frames:GroupReplayFrame[]=[
    {t:0,actors:[actor],projectiles:[]},
    {t:.5,actors:[{...actor,z:1.25}],projectiles:[]},
    {t:1,actors:[{...actor,z:1.25}],projectiles:[]},
    {t:1.5,actors:[{...actor,z:2.5}],projectiles:[]},
    {t:2,actors:[{...actor,z:1.25}],projectiles:[]},
  ];
  const sample=(index:number)=>{
    const f=frames[index];
    return hqCombatCue(spec,f.actors[0],f.t,f.t,frames,[]);
  };
  const walk=sample(1),stop=sample(2),resumed=sample(3),back=sample(4);
  assert(walk.status==="hq"&&resumed.status==="hq"&&back.status==="hq"&&stop.status==="hq");
  assert.equal(walk.action,"hero.walk");
  assert.equal(stop.action,"combat.idle");
  assert.equal(stop.variant,1);
  assert(Math.abs(walk.progress-1.25/HQ_COMBAT_WALK_DISTANCE)<1e-8);
  assert(Math.abs(resumed.progress-2*walk.progress)<1e-8);
  assert.equal(back.action,"combat.move.backstep");
  assert(Math.abs(back.progress+walk.progress-1)<1e-8);
  assert.deepEqual(sample(1),walk);
  const bare=hqCombatCue({...spec,equipment:{weapon:null,armor:null}},actor,0,0,frames,[]);
  assert(bare.status==="hq"&&bare.variant===0);
});

test("roll uses only the authored tumble segment and a child yaw from committed travel",()=>{
  const start={...actor,phase:"roll" as const};
  const moved={...start,x:.4};
  const frames:GroupReplayFrame[]=[
    {t:1,actors:[start],projectiles:[]},
    {t:1.1,actors:[moved],projectiles:[]},
  ];
  const initial=hqCombatCue(spec,start,1,0,frames,[]);
  const later=hqCombatCue(spec,moved,1.1,.1,frames,[]);
  const end=hqCombatCue(spec,moved,1.53,.53,frames,[]);
  assert(initial.status==="hq"&&later.status==="hq"&&end.status==="hq");
  assert(Math.abs(initial.progress-1.33/2.7083333)<1e-8);
  assert(later.progress>initial.progress);
  assert.equal(end.progress,1);
  assert(Math.abs((later.visualYaw??0)-Math.PI/2)<1e-8);
  assert.equal(initial.visualYaw,0);
  assert.deepEqual(hqCombatCue(spec,moved,1.1,.1,frames,[]),later);
});

test("combat blend is reconstructed from recorded phase boundary, not render order",()=>{
  const windup={...actor,phase:"windup" as const,z:.25};
  const frames:GroupReplayFrame[]=[
    {t:0,actors:[actor],projectiles:[]},
    {t:.1,actors:[{...actor,z:.25}],projectiles:[]},
    {t:.2,actors:[windup],projectiles:[]},
    {t:.3,actors:[windup],projectiles:[]},
  ];
  const sample=(age:number)=>{
    const t=.2+age;
    const target=hqCombatCue(spec,windup,t,age,frames,[]);
    return hqCombatTransition(spec,windup,t,age,frames,[],target);
  };
  const initial=sample(0),middle=sample(.06);
  assert(initial&&middle);
  assert.equal(initial.source.action,"combat.idle");
  assert.equal(initial.weight,0);
  assert.equal(middle.weight,.5);
  assert.deepEqual(middle.source,initial.source);
  assert.equal(sample(.12),null);
  assert.deepEqual(sample(.06),middle);
  const grabbed={...windup,phase:"grabbed" as const};
  assert.equal(hqCombatTransition(spec,grabbed,.2,0,frames,[],hqCombatCue(spec,grabbed,.2,0,frames,[])),null);
});
