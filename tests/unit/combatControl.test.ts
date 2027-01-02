import test from "node:test";
import assert from "node:assert/strict";
import {createGroupCombat,stepGroupCombat,type CombatantSpec,type GroupCombatState} from "../../src/game/groupCombat.ts";
import {COMBAT_STEP_SECONDS as dt} from "../../src/game/combatEncounter.ts";
import {combatInput} from "../../src/game/combatInput.ts";
import type {CombatControl} from "../../src/game/combatControl.ts";
import {huntingParties,huntWave,HUNT_GHOUL} from "../../src/game/ghoulHunt.ts";
import {createGameState} from "../../src/game/gameState.ts";

const bounds={minX:-5,maxX:5,minZ:-5,maxZ:5};
const foe:CombatantSpec={id:"z",role:"tank",team:"heroes",style:"melee",x:0,z:1.55,
  hp:70,maxHp:70,damage:12,armor:1,speed:2.5,reach:1.75};
const ghoul:CombatantSpec={...foe,id:"a",role:"monster",team:"monsters",z:0};
const duel=()=>createGroupCombat({actors:[foe,ghoul],bounds});
const idle={actorId:"a",heading:0,forward:0,right:0};
function drive(s:GroupCombatState,ticks:number,change:Partial<CombatControl>={}){
  for(let i=0;i<ticks;i++)stepGroupCombat(s,dt,undefined,false,{...idle,...change});
}

test("unassigned AI returns immediately on either team, preserving committed actions",()=>{
  const s=duel(),[a,b]=s.actors;
  drive(s,1);
  assert.equal(a.phase,"move");assert.equal(b.phase,"windup");
  drive(s,1,{actorId:b.id,heading:Math.PI,right:1});
  assert.equal(a.phase,"windup");assert.equal(b.phase,"windup");
  assert.equal(b.phaseAge,dt);
  assert.equal(s.events.filter(e=>e.kind==="attack").length,2);
  const again=duel(),hero=again.actors[1];
  drive(again,4,{actorId:hero.id,heading:Math.PI,right:1});
  assert.ok(hero.x<0);assert.equal(hero.phase,"move");
  stepGroupCombat(again);
  assert.equal(hero.phase,"windup");
  assert.equal(again.events.find(e=>e.actorId===hero.id)?.targetId,"a");
  assert.deepEqual(Object.keys(again),Object.keys(s));
});

test("camera-relative steering stays normalized, honors obstacles and consumes taps once",()=>{
  const input=combatInput(),s=duel(),a=s.actors[0];
  input.set("KeyA",true);input.set("KeyS",true);
  for(let n=0;n<60;n++)stepGroupCombat(s,dt,undefined,false,input.sample("a",0));
  assert.ok(Math.abs(a.distanceTraveled-a.speed)<.00001);
  input.set("Mouse0",true);input.set("Mouse0",false);
  assert.ok(input.sample("a",0).attack);assert.ok(!input.sample("a",0).attack);
  input.set("Space",true);input.set("Space",true);
  assert.ok(input.sample("a",0).dodge);assert.ok(!input.sample("a",0).dodge);
  input.set("Mouse2",true);input.clear();
  const reset=input.sample("a",1);
  assert.ok(!reset.hold&&!reset.parry&&!reset.dodge&&!reset.forward&&!reset.right);
  const wall=createGroupCombat({actors:[foe,ghoul],bounds,obstacles:[{id:"gate",minX:.8,maxX:1,minZ:-1,maxZ:1}]});
  drive(wall,1,{heading:Math.PI/2,forward:1,dodge:true});
  drive(wall,32);
  assert.ok(wall.actors[0].x<=.301);
  assert.throws(()=>drive(s,1,{heading:NaN}),/Invalid combat direction/);
});

test("the player can miss, cannot strike through walls, snap around mid-swing or spend absent stamina",()=>{
  const s=createGroupCombat({actors:[ghoul,{...foe,z:-1.55}],bounds});
  drive(s,1,{attack:true});
  assert.equal(s.actors[0].stamina,87);
  drive(s,49,{attack:true,heading:Math.PI});
  assert.equal(s.events.filter(e=>e.actorId==="a"&&e.kind==="miss").length,1);
  assert.equal(s.actors[1].hp,70);
  const wall=createGroupCombat({actors:[foe,ghoul],bounds,obstacles:[{id:"gate",minX:-1,maxX:1,minZ:.7,maxZ:.8}]});
  drive(wall,51,{attack:true});
  assert.equal(wall.actors[1].hp,70);
  const tired=duel();tired.actors[0].stamina=0;
  drive(tired,1,{attack:true,parry:true,dodge:true});
  assert.equal(tired.actors[0].phase,"move");
});

test("timed parry, sustained frontal guard, uncovered back and directional roll use real contact",()=>{
  function defense(start:number,heading:number,hold:boolean){
    const s=duel();
    drive(s,start);drive(s,1,{parry:true,hold,heading});drive(s,49-start,{hold,heading});
    return s;
  }
  const timed=defense(35,0,false);
  assert.ok(timed.events.some(e=>e.kind==="parry"&&e.actorId==="a"));
  assert.equal(timed.actors[1].phase,"hurt");
  const guard=defense(0,0,true);
  assert.ok(guard.events.some(e=>e.kind==="blocked"&&e.actorId==="a"));
  assert.equal(guard.actors[0].hp,70);assert.ok(guard.actors[0].stamina<60);
  assert.equal(guard.actors[1].phase,"strike");
  assert.equal(defense(0,Math.PI,true).actors[0].hp,59);
  assert.equal(defense(0,0,false).actors[0].hp,59);
  assert.equal(defense(46,0,true).actors[0].hp,59);
  const dodge=duel();
  drive(dodge,40);drive(dodge,1,{right:1,dodge:true});drive(dodge,9);
  assert.ok(dodge.events.some(e=>e.kind==="dodge"&&e.actorId==="a"));
  assert.ok(dodge.actors[0].x>.9);
});

test("overlapping mouse buttons can raise a guard after committed contact and release independently",()=>{
  const input=combatInput(),s=duel(),a=s.actors[0];
  const tick=()=>stepGroupCombat(s,dt,undefined,false,input.sample(a.id,0));
  input.set("Mouse0",true);tick();
  for(let i=0;i<38;i++)tick();
  assert.equal(a.phase,"strike");
  input.set("Mouse2",true);tick();
  input.set("Mouse0",false);
  assert.equal(a.phase,"strike");
  for(let i=0;i<32;i++)tick();
  assert.equal(a.phase,"parry");
  input.set("Mouse2",false);
  for(let i=0;i<32;i++)tick();
  assert.equal(a.phase,"move");
  assert.equal(a.attacksStarted,1);
});

test("a sale requires the matching living buyer and equipment, including forged swords",()=>{
  const state=createGameState(7351),tank=state.adventurers.find(h=>h.role==="tank")!;
  const adventurers=[{...tank,equipment:{weapon:"Forged Sword & Shield",armor:null}}];
  const sale={id:"sale",day:1,type:"sale" as const,message:"",itemId:"forged-sword-shield" as const,adventurerId:tank.id};
  assert.ok(huntingParties({adventurers,events:[sale]})[2][0].buyer);
  assert.ok(!huntingParties({adventurers,events:[]}).flat().some(h=>h.buyer));
  assert.ok(!huntingParties({adventurers,events:[{...sale,itemId:"iron-sword"}]}).flat().some(h=>h.buyer));
  assert.ok(!huntingParties({adventurers:[{...adventurers[0],status:"dead"}],events:[sale]}).flat().some(h=>h.buyer));
  assert.equal(new Set(huntingParties({adventurers:[],events:[]}).flat().map(h=>h.id)).size,6);
});

test("all three parties can be beaten with movement, real parries and strikes, without campaign settlement",()=>{
  const campaign=createGameState(7351),snapshot=structuredClone(campaign);
  const parties=huntingParties(campaign);
  assert.deepEqual(parties.map(p=>p.length),[1,2,3]);
  let hp:number|undefined,parries=0;
  for(const party of parties){
    const {state:s,player:a}=huntWave(party,hp);
    assert.equal(a.hp,hp??a.maxHp);
    for(let i=0;i<5400&&s.outcome==="fighting";i++){
      const gap=(b:typeof a)=>Math.hypot(b.x-a.x,b.z-a.z);
      const enemies=s.actors.filter(b=>b!==a&&b.hp>0).sort((l,r)=>gap(l)-gap(r));
      const threat=enemies.find(b=>b.phase==="windup"&&b.phaseAge>(b.reach>=2.1?.31:.44)&&gap(b)<b.reach+a.radius);
      const b=threat??enemies[0],parry=!!threat&&a.phase!=="windup";
      drive(s,1,{actorId:a.id,heading:Math.atan2(b.x-a.x,b.z-a.z),parry,
        attack:!parry&&gap(b)<=a.reach+.4,forward:gap(b)<a.reach+.48?-1:0});
    }
    assert.ok(s.outcome==="monsters"||s.outcome==="retreat");
    parries+=s.events.filter(e=>e.kind==="parry"&&e.actorId===HUNT_GHOUL).length;
    hp=a.hp;
  }
  assert.ok(parries>0);
  assert.deepEqual(campaign,snapshot);
});
