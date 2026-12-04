import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {generateExpeditionLayout,dungeonNeighbors}
  from "../../src/game/dungeonLayout.ts";
import {emptySpatialDungeonWorld,advanceSpatialDungeonPartyStep}
  from "../../src/game/spatialDungeonExploration.ts";
import {advanceDungeonMonsterWorld} from "../../src/game/dungeonMonsterWorld.ts";
import {chooseDungeonThreatReaction,canSoloChallengeVisiblePack,canGroupChallengeVisiblePacks,chooseRememberedThreatReaction,recentDungeonThreat,recordDungeonThreatObservation,recordRememberedDungeonEvasion,THREAT_MEMORY_TICKS}
  from "../../src/game/dungeonThreatDecisions.ts";
import {observedGhoulPackSize} from "../../src/game/ghoulPack.ts";
import {selectKnownResourceSite} from "../../src/game/dungeonDecisions.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {hasDungeonLineOfSight,dungeonExploredSight} from "../../src/game/heroPerception.ts";
import type {AdventurerState} from "../../src/game/adventurers.ts";

const seed=7351,layout=generateExpeditionLayout(seed,1);
const original=createGameState(seed).adventurers;
const base=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),layout,1,0);
const canEvade=(pack:{x:number;z:number})=>
  dungeonNeighbors(layout,pack).some(point=>
    dungeonNeighbors(layout,point).some(next=>
      next.x!==pack.x||next.z!==pack.z));
const selected=base.monsters!.find(canEvade)!;
assert(selected);
const position=dungeonNeighbors(layout,selected).find(point=>
  dungeonNeighbors(layout,point).some(next=>
    next.x!==selected.x||next.z!==selected.z))!;
const monster={...selected,mode:"CHASING" as const,
  targetHeroId:original[0].id,lastKnown:position,lastSeenTick:200,
  lostSightChecks:0,target:position};
const world={...base,
  monsters:base.monsters!.map(m=>m.id===selected.id?monster:m),
  heroes:[{heroId:original[0].id,...position,visited:[
    layout.entrance.z*layout.width+layout.entrance.x,
    position.z*layout.width+position.x,
  ]}]};
const hero=(overrides:Partial<AdventurerState>={})=>({
  ...original[0],floor:1 as const,status:"exploring" as const,...overrides,
});

test("injured individual flees on a genuinely adjacent tile and the real walker commits it",()=>{
  const wounded=hero({health:Math.floor(heroProgression(original[0]).maxHealth*.3),
    traits:["careful","quiet","stubborn"] as const});
  const reaction=chooseDungeonThreatReaction(layout,world,[wounded],[wounded]);
  assert(reaction?.step);
  assert.equal(reaction.action,"ESCAPING");
  assert(dungeonNeighbors(layout,position).some(cell=>
    cell.x===reaction.step.x&&cell.z===reaction.step.z));
  assert.notDeepEqual(reaction.step,{x:selected.x,z:selected.z});
  const stepped=advanceSpatialDungeonPartyStep([wounded],world,seed,1,
    new Set([wounded.id]),{deferCombat:true,tacticalStep:reaction.step});
  const progress=stepped.world.heroes.find(h=>h.heroId===wounded.id);
  assert(progress);
  assert.deepEqual([progress.x,progress.z],[reaction.step.x,reaction.step.z]);
  assert.equal(stepped.ticks[0].replay.steps[1].action,"walk");
});

test("armed, experienced healthy warrior may deliberately confront the visible pursuer",()=>{
  const strong=hero({role:"tank",level:5,equipment:{weapon:"Iron Sword",armor:"Leather Vest"},
    health:heroProgression({...original[0],role:"tank",level:5}).maxHealth});
  const reaction=chooseDungeonThreatReaction(layout,world,[strong],[strong]);
  assert(reaction?.step);
  assert.equal(reaction.action,"PREPARING_TO_FIGHT");
  assert.deepEqual(reaction.step,{x:selected.x,z:selected.z});
});

test("an unequipped isolated hero may move toward another truly visible helper",()=>{
  const weak=hero({level:1,equipment:{weapon:null,armor:null},
    traits:["generous","quiet","stubborn"] as const,health:40});
  const support=dungeonNeighbors(layout,position).find(p=>
    p.x!==selected.x||p.z!==selected.z);
  assert(support);
  const friend={...original[1],floor:1 as const,status:"exploring" as const};
  const known={...world,heroes:[...world.heroes,{
    heroId:friend.id,...support,visited:[
      layout.entrance.z*layout.width+layout.entrance.x,
      support.z*layout.width+support.x,
    ],
  }]};
  const reaction=chooseDungeonThreatReaction(layout,known,[weak],[weak,friend]);
  assert(reaction?.step);
  assert.equal(reaction.action,"SEEKING_SUPPORT");
  assert.deepEqual(reaction.step,support);
});

test("a cautious underequipped hero without support chooses an actual one-cell LOS evasion",()=>{
  const weak=hero({level:1,health:heroProgression(original[0]).maxHealth,
    traits:["generous","quiet","stubborn"] as const,
    equipment:{weapon:null,armor:null}});
  const reaction=chooseDungeonThreatReaction(layout,world,[weak],[weak]);
  assert(reaction?.step);
  assert.equal(reaction.action,"BREAKING_LOS");
  assert(dungeonNeighbors(layout,position).some(cell=>
    cell.x===reaction.step.x&&cell.z===reaction.step.z));
});

test("a hunted shop-bound returner can make one real tactical dodge without cancelling backtracking",()=>{
  const wounded=hero({health:Math.floor(heroProgression(original[0]).maxHealth*.3),
    traits:["careful","quiet","stubborn"] as const});
  const reaction=chooseDungeonThreatReaction(layout,world,[wounded],[wounded]);
  assert(reaction?.step&&reaction.action==="ESCAPING");
  const result=advanceSpatialDungeonPartyStep([wounded],world,seed,1,
    new Set([wounded.id]),{
      deferCombat:true,returnToEntrance:true,tacticalStep:reaction.step,
    });
  const positionAfter=result.world.heroes.find(p=>p.heroId===wounded.id);
  assert(positionAfter);
  assert.deepEqual({x:positionAfter.x,z:positionAfter.z},reaction.step,
    "tactical escape must override this ONE known portal-backtrack step");
  assert(dungeonNeighbors(layout,position).some(p=>
    p.x===positionAfter.x&&p.z===positionAfter.z));
  assert.equal(result.ticks[0].replay.steps[1].action,"walk");
  // Without a visible hunter on the next tick, the normal return navigator
  // still owns the saved route and does not receive any invented teleport.
  const after=advanceSpatialDungeonPartyStep([result.ticks[0].adventurer],
    {...result.world,monsters:[]},seed,1,new Set([wounded.id]),{
      deferCombat:true,returnToEntrance:true,
    });
  const next=after.world.heroes.find(p=>p.heroId===wounded.id);
  assert(next);
  assert(dungeonNeighbors(layout,positionAfter).some(p=>
    p.x===next.x&&p.z===next.z)||after.ticks[0].replay.steps[1]?.action==="complete");
});

test("a healthy armed returner does not charge a pursuer instead of going home",()=>{
  const ready=hero({role:"tank",level:5,equipment:{weapon:"Iron Sword",armor:"Leather Vest"},
    health:heroProgression({...original[0],role:"tank",level:5}).maxHealth});
  const result=chooseDungeonThreatReaction(layout,world,[ready],[ready],true);
  assert(result&&result.action==="ESCAPING");
  assert.notDeepEqual(result.step,{x:monster.x,z:monster.z});
});


test("an untreated cautious explorer avoids a visible idle pack without seeing hidden monsters",()=>{
  const wounded=hero({health:Math.floor(heroProgression(original[0]).maxHealth*.3)});
  const idle={...monster,mode:"IDLE" as const,targetHeroId:undefined};
  const visible={...world,monsters:[idle]};
  assert.equal(chooseDungeonThreatReaction(layout,visible,[wounded],[wounded]),null);
  const reaction=chooseDungeonThreatReaction(layout,visible,[wounded],[wounded],false,true);
  assert(reaction?.step&&reaction.action==="ESCAPING");
  assert.notDeepEqual(reaction.step,{x:idle.x,z:idle.z});
});

test("visible pack risk respects real gear, health, experience and reckless personality",()=>{
  const deep=generateExpeditionLayout(seed,8);
  const seeded=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),deep,1,0);
  const packs=seeded.monsters!;
  const two=packs.find(m=>observedGhoulPackSize(deep,{x:m.homeX,z:m.homeZ},m.siteCycle)===2);
  const three=packs.find(m=>observedGhoulPackSize(deep,{x:m.homeX,z:m.homeZ},m.siteCycle)===3);
  assert(two&&three,"Fixture must include both real authored pack sizes");
  const veteran=hero({floor:8,role:"DPS",level:8,
    equipment:{weapon:"Forged Spear",armor:"Ghoul Leather Vest"},
    traits:["generous","quiet","stubborn"] as const});
  const ready={...veteran,health:heroProgression(veteran).maxHealth};
  assert(canSoloChallengeVisiblePack(ready,deep,two));
  assert(!canSoloChallengeVisiblePack(ready,deep,three));
  assert(!canSoloChallengeVisiblePack({...ready,health:Math.floor(ready.health*.5)},deep,two));
  assert(!canSoloChallengeVisiblePack({...ready,equipment:{weapon:"Spear",armor:"Leather Vest"}},deep,two));
  assert(!canSoloChallengeVisiblePack({...ready,level:2},deep,two));
  assert(canSoloChallengeVisiblePack({...ready,traits:["generous","quiet","reckless"] as const},deep,three));
  assert(!canSoloChallengeVisiblePack({...ready,traits:["careful","quiet","reckless"] as const},deep,three));
});

test("a visible three-Ghoul site is not an intentional solo hunting target but remains available to parties",()=>{
  const deep=generateExpeditionLayout(seed,8);
  const seeded=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),deep,1,0);
  const pack=seeded.monsters!.find(m=>observedGhoulPackSize(deep,{x:m.homeX,z:m.homeZ},m.siteCycle)===3&&dungeonNeighbors(deep,m).length>0);
  assert(pack);
  const at=dungeonNeighbors(deep,pack)[0];
  const veteran=hero({floor:8,role:"DPS",level:8,
    traits:["generous","quiet","stubborn"] as const,
    equipment:{weapon:"Forged Spear",armor:"Ghoul Leather Vest"}});
  const ready={...veteran,health:heroProgression(veteran).maxHealth};
  const progress={heroId:ready.id,...at,visited:[at.z*deep.width+at.x]};
  const visible={...seeded,heroes:[progress],monsters:[{...pack,mode:"IDLE" as const}]};
  assert.equal(selectKnownResourceSite(deep,progress,visible,"monster",[ready]),null);
  assert.equal(selectKnownResourceSite(deep,progress,visible,"monster",[ready,{...ready,id:"support"}])?.id,pack.id);
});

test("remembered LOS threat blocks the return to an exposed corridor, even when the actual pack is hidden",()=>{
  // Two connected branches: the old progress route runs through danger;
  // the safe vertical branch offers a genuine unexplored frontier.
  const width=9,height=9;
  const cells=[{x:1,z:1},{x:2,z:1},{x:3,z:1},{x:4,z:1},{x:5,z:1},
    {x:1,z:2},{x:1,z:3},{x:1,z:4},{x:1,z:5}];
  const tiles=Array.from({length:width*height},(_,i)=>cells.some(p=>p.z*width+p.x===i)
    ?"corridor" as const:"wall" as const);
  const map={...layout,width,height,tiles,entrance:cells[8],rooms:[],features:[]};
  const weak=hero({equipment:{weapon:null,armor:null},health:heroProgression(original[0]).maxHealth});
  const memory={monsterId:selected.id,x:5,z:1,seenTick:50};
  const at={x:1,z:2};
  const progress={heroId:weak.id,...at,visited:cells.slice(0,6).map(p=>p.z*width+p.x)};
  const hidden={...emptySpatialDungeonWorld(),heroes:[progress],monsters:[]};
  const reaction=chooseRememberedThreatReaction(map,hidden,[weak],memory,cells[4]);
  assert.deepEqual(reaction?.step,{x:1,z:3},"Do not immediately return to the threatened branch");
  const elsewhere={...hidden,monsters:[{...monster,x:1,z:5}]};
  assert.deepEqual(chooseRememberedThreatReaction(map,elsewhere,[weak],memory,cells[4]),reaction,
    "A hidden pack's current location must not change remembered routing");
  assert.equal(recentDungeonThreat([memory],50+THREAT_MEMORY_TICKS),undefined);
  let traveled=progress;
  for(let i=0;i<12;i++){
    const next=chooseRememberedThreatReaction(map,{...hidden,heroes:[traveled]},[weak],memory,cells[4])?.step;
    if(!next)break;
    assert.equal(next.x,1,"Every subsequent step must stay outside the threatened corridor");
    assert(next.z>traveled.z,"Do not oscillate back into the exposed branch");
    traveled={...traveled,...next,visited:[...new Set([...traveled.visited,next.z*width+next.x])]};
  }
  // Sight, not stepping onto the last square, exhausts this safe branch.
  const sight=dungeonExploredSight(map,traveled.visited);
  assert(cells.slice(5).every(p=>sight.has(p.z*width+p.x)),
    "Every cell of the safe branch must be genuinely seen before waiting.");
  assert(traveled.z>at.z&&traveled.z<=5);
  assert.equal(chooseRememberedThreatReaction(map,{...hidden,heroes:[traveled]},
    [weak],memory,cells[4])?.action,"WAITING_FOR_SAFETY");
  const safe={...progress,x:1,z:5,visited:cells.map(p=>p.z*width+p.x)};
  assert.equal(chooseRememberedThreatReaction(map,{...hidden,heroes:[safe]},[weak],memory,cells[4])?.action,
    "WAITING_FOR_SAFETY");
  const armed=hero({role:"tank",level:5,equipment:{weapon:"Iron Sword",armor:"Leather Vest"}});
  const leader={...armed,health:heroProgression(armed).maxHealth};
  const ally={...leader,id:"companion"};
  assert.equal(chooseRememberedThreatReaction(map,{...hidden,heroes:[{...progress,heroId:leader.id},
    {...progress,heroId:ally.id}]},[leader,ally],memory,cells[4]),null,
    "A capable new party may reassess a threat remembered from solo travel");
});

/** A deliberately small geometry isolates real LOS and connected edges.
 * The same decision function is used by the seeded production walker. */
function corridorFixture(points:readonly {x:number;z:number}[],at:{x:number;z:number},
  pack:{x:number;z:number},visited=points){
  const width=12,height=12;
  const tiles=Array.from({length:width*height},(_,i)=>
    points.some(p=>p.z*width+p.x===i)?"corridor" as const:"wall" as const);
  const map={...layout,width,height,tiles,entrance:points[0],rooms:[],features:[]};
  const weak=hero({health:heroProgression(original[0]).maxHealth,
    equipment:{weapon:null,armor:null},
    traits:["generous","quiet","stubborn"] as const});
  const pursuer={...monster,...pack,targetHeroId:weak.id};
  const progress={heroId:weak.id,...at,visited:visited.map(p=>p.z*width+p.x)};
  const observed={...emptySpatialDungeonWorld(),heroes:[progress],monsters:[pursuer]};
  return {map,weak,pursuer,progress,observed};
}

test("a visible pursuer at the mouth of a dead end no longer causes repeated unsafe backpedaling",()=>{
  // The hero is already at maximum separation inside the cul-de-sac.
  // The old greedy neighbour score stepped back toward the Ghoul, then
  // immediately returned to this tile. Real contact remains possible.
  const points=[{x:1,z:1},{x:2,z:1},{x:3,z:1},{x:4,z:1}];
  const {map,weak,observed,pursuer}=corridorFixture(points,points[3],points[0]);
  let memory:ReturnType<typeof recordDungeonThreatObservation>|undefined;
  for(let i=1;i<=5;i++){
    const reaction=chooseDungeonThreatReaction(map,observed,[weak],[weak],false,false,memory);
    assert(reaction);
    assert.equal(reaction.action,"TRAPPED");
    assert.equal(reaction.step,null);
    memory=recordDungeonThreatObservation(map,memory,pursuer,i*50,points[3],points[3],reaction);
  }
  const cornered=chooseDungeonThreatReaction(map,observed,[weak],[weak],false,false,memory);
  assert.equal(cornered?.action,"CORNERED");
  assert.deepEqual(cornered?.step,points[2]);
  // The hero accepts a normal physical contact rather than a free escape.
  const adjacent={...observed,monsters:[{...pursuer,...points[2]}]};
  const contact=chooseDungeonThreatReaction(map,adjacent,[weak],[weak],false,false,memory);
  assert.equal(contact?.action,"CORNERED");
  assert.deepEqual(contact?.step,points[2]);
});

test("repeated real backtracking escalates earlier for reckless heroes, while a safe opening remains available",()=>{
  const points=[{x:1,z:1},{x:2,z:1},{x:3,z:1},{x:4,z:1}];
  const {map,weak,pursuer,observed}=corridorFixture(points,points[3],points[0]);
  const reckless={...weak,traits:["brave","quiet","reckless"] as const};
  const careful={...weak,traits:["careful","quiet","stubborn"] as const};
  let memory:ReturnType<typeof recordDungeonThreatObservation>|undefined;
  let from=points[3];
  for(let i=1;i<=4;i++){
    const to=i%2?points[2]:points[3];
    memory=recordDungeonThreatObservation(map,memory,pursuer,i*50,from,to,{
      action:"ESCAPING",monsterId:pursuer.id,step:to,
    });
    from=to;
  }
  assert.equal(memory?.evasion?.stalledSteps,3);
  assert.equal(chooseDungeonThreatReaction(map,observed,[reckless],[reckless],true,false,memory)?.action,"CORNERED");
  assert.equal(chooseDungeonThreatReaction(map,observed,[careful],[careful],true,false,memory)?.action,"TRAPPED");
  const open=[...points,{x:4,z:2},{x:4,z:3},{x:4,z:4}];
  const opened=corridorFixture(open,points[3],points[0]);
  const escape=chooseDungeonThreatReaction(opened.map,opened.observed,[reckless],[reckless],true,false,memory);
  assert.equal(escape?.action,"ESCAPING");
  assert.deepEqual(escape?.step,open[4]);
});

test("desperate breakout accepts a closer intermediate tile and commits to real cover",()=>{
  const points=[{x:1,z:2},{x:2,z:2},{x:3,z:2},{x:4,z:2},{x:3,z:3},{x:3,z:4}];
  const {map,weak,pursuer,observed,progress}=corridorFixture(points,points[3],points[1]);
  const bold={...weak,traits:["brave","quiet","reckless"] as const};
  const ally={...bold,id:"ally"};
  const party=[bold,ally];
  let at={...progress};
  let memory:ReturnType<typeof recordDungeonThreatObservation>|undefined;
  for(let i=1;i<=3;i++){
    const world={...observed,heroes:[at,{...at,heroId:ally.id}]};
    const reaction=chooseDungeonThreatReaction(map,world,party,party,true,false,memory);
    assert.equal(reaction?.action,"TRAPPED");
    assert(reaction);
    memory=recordDungeonThreatObservation(map,memory,pursuer,i*50,at,at,reaction);
  }
  const world={...observed,heroes:[at,{...at,heroId:ally.id}]};
  const breakout=chooseDungeonThreatReaction(map,world,party,party,true,false,memory);
  assert.equal(breakout?.action,"DESPERATE_ESCAPE");
  assert.deepEqual(breakout?.step,points[2]);
  assert(breakout?.step);
  assert.equal(breakout.breakoutTarget,points[5].z*map.width+points[5].x);
  memory=recordDungeonThreatObservation(map,memory,pursuer,200,at,breakout.step,breakout);
  at={...at,...breakout.step};
  const follow=chooseDungeonThreatReaction(map,{...world,heroes:[at,{...at,heroId:ally.id}]},
    party,party,true,false,memory);
  assert.equal(follow?.action,"ESCAPING",
    "Once a normal safe route is available it supersedes the risky commitment");
  assert.deepEqual(follow?.step,points[4]);
});

test("a multi-step safe route through a recently visited cell outranks cornered confrontation",()=>{
  const points=[{x:1,z:1},{x:2,z:1},{x:3,z:1},{x:4,z:1},
    {x:4,z:2},{x:4,z:3},{x:4,z:4}];
  const {map,weak,pursuer,observed}=corridorFixture(points,points[2],points[0]);
  const index=(p:{x:number;z:number})=>p.z*map.width+p.x;
  const memory={monsterId:pursuer.id,x:pursuer.x,z:pursuer.z,seenTick:500,
    evasion:{recentCells:[index(points[3]),index(points[2])],stalledSteps:10}};
  const reaction=chooseDungeonThreatReaction(map,observed,[weak],[weak],true,false,memory);
  assert.equal(reaction?.action,"ESCAPING");
  assert.deepEqual(reaction?.step,points[3]);
  assert(hasDungeonLineOfSight(map,points[3],pursuer,5),
    "The first step is still exposed; the real safe destination is farther away");
});

test("a known bend gives a coherent escape route for both members of a weak party",()=>{
  const points=[{x:1,z:1},{x:2,z:1},{x:3,z:1},{x:4,z:1},
    {x:4,z:2},{x:4,z:3},{x:4,z:4}];
  const {map,weak,pursuer,progress,observed}=corridorFixture(points,points[2],points[0]);
  const cautious={...weak,traits:["careful","quiet","stubborn"] as const};
  const ally={...cautious,id:"ally"};
  const party=[cautious,ally];
  let at={...progress};
  const traversed=[{x:at.x,z:at.z}];
  for(let i=0;i<4;i++){
    const world={...observed,heroes:[at,{...at,heroId:ally.id}]};
    const reaction=chooseDungeonThreatReaction(map,world,party,party);
    if(!reaction)break;
    assert(reaction.step,"A known safe branch is reachable");
    const step=reaction.step;
    assert(dungeonNeighbors(map,at).some(p=>p.x===step.x&&p.z===step.z));
    assert(!traversed.some(p=>p.x===step.x&&p.z===step.z),"No A-B-A reversal toward the pursuer");
    traversed.push(step);
    at={...at,...step};
  }
  assert(traversed.length>=2);
  assert(!hasDungeonLineOfSight(map,at,pursuer,5),"The party actually reaches cover");
});

test("a remembered visible pack remains a threat after retargeting, but hidden coordinates do not affect routing",()=>{
  const points=[{x:1,z:1},{x:2,z:1},{x:3,z:1},{x:4,z:1},{x:4,z:2},{x:4,z:3}];
  const {map,weak,pursuer,observed}=corridorFixture(points,points[2],points[0]);
  const memory={monsterId:pursuer.id,x:pursuer.x,z:pursuer.z,seenTick:50};
  const retargeted={...observed,monsters:[{...pursuer,targetHeroId:"other"}]};
  assert.equal(chooseDungeonThreatReaction(map,retargeted,[weak],[weak]),null);
  const reaction=chooseDungeonThreatReaction(map,retargeted,[weak],[weak],false,false,memory);
  assert(reaction?.step);
  assert.equal(reaction.action,"BREAKING_LOS");
  assert.deepEqual(reaction.step,points[3]);
  const hidden={...observed,monsters:[{...pursuer,x:4,z:3,mode:"RETURNING" as const}]};
  assert.equal(chooseDungeonThreatReaction(map,hidden,[weak],[weak],false,false,memory),null);
});

test("a prepared hero initiates a visible idle Ghoul encounter without waiting for aggro",()=>{
  const points=[{x:1,z:1},{x:2,z:1},{x:3,z:1},{x:4,z:1}];
  const {map,weak,observed}=corridorFixture(points,points[3],points[0],[points[3]]);
  const veteran={...weak,role:"tank" as const,level:5,
    equipment:{weapon:"Iron Sword" as const,armor:"Leather Vest" as const}};
  const ready={...veteran,health:heroProgression(veteran).maxHealth};
  const idle={...observed,monsters:[{...observed.monsters[0],mode:"IDLE" as const,targetHeroId:undefined}]};
  assert.equal(chooseDungeonThreatReaction(map,idle,[weak],[weak]),null);
  const approach=chooseDungeonThreatReaction(map,idle,[ready],[ready]);
  assert.equal(approach?.action,"PREPARING_TO_FIGHT");
  assert.deepEqual(approach?.step,points[2],"Visible unwalked route is available to the hero");
  assert.equal(chooseDungeonThreatReaction(map,idle,[ready],[ready],true),null);
  assert.equal(chooseDungeonThreatReaction(map,{...idle,monsters:[{...idle.monsters[0],mode:"ENGAGED" as const}]},[ready],[ready]),null);
});

test("subjective party confidence weighs actual class gear, health, pack size and personality",()=>{
  const deep=generateExpeditionLayout(seed,8);
  const pack=advanceDungeonMonsterWorld(emptySpatialDungeonWorld(),deep,1,0).monsters!
    .find(m=>observedGhoulPackSize(deep,{x:m.homeX,z:m.homeZ},m.siteCycle)===3);
  assert(pack);
  const plain=hero({floor:8,role:"tank",level:8,equipment:{weapon:"Iron Sword",armor:"Leather Vest"},
    inventory:{...original[0].inventory,healing:0},
    traits:["generous","quiet","stubborn"] as const});
  const tank={...plain,health:heroProgression(plain).maxHealth};
  const damage={...tank,id:"damage",role:"DPS" as const,equipment:{weapon:"Spear" as const,armor:"Leather Vest" as const}};
  const dps={...damage,health:heroProgression(damage).maxHealth};
  assert(!canGroupChallengeVisiblePacks([tank,dps],deep,[pack]));
  const bold=[tank,dps].map(h=>({...h,traits:["brave","quiet","reckless"] as const}));
  assert(canGroupChallengeVisiblePacks(bold,deep,[pack]),"Overconfidence can accept a fight that neutral heroes refuse");
  const careful=bold.map(h=>({...h,traits:["careful","quiet","reckless"] as const}));
  assert(!canGroupChallengeVisiblePacks(careful,deep,[pack]));
  assert(!canGroupChallengeVisiblePacks([bold[0],{...bold[1],health:1}],deep,[pack]));
  assert(!canGroupChallengeVisiblePacks(bold.map(h=>({...h,equipment:{weapon:null,armor:null}})),deep,[pack]));
});

test("a willing armed party approaches a visible non-aggressive pack together",()=>{
  const points=[{x:1,z:1},{x:2,z:1},{x:3,z:1},{x:4,z:1}];
  const {map,weak,observed,progress}=corridorFixture(points,points[3],points[0]);
  const base={...weak,role:"tank" as const,level:3,
    equipment:{weapon:"Iron Sword" as const,armor:"Leather Vest" as const}};
  const tank={...base,health:heroProgression(base).maxHealth};
  const partner={...tank,id:"partner",role:"healer" as const,equipment:{weapon:"Staff" as const,armor:"Leather Vest" as const}};
  const healer={...partner,health:heroProgression(partner).maxHealth};
  const idle={...observed,heroes:[progress,{...progress,heroId:healer.id}],
    monsters:[{...observed.monsters[0],mode:"RETURNING" as const,targetHeroId:undefined}]};
  const action=chooseDungeonThreatReaction(map,idle,[tank,healer],[tank,healer]);
  assert.equal(action?.action,"PREPARING_TO_FIGHT");
  assert.deepEqual(action?.step,points[2]);
  assert.deepEqual(chooseDungeonThreatReaction(map,idle,[healer,tank],[tank,healer]),action);
});

test("healthy first-floor novices can cooperate against one Ghoul without fake gear",()=>{
  const base=hero({level:1,role:"tank",equipment:{weapon:null,armor:null},
    traits:["generous","quiet","stubborn"] as const});
  const tank={...base,health:heroProgression(base).maxHealth};
  const h={...tank,id:"healer",role:"healer" as const};
  const healer={...h,health:heroProgression(h).maxHealth};
  assert(!canSoloChallengeVisiblePack(tank,layout,monster));
  assert(canGroupChallengeVisiblePacks([tank,healer],layout,[monster]));
  assert(!canGroupChallengeVisiblePacks([tank,{...healer,health:1}],layout,[monster]));
  assert(canSoloChallengeVisiblePack({...tank,traits:["generous","quiet","reckless"] as const},layout,monster));
});

test("room-scale repeated evasion retains accumulated stalls through novel and briefly unseen steps",()=>{
  const points=Array.from({length:10},(_,i)=>({x:i+1,z:2}));
  const {map,pursuer}=corridorFixture(points,points[0],points[9]);
  let memory:ReturnType<typeof recordDungeonThreatObservation>|undefined;
  let from=points[0],tick=0;
  for(const to of [...points.slice(1,9),...points.slice(0,8).reverse()]){
    tick+=50;
    memory=recordDungeonThreatObservation(map,memory,pursuer,tick,from,to,{
      action:"BREAKING_LOS",monsterId:pursuer.id,step:to,
    });
    from=to;
  }
  assert(memory?.evasion);
  assert.equal(memory.evasion.stalledSteps,8);
  assert(memory.evasion.recentCells.length>8);
  const seenTick=memory.seenTick;
  const remembered=recordRememberedDungeonEvasion(map,memory,from,points[1]);
  assert.equal(remembered.seenTick,seenTick);
  assert.equal(remembered.evasion?.stalledSteps,9);
  memory=recordDungeonThreatObservation(map,remembered,pursuer,tick+100,points[1],points[2],{
    action:"BREAKING_LOS",monsterId:pursuer.id,step:points[2],
  });
  assert.equal(memory.evasion?.stalledSteps,10);
});

test("repeatedly reacquired cover in a previously traversed corridor cannot outrank fresh escape forever",()=>{
  const points=Array.from({length:8},(_,i)=>({x:i+1,z:2}));
  const {map,weak,pursuer,observed}=corridorFixture(points,points[4],points[0]);
  const memory={monsterId:pursuer.id,x:pursuer.x,z:pursuer.z,seenTick:500,
    evasion:{recentCells:points.map(p=>p.z*map.width+p.x),stalledSteps:12}};
  const reaction=chooseDungeonThreatReaction(map,observed,[weak],[weak],false,false,memory);
  assert.equal(reaction?.action,"CORNERED");
  assert.deepEqual(reaction?.step,points[3]);
  // New real cover through the same revisited first edge is still allowed.
  const fresh={x:9,z:2};
  const expanded=corridorFixture([...points,fresh],points[4],points[0]);
  const escape=chooseDungeonThreatReaction(expanded.map,expanded.observed,[weak],[weak],false,false,memory);
  assert(escape?.action==="BREAKING_LOS"||escape?.action==="DESPERATE_ESCAPE");
  assert.deepEqual(escape.step,points[5]);
});

test("exhausted evasion can cross a recent exposed cell to genuinely fresh distant cover",()=>{
  // The only safe destination is around the bend, more than six steps
  // away. The route initially approaches a pursuer and must reuse a tile.
  const points=[{x:1,z:2},{x:2,z:2},{x:3,z:2},{x:4,z:2},
    {x:4,z:3},{x:4,z:4},{x:4,z:5},{x:4,z:6},{x:4,z:7},{x:4,z:8},{x:4,z:9}];
  const {map,weak,pursuer,observed}=corridorFixture(points,points[3],points[1]);
  // Use only actual reachable, known tiles; all former cover is visited
  // except the distant end of the connected branch.
  const index=(p:{x:number;z:number})=>p.z*map.width+p.x;
  const memory={monsterId:pursuer.id,x:pursuer.x,z:pursuer.z,seenTick:500,
    evasion:{recentCells:points.slice(0,-1).map(index),stalledSteps:12}};
  const reaction=chooseDungeonThreatReaction(map,observed,[weak],[weak],false,false,memory);
  assert.equal(reaction?.action,"DESPERATE_ESCAPE");
  assert.deepEqual(reaction?.step,points[4]);
  assert.equal(reaction?.breakoutTarget,index(points.at(-1)!));
});
