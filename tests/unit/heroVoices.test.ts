import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {activateLiveDungeon} from "../../src/game/liveDungeonRuntime.ts";
import {selectLiveFloorSpectatorFrame} from "../../src/game/liveFloorSpectator.ts";
import {generateExpeditionLayout} from "../../src/game/dungeonLayout.ts";
import {advanceSpatialDungeonPartyStep,chooseDungeonTravelStep} from "../../src/game/spatialDungeonExploration.ts";
import {createSave,parseSave} from "../../src/game/campaignSave.ts";
import {receivedTreasure} from "../../src/game/dungeonVoiceFacts.ts";
import {FloorVoices,CombatVoices} from "../../src/game/dungeonVoices.ts";
import {customerBark,customerThought} from "../../src/game/npcCustomerBarks.ts";
import {asksForHelp} from "../../src/game/heroVoice.ts";

const seed=7351,game=createGameState(seed);
const [a,b]=game.adventurers.map(h=>({...h,status:"exploring" as const,floor:2 as const}));
const layout=generateExpeditionLayout(seed,2);
const visited=layout.tiles.flatMap((t,i)=>t==="wall"?[]:[i]);
// This north-south crossing has a second passable route via the bank.
const {x,z}=layout.features.find(f=>f.id==="trap-0")!;
const origin={x,z:z-1},plate={x,z},cell=z*layout.width+x;
const site={heroId:a.id,...origin,visited};
const second={...site,heroId:b.id};
const memory={...site,knownTraps:[cell]};
const seen=()=>true;

test("real trap damage teaches only the survivor present, with strict optional save data",()=>{
  assert(layout.features.some(f=>f.x===plate.x&&f.z===plate.z&&f.kind==="trap"));
  const result=advanceSpatialDungeonPartyStep([a],{heroes:[site,second],resolvedFeatureIds:[]},seed,1,
    undefined,{tacticalStep:plate,deferCombat:true});
  assert(result.ticks[0].adventurer.health<a.health);
  assert.deepEqual(result.world.heroes.find(h=>h.heroId===a.id)?.knownTraps,[cell]);
  assert.equal(result.world.heroes.find(h=>h.heroId===b.id)?.knownTraps,undefined);
  const roundTrip=(p:typeof site)=>{
    const state={...game,dungeonWorlds:[{floor:2 as const,world:{heroes:[p],resolvedFeatureIds:[]}}]};
    return parseSave(JSON.stringify(createSave(state))).dungeonWorlds[0].world.heroes[0];
  };
  assert.deepEqual(roundTrip(site),site);
  assert.deepEqual(roundTrip(memory),memory);
  assert.throws(()=>roundTrip({...memory,visited:visited.filter(i=>i!==cell)}),/knownTraps/);
  assert.throws(()=>roundTrip({...memory,knownTraps:[cell,cell]}),/knownTraps/);
  assert.throws(()=>roundTrip({...memory,knownTraps:[origin.z*layout.width+origin.x]}),/knownTraps/);
});

test("a companion can warn and redirect a real step, never granting global sight or blocking a single exit",()=>{
  const target={routeToKnownTarget:{x,z:z+1}};
  const warnings:unknown[]=[];
  const route=(group:typeof site[],opts=target)=>chooseDungeonTravelStep(layout,group,new Set(),opts,w=>warnings.push(w));
  assert.deepEqual(route([second,site]),plate);
  assert.deepEqual(warnings,[]);
  const safe=route([second,memory]);
  assert(safe);
  assert.notDeepEqual(safe,plate);
  assert.deepEqual(warnings,[{heroId:a.id,cell,detour:true}]);
  const step=advanceSpatialDungeonPartyStep([b,a],{heroes:[memory,second],resolvedFeatureIds:[]},
    seed,1,undefined,{...target,deferCombat:true});
  assert.deepEqual(step.trapWarning,warnings[0]);
  assert(step.world.heroes.every(p=>p.x===safe.x&&p.z===safe.z));
  assert.equal(step.world.heroes.find(h=>h.heroId===b.id)?.knownTraps,undefined);
  assert.deepEqual(route([second]),plate);
  assert.deepEqual(route([second,memory],{routeToKnownTarget:plate}),plate);
  assert.deepEqual(warnings.at(-1),{heroId:a.id,cell,detour:false});
  assert.deepEqual(chooseDungeonTravelStep(layout,[memory],new Set(),{tacticalStep:plate}),plate);
});

test("shop thoughts stay private and help depends on the speaker's own sight",()=>{
  assert(customerThought("just-enough"));
  assert(!customerThought("queue-question"));
  assert.match(customerBark({heroId:a.id,role:"healer",kind:"just-enough",itemId:"forged-staff"}),/25 gold/);
  assert.equal(asksForHelp({...a,traits:["quiet"]},0,true),"Help. Please.");
  assert.doesNotMatch(asksForHelp({...a,traits:["careful"]},1,false),/ghoul/i);
});

test("chest commentary is personal even when gold was shared",()=>{
  const base={...a,equipment:{weapon:null,armor:null},role:"healer" as const};
  const armed={...base,equipment:{weapon:"Staff",armor:null}};
  assert.equal(receivedTreasure(base,{...base,gold:100}),undefined);
  assert.equal(receivedTreasure(base,armed),"staff");
  assert.equal(receivedTreasure(armed,{...armed,inventory:{...armed.inventory,finds:{staff:1}}}),"spare-staff");
  assert.equal(receivedTreasure(base,{...base,inventory:{...base.inventory,finds:{spear:1}}}),"wrong-spear");
});

test("real world steps reach only the live projection, without consuming RNG or persisting lines",()=>{
  const store=new GameStore(activateLiveDungeon(game));
  store.advanceWorldTime(50);
  const view=selectLiveFloorSpectatorFrame(store.state,1)!;
  assert(view.heroes.some(h=>h.observation?.tick===50));
  const saved=JSON.stringify(store.state);
  const voices=new FloorVoices();
  for(const hero of view.heroes)voices.sample(view,hero.id,seen);
  assert.equal(JSON.stringify(store.state),saved);
  const reload=selectLiveFloorSpectatorFrame(parseSave(JSON.stringify(createSave(store.state))),1)!;
  assert(reload.heroes.every(h=>!h.observation));
});

const person=(h:typeof a,facts:object)=>({...h,activity:"exploring" as const,inCombat:false,...origin,
  partyId:"pair",partyMemberIds:[a.id,b.id],visited,goal:null,plannedAction:null,
  observation:{tick:50,changed:true,companions:[h.id===a.id?b.id:a.id],...facts}});
const scene=(heroes:ReturnType<typeof person>[])=>({day:1,floor:2 as const,worldTick:50,heroes,fights:[],resolved:[]});
test("private lines require focus, expire on deselection and never restart on camera changes",()=>{
  const voices=new FloorVoices(),view=scene([person(a,{loot:"staff"})]);
  assert.equal(voices.sample(view,null,seen),null);
  const first=voices.sample(view,a.id,seen);
  assert(first?.thought);
  assert.equal(voices.sample(view,a.id,seen),first);
  assert.equal(voices.sample(view,null,seen),null);
  assert.equal(voices.sample(view,a.id,seen),null);
  assert.equal(new FloorVoices().sample(view,a.id,seen,100),null);
});

test("one real warning, one nearby reply, silence if the listener leaves",()=>{
  const party=scene([person(a,{warning:"detour"}),person(b,{})]);
  const voices=new FloorVoices();
  assert.equal(voices.sample(party,null,seen)?.heroId,a.id);
  assert.equal(voices.sample(party,null,seen,82)?.heroId,b.id);
  assert.equal(voices.sample(party,null,seen,122),null);
  const split=new FloorVoices();
  split.sample(party,null,seen);
  assert.equal(split.sample(scene([party.heroes[0]]),null,seen,82),null);
  assert.equal(new FloorVoices().sample(party,null,h=>h.id!==b.id),null);
});

test("a buffered combat heal must land, herbs precede spells, archived casts do not speak",()=>{
  const combat=new CombatVoices();
  const player={...origin,hp:3,maxHp:12,damage:2,armor:0,speed:2,reach:1,
    team:"heroes" as const,style:"melee" as const};
  const specs=[{...player,id:a.id,role:"healer" as const,magicHeals:1,healCharges:1},
    {...player,id:b.id,role:"tank" as const}];
  const frame=(t:number)=>({t,actors:[a,b].map(h=>({id:h.id,hp:3,...origin,stamina:10,heading:0,phase:"move" as const})),projectiles:[]});
  const cues=[.1,1,5].map(t=>({t,kind:"heal" as const,actorId:a.id,targetId:b.id,amount:t===.1?0:4}));
  const read=(t:number)=>combat.sample(frame(t),cues,specs,seen);
  assert.equal(read(0),null);
  assert.equal(read(.1),null);
  assert.equal(read(.99),null);
  assert.equal(read(1)?.heroId,b.id);
  assert.match(read(5)!.text,/last spell/);
  assert.equal(new CombatVoices().sample(frame(5),cues,specs,seen),null);
});

test("visible companions can actually discuss coal and an agreed escort",()=>{
  const chest=scene([person(a,{}),person(b,{loot:"coal"})]);
  const voices=new FloorVoices();
  assert.match(voices.sample(chest,null,seen)!.text,/Anything good/);
  assert.match(voices.sample(chest,null,seen,82)!.text,/coal/);
  const leaving=scene([person(a,{intended:"ascend"}),person(b,{intended:"stay"})]);
  const agreed={...leaving,heroes:leaving.heroes.map(h=>({...h,plannedAction:"ascend" as const,health:1}))};
  const escort=new FloorVoices();
  assert.equal(escort.sample(agreed,null,seen)?.heroId,a.id);
  assert.match(escort.sample(agreed,null,seen,82)!.text,/walk you up/);
});

test("Wallbreaker needs sight of the intact surface, company and a fresh opening",async()=>{
  const {openPilotWall,witnessedOpening}=await import("../../src/game/pilotIntervention.ts");
  const {dungeonNeighbors}=await import("../../src/game/dungeonLayout.ts");
  const first=generateExpeditionLayout(seed,1),wall=first.pilot!.walls[0];
  const point=dungeonNeighbors(first,wall)[0];
  assert(point);
  const state=activateLiveDungeon(game);
  const heroes=[a,b].map(h=>({heroId:h.id,...point,visited:[point.z*first.width+point.x]}));
  const setup={...state,adventurers:[a,b].map(h=>({...h,floor:1 as const})),
    dungeonWorlds:[{floor:1 as const,world:{heroes,resolvedFeatureIds:[]}}]};
  const next=openPilotWall(setup,1,wall.id).state;
  const world=next.dungeonWorlds[0].world,tick=next.worldClock.tick;
  assert(witnessedOpening(world,a.id,tick));
  assert(!witnessedOpening(world,"absent",tick));
  assert(!witnessedOpening(structuredClone(world),a.id,tick));
  const frame=selectLiveFloorSpectatorFrame(next,1)!;
  assert.equal(new FloorVoices().sample(frame,null,seen)?.kind,"wall");
  assert.equal(new FloorVoices().sample({...frame,heroes:frame.heroes.slice(0,1)},null,seen),null);
});

test("staff reaching the counter and a fresh shop arrival invalidate old lines",async()=>{
  const {unattendedCheckout,paymentLine}=await import("../../src/game/npcCustomerBarks.ts");
  const {counterDockPoint}=await import("../../src/game/shopLayout.ts");
  const dock=counterDockPoint(game.shopLayout,"staff"),away={x:dock.x+4,z:dock.z};
  assert(unattendedCheckout(game,away));
  assert(!unattendedCheckout(game,dock));
  const cashier={...game.employees[0],job:{task:"cashier" as const,point:dock,targetId:a.id}};
  assert(unattendedCheckout({...game,employees:[{...cashier,status:"walking"}]},away));
  assert(!unattendedCheckout({...game,employees:[{...cashier,status:"ready"}]},away));
  const receipt={day:game.day,adventurerId:a.id,type:"debt-repayment" as const,repaidGold:2,message:"",id:"receipt"};
  const paid={...game,events:[receipt],adventurers:[{...a,gold:0}]};
  assert.equal(paymentLine(paid,a.id),"settled");
  assert.equal(paymentLine({...paid,shopDebts:[{...game.shopDebts[0],heroId:a.id,outstandingGold:2}]},a.id),"repayment");
  assert.equal(paymentLine({...paid,events:[receipt,{...receipt,type:"shop-arrival"}]},a.id),"spent-all");
});

test("gallery warnings require a physical light-to-dark step and stop when Galvik lights the party",async()=>{
  const {enteredDarkGallery,observeStep}=await import("../../src/game/dungeonVoiceFacts.ts");
  const {galleryDark,dungeonNeighbors,liveExpeditionLayout}=await import("../../src/game/dungeonLayout.ts");
  const {terrainIntervention}=await import("../../src/game/terrainIntervention.ts");
  const state=activateLiveDungeon(game),floor=3 as const;
  const map=liveExpeditionLayout(state,floor);
  const index=(p:{x:number;z:number})=>p.z*map.width+p.x;
  const to=map.tiles.map((_,i)=>({x:i%map.width,z:Math.floor(i/map.width)}))
    .find(p=>galleryDark(map,index(p))&&dungeonNeighbors(map,p).some(n=>!galleryDark(map,index(n)))&&
      terrainIntervention(state,floor,"light",p,false).action)!;
  assert(to);
  const from=dungeonNeighbors(map,to).find(p=>!galleryDark(map,index(p)))!;
  assert(enteredDarkGallery(map,from,to));
  assert(!enteredDarkGallery(map,to,from));
  assert(!enteredDarkGallery(map,to,to));
  const heroes=[a,b].map(h=>({heroId:h.id,...to,visited:[index(from),index(to)]}));
  const setup={...state,adventurers:[a,b].map(h=>({...h,floor})),
    dungeonParties:[{floor,memberIds:[a.id,b.id],formedDay:1}],
    dungeonWorlds:[{floor,world:{heroes,resolvedFeatureIds:[]}}]};
  const tick=setup.worldClock.tick;
  observeStep(heroes[0],{tick,changed:false,enteredDarkness:true,companions:[b.id]});
  const view=selectLiveFloorSpectatorFrame(setup,floor)!;
  const voices=new FloorVoices();
  assert.equal(voices.sample(view,null,seen)?.kind,"darkness");
  assert.equal(new FloorVoices().sample(view,null,h=>h.id!==b.id),null);
  const split=selectLiveFloorSpectatorFrame({...setup,dungeonParties:[]},floor)!;
  assert.equal(voices.sample(split,null,seen,tick+32),null);
  assert.equal(new FloorVoices().sample(split,null,seen),null);
  const pair=new FloorVoices();
  assert.equal(pair.sample(view,null,seen)?.heroId,a.id);
  assert.equal(pair.sample(view,null,seen,tick+32)?.heroId,b.id);
  const lit=terrainIntervention(setup,floor,"light",to,false);
  assert(lit.action);
  assert(!enteredDarkGallery(liveExpeditionLayout(lit.state,floor),from,to));
  const bright=selectLiveFloorSpectatorFrame(lit.state,floor)!;
  assert.equal(pair.sample(bright,null,seen,tick+33),null);
  assert.equal(new FloorVoices().sample(bright,null,seen),null);
  assert.equal(new FloorVoices().sample(selectLiveFloorSpectatorFrame(structuredClone(setup),floor)!,null,seen),null);
});

test("the flooded dead end still requires crossing the remembered trap",()=>{
  const {x,z}=layout.features.find(f=>f.id==="trap-1")!;
  const cell=z*layout.width+x;
  const leader={...second,x,z:z-1};
  const witness={...memory,x,z:z-1,knownTraps:[cell]};
  const warnings:unknown[]=[];
  const next=chooseDungeonTravelStep(layout,[leader,witness],new Set(),
    {routeToKnownTarget:{x,z:z+1}},w=>warnings.push(w));
  assert.deepEqual(next,{x,z});
  assert.deepEqual(warnings,[{heroId:a.id,cell,detour:false}]);
});
