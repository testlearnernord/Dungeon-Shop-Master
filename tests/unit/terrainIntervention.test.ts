import {galleryLightingPlan,GALLERY_LOCAL_LIGHT_LIMIT} from "../../src/game/galleryLightingPlan.ts";
import {gallerySourceCoverage,generateExpeditionLayout,applyTerrainEdits} from "../../src/game/dungeonLayout.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {createGameState} from "../../src/game/gameState.ts";
import {GameStore} from "../../src/game/gameStore.ts";
import {parseSave,serializeSave} from "../../src/game/campaignSave.ts";
import {liveExpeditionLayout,dungeonWalkable,dungeonDownStair,dungeonShortestPath,tileAt} from "../../src/game/dungeonLayout.ts";
import {waterDepth} from "../../src/game/floodedHalls.ts";
import {manaAvailable} from "../../src/game/galvikPowers.ts";
import {terrainIntervention} from "../../src/game/terrainIntervention.ts";

const fresh=()=>{const store=new GameStore(createGameState(7351));store.enableLiveDungeon();return store;};
const points=(l:ReturnType<typeof liveExpeditionLayout>)=>l.tiles.map((_,i)=>({x:i%l.width,z:Math.floor(i/l.width)}));
const restore=(store:GameStore)=>assert.deepEqual(parseSave(serializeSave(store.state)),store.state);
test("Wallshaper raises then removes a real dividing wall, spends once per valid action",()=>{
  const store=fresh(),l=liveExpeditionLayout(store.state,1);
  const p=points(l).find(p=>tileAt(l,p.x,p.z)!=="wall"&&terrainIntervention(store.state,1,"wall",p,true).action&&
    terrainIntervention(terrainIntervention(store.state,1,"wall",p,true).state,1,"wall",p,false).action)!;
  assert(p);
  store.castTerrain(1,"wall",p,true);
  assert.equal(tileAt(liveExpeditionLayout(store.state,1),p.x,p.z),"wall");
  assert.equal(manaAvailable(store.state),90);
  restore(store);
  store.castTerrain(1,"wall",p,false);
  assert.notEqual(tileAt(liveExpeditionLayout(store.state,1),p.x,p.z),"wall");
  assert.equal(manaAvailable(store.state),70);
  restore(store);
});
test("Tideweaver paints both water depths and restores dry ground, paths survive",()=>{
  const store=fresh(),l=liveExpeditionLayout(store.state,2);
  const p=points(l).find(p=>waterDepth(l,p)===0&&terrainIntervention(store.state,2,"water",p,false).action&&
    terrainIntervention(terrainIntervention(store.state,2,"water",p,false).state,2,"water",p,false).action)!;
  assert(p);
  store.castTerrain(2,"water",p,false);
  assert.equal(waterDepth(liveExpeditionLayout(store.state,2),p),1);
  assert(dungeonWalkable(liveExpeditionLayout(store.state,2),p));
  store.castTerrain(2,"water",p,false);
  let flooded=liveExpeditionLayout(store.state,2);
  assert.equal(waterDepth(flooded,p),2);
  assert(!dungeonWalkable(flooded,p));
  assert(dungeonShortestPath(flooded,flooded.entrance,dungeonDownStair(flooded)).length);
  assert.equal(manaAvailable(store.state),90);
  restore(store);
  const previous=store.state;store.castTerrain(2,"water",p,false);assert.equal(store.state,previous);
  store.castTerrain(2,"water",p,true);store.castTerrain(2,"water",p,true);
  assert.equal(waterDepth(liveExpeditionLayout(store.state,2),p),0);
  assert.equal(manaAvailable(store.state),80);
  restore(store);
});
test("Lightweaver adds a local light, not a global timed reveal; extinguish reverses it",()=>{
  const store=fresh(),l=liveExpeditionLayout(store.state,3);
  const p=points(l).find(p=>l.gallery!.dark[p.z*l.width+p.x]&&
    terrainIntervention(store.state,3,"light",p,false).action)!;
  assert(p);
  const cell=p.z*l.width+p.x;
  store.castTerrain(3,"light",p,false);
  const lit=liveExpeditionLayout(store.state,3);
  assert(lit.gallery!.sources!.includes(cell));
  assert(!lit.gallery!.dark[cell]);
  assert(lit.gallery!.dark.some(Boolean));
  assert.equal(manaAvailable(store.state),90);
  restore(store);
  const previous=store.state;store.castTerrain(3,"light",p,false);assert.equal(store.state,previous);
  store.castTerrain(3,"light",p,true);
  assert.deepEqual(liveExpeditionLayout(store.state,3).gallery!.dark,l.gallery!.dark);
  assert.equal(manaAvailable(store.state),85);
  restore(store);
});
test("Protected stairs, outer ring, wrong floor and insufficient mana are no-ops",()=>{
  const store=fresh(),l=liveExpeditionLayout(store.state,2),before=store.state;
  store.castTerrain(2,"water",l.entrance,false);
  store.castTerrain(2,"water",{x:0,z:0},false);
  store.castTerrain(2,"wall",{x:1,z:1},false);
  assert.equal(store.state,before);
  const poor=new GameStore({...before,galvik:{...before.galvik,spent:100}});
  assert.equal(poor.state,terrainIntervention(poor.state,3,"light",liveExpeditionLayout(poor.state,3).entrance,false).state);
});

test("gallery render batches keep actual connected light masks and bounded light lists",()=>{
  for(const seed of [1,42,7351,2026]){
    const base=generateExpeditionLayout(seed,3);
    const plan=galleryLightingPlan(base);
    assert(base.gallery!.dark.some(Boolean));
    for(let i=0;i<base.tiles.length;i++){
      const assigned=plan.get(i)??[];
      assert(assigned.length<=GALLERY_LOCAL_LIGHT_LIMIT);
      if(base.tiles[i]!=="wall"){
        assert.equal(assigned.length===0,base.gallery!.dark[i]);
        for(const source of assigned)assert(gallerySourceCoverage(base,source).has(i));
      }
    }
    const target=base.gallery!.dark.findIndex(Boolean);
    const lit=applyTerrainEdits(base,[{cell:target,value:1}]);
    assert(galleryLightingPlan(lit).get(target)?.includes(target));
    assert.deepEqual(galleryLightingPlan(applyTerrainEdits(base,[{cell:target,value:0}])),plan);
  }
  assert.equal(galleryLightingPlan(generateExpeditionLayout(1,2)).size,0);
});
