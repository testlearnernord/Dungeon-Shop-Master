import assert from "node:assert/strict";
import test from "node:test";
import {createGroupCombat,stepGroupCombat,type CombatantSpec} from "../../src/game/groupCombat.ts";
import {shouldRetreat,validRetreatExit,atRetreatExit,chooseRetreatExit,combatRetreatExits} from "../../src/game/combatRetreat.ts";
import {combatSegmentBox} from "../../src/game/combatProjectile.ts";

function fixture(signature=false,herbs=0,health=22,enemyHealth=100){
  const common={maxHp:100,damage:10,armor:0,reach:1.6};
  const actors:CombatantSpec[]=[
    {...common,id:"hero",team:"heroes",role:"DPS",style:"melee",
      x:0,z:0,hp:health,speed:3,healCharges:herbs},
    {...common,id:"enemy",team:"monsters",role:"monster",style:"melee",
      x:0,z:3,hp:enemyHealth,speed:0,
      ...(signature?{specialAbility:"grapple-throw" as const}:{})},
  ];
  return createGroupCombat({actors,bounds:{minX:-15,maxX:15,minZ:-15,maxZ:15},
    ...(signature?{environment:"cave-lava" as const}:{}),tacticsSeed:13});
}
test("same physical retreat policy works against ordinary and signature attacks",()=>{
  for(const signature of [false,true]){
    const s=fixture(signature);
    const hero=s.actors.find(a=>a.id==="hero")!;
    const enemy=s.actors.find(a=>a.id==="enemy")!;
    enemy.cooldown=100;
    assert(shouldRetreat(s));
    stepGroupCombat(s);
    assert.equal(s.outcome,"fighting");
    assert(s.retreat&&validRetreatExit(s.retreat,s.bounds,s.environment));
    assert(hero.distanceTraveled>0);
    assert(s.events.some(e=>e.kind==="retreat-start"));
    const restored=JSON.parse(JSON.stringify(s));
    for(let i=0;i<600&&s.outcome==="fighting";i++){
      stepGroupCombat(s);
      stepGroupCombat(restored);
    }
    assert.deepEqual(s,restored);
    assert.equal(s.outcome,"retreat");
    assert(atRetreatExit(hero,s.retreat!));
    assert(hero.hp>0&&enemy.hp>0);
    assert(hero.distanceTraveled>5);
    assert.equal(s.events.filter(e=>e.kind==="retreat-start").length,1);
    assert(s.events.some(e=>e.kind==="retreat"&&e.actorId===hero.id));
  }
});
test("do not retreat while medicine remains, health is adequate or victory is close",()=>{
  assert(!shouldRetreat(fixture(false,1)));
  assert(!shouldRetreat(fixture(false,0,70)));
  assert(!shouldRetreat(fixture(false,0,22,10)));
});
test("retreating heroes remain valid damage targets and may die",()=>{
  const s=fixture(false,0,2);
  const hero=s.actors.find(a=>a.id==="hero")!,enemy=s.actors.find(a=>a.id==="enemy")!;
  hero.phase="hurt";
  enemy.z=1.5;enemy.phase="strike";enemy.phaseAge=.16;
  enemy.targetId=hero.id;enemy.lockedHeading=Math.PI;
  stepGroupCombat(s);
  assert.equal(hero.hp,0);
  assert.equal(s.outcome,"monsters");
  assert(!s.events.some(e=>e.kind==="retreat"));
});

test("a cheaper exit behind a dividing wall cannot outrank a clear physical retreat",()=>{
  const bounds={minX:-15,maxX:15,minZ:-15,maxZ:15};
  const wall={id:"divider",minX:-.5,maxX:.5,minZ:-15,maxZ:15};
  const common={maxHp:100,damage:10,armor:0,reach:1.6};
  const actors:CombatantSpec[]=[
    {...common,id:"hero",team:"heroes",role:"DPS",style:"melee",x:-4,z:0,hp:22,speed:3},
    {...common,id:"enemy",team:"monsters",role:"monster",style:"melee",x:-8,z:2,hp:100,speed:0},
  ];
  const state=createGroupCombat({bounds,obstacles:[wall],actors});
  const hero=state.actors.find(a=>a.id==="hero")!,enemy=state.actors.find(a=>a.id==="enemy")!;
  enemy.cooldown=100;
  // Reconstruct the prior endpoint-only ranking to prove this fixture
  // actually selects a blocked exit under the old policy.
  const legacy= combatRetreatExits(bounds).filter(p=>
    !(p.x>=wall.minX-.5&&p.x<=wall.maxX+.5&&p.z>=wall.minZ-.5&&p.z<=wall.maxZ+.5))
    .sort((a,b)=>(Math.hypot(a.x-hero.x,a.z-hero.z)-.6*Math.hypot(a.x-enemy.x,a.z-enemy.z))-
      (Math.hypot(b.x-hero.x,b.z-hero.z)-.6*Math.hypot(b.x-enemy.x,b.z-enemy.z))||
      a.x-b.x||a.z-b.z)[0];
  assert(legacy.x>0);
  assert.notEqual(combatSegmentBox(hero,legacy,wall,hero.radius),null);
  const exit=chooseRetreatExit(state);
  assert(exit&&exit.x<0);
  assert.equal(combatSegmentBox(hero,exit,wall,hero.radius),null);
  stepGroupCombat(state);
  assert.deepEqual(state.retreat,exit);
  for(let i=0;i<60;i++)stepGroupCombat(state);
  const restored=JSON.parse(JSON.stringify(state));
  for(let i=0;i<600&&state.outcome==="fighting";i++){
    stepGroupCombat(state);stepGroupCombat(restored);
    assert(hero.x<=wall.minX-hero.radius+1e-8,"Retreat never crosses the divider");
  }
  assert.deepEqual(state,restored);
  assert.equal(state.outcome,"retreat");
  assert(atRetreatExit(hero,exit));
  assert.equal(hero.hp,22);
  assert.equal(state.events.filter(c=>c.kind==="retreat-start").length,1);
});


test("ordinary LIVE escape cannot select a blocked map exit, but can resume when one opens",()=>{
  const s=fixture();
  const enemy=s.actors.find(a=>a.id==="enemy")!;
  enemy.cooldown=100;
  const blocked=()=>false;
  for(let i=0;i<60;i++)stepGroupCombat(s,undefined,blocked);
  assert.equal(s.outcome,"fighting");
  assert.equal(s.retreat,undefined);
  assert(!s.events.some(e=>e.kind==="retreat"));
  const north=(p:{x:number;z:number})=>p.x===0&&p.z<0;
  stepGroupCombat(s,undefined,north);
  assert(s.retreat&&north(s.retreat));
  stepGroupCombat(s,undefined,blocked);
  assert.equal(s.retreat,undefined,"a newly occupied route cancels the real exit");
  assert.equal(s.outcome,"fighting");
  const restored=JSON.parse(JSON.stringify(s));
  for(let i=0;i<600&&s.outcome==="fighting";i++){
    stepGroupCombat(s,undefined,north);stepGroupCombat(restored,undefined,north);
  }
  assert.deepEqual(restored,s);
  assert.equal(s.outcome,"retreat");
  assert(s.retreat&&north(s.retreat));
});
