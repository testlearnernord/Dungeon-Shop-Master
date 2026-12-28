import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {generateExpeditionLayout} from "../../src/game/dungeonLayout.ts";
import {heroProgression} from "../../src/game/heroProgression.ts";
import {isBossExpeditionCandidate} from "../../src/game/dungeonDecisions.ts";
import {selectLiveFloorSpectatorFrame} from "../../src/game/liveFloorSpectator.ts";
import {predictDungeonHeroSteps} from "../../src/game/dungeonIntentPreview.ts";
import {chooseDungeonTravelStep,chooseKnownSurveyTarget} from "../../src/game/spatialDungeonExploration.ts";
import {DUNGEON_STEP_INTERVAL_TICKS} from "../../src/game/dungeonPacing.ts";

function arrival(floor:1|9,id:string,cleared=false){
  const layout=generateExpeditionLayout(42,floor);
  const {x,z}=layout.features.find(f=>f.id===id)!;
  const state=createGameState(42,{dailyInflux:0,maxActive:10});
  const base=state.adventurers.find(h=>h.status==="exploring")!;
  const veteran=floor===9;
  const actor={...base,role:"DPS" as const,traits:[],floor,level:veteran?15:1,
    xp:veteran?1400:0,gold:0,equipment:veteran?
      {weapon:"Forged Spear",armor:"Ghoul Leather Vest"}:{weapon:null,armor:null},
    inventory:{...base.inventory,bread:2,healing:1,finds:veteran?{"iron-ore":20}:{}}};
  const hero={...actor,health:heroProgression(actor).maxHealth};
  const start={heroId:hero.id,x,z,visited:layout.tiles.flatMap((t,i)=>t==="wall"?[]:[i])};
  const resolved=layout.features.filter(f=>!veteran||f.id!=="treasure-0").map(f=>f.id);
  const store=new GameStore({...state,dungeonFloors:cleared?[{floor:10,cleared:true}]:[],
    adventurers:state.adventurers.map(h=>h.id===hero.id?hero:
      {...h,status:"at-shop",floor:"shop",shopStayDays:0}),
    dungeonWorlds:[{floor,world:{heroes:[start],monsters:[],resolvedFeatureIds:resolved}}]});
  store.enableLiveDungeon();
  store.restore({...store.state,liveDungeon:{...store.state.liveDungeon,plans:[
    {heroId:hero.id,floor,goal:veteran?"loot-chest":"farm",action:"stay",updatedTick:0,surveyTarget:{x,z}},
  ]}});
  const frame=()=>selectLiveFloorSpectatorFrame(store.state,floor)!;
  const view=()=>frame().heroes.find(h=>h.id===hero.id)!;
  const step=()=>store.advanceWorldTime(DUNGEON_STEP_INTERVAL_TICKS);
  return {store,layout,start,resolved,hero,frame,view,step};
}

for(const id of ["monster-0","treasure-0"])test("arrival replans on cleared "+id+" before evacuation",()=>{
  const {layout,start,resolved,view,frame,step}=arrival(1,id);
  const next=chooseKnownSurveyTarget(layout,start);
  assert(next);
  assert.deepEqual(predictDungeonHeroSteps(layout,view(),resolved,frame()),[]);
  step();
  assert.deepEqual(view().surveyTarget,next);
  const positions=new Set<string>();
  for(let i=0;i<8;i++){
    const {x,z}=view();
    positions.add(x+","+z);
    step();
    assert(Math.abs(view().x-x)+Math.abs(view().z-z)<=1);
  }
  assert(positions.size>2);
  const group=[start,{...start,heroId:"peer"}];
  const known=new Set(resolved);
  const exit=chooseDungeonTravelStep(layout,group,known,{deferCombat:true});
  assert(exit,"Without a waypoint normal evacuation still works");
  assert.equal(chooseDungeonTravelStep(layout,group,known,{deferCombat:true,surveyTarget:start}),null);
  assert.deepEqual(chooseDungeonTravelStep(layout,group,known,
    {deferCombat:true,surveyTarget:start,tacticalStep:exit}),exit);
});

test("only a cleared Troll releases a ready veteran to the known chest in preview and LIVE",()=>{
  for(const cleared of [false,true]){
    const {store,hero,layout,resolved,view,frame,step}=arrival(9,"monster-1",cleared);
    assert(isBossExpeditionCandidate(hero));
    const {x,z}=layout.features.find(f=>f.id==="treasure-0")!;
    assert.deepEqual(view().resourceTarget,cleared?{x,z}:null);
    const opened=()=>store.state.dungeonWorlds.find(w=>w.floor===9)!.world.resolvedFeatureIds.includes("treasure-0");
    for(let i=0;i<3;i++){
      assert(!opened());
      const predicted=predictDungeonHeroSteps(layout,view(),resolved,frame())[0];
      step();
      if(cleared)assert.deepEqual({x:view().x,z:view().z},predicted);
    }
    assert.equal(opened(),cleared);
  }
});
