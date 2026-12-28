import assert from "node:assert/strict";
import test from "node:test";
import {
  applyTerrainEdits, dungeonDownStair, dungeonGeometryKey, dungeonNeighbors, dungeonSeed, dungeonShortestPath,
  generateDungeonLayout, generateExpeditionLayout, generateForgottenCatacombs, generateLanternGalleries,
  lanternGalleryLayout, previewPilotWallOpening, type DungeonLayout, type DungeonPoint, type TerrainEdit,
} from "../../src/game/dungeonLayout.ts";
import {generateFloodedHalls} from "../../src/game/floodedHalls.ts";

test("expedition memoization preserves exact layouts and invalidates each relevant intervention",()=>{
  const seed=42;
  const one=generateExpeditionLayout(seed,1);
  assert.deepEqual(one,generateForgottenCatacombs(seed));
  assert.equal(one,generateExpeditionLayout(seed,1));
  assert.notEqual(one,generateExpeditionLayout(seed+1,1));
  const edits:TerrainEdit[]=[{cell:one.entrance.z*one.width+one.entrance.x+1,value:0}];
  const opened=generateExpeditionLayout(seed,1,["crypt-shortcut"],false,false,edits);
  assert.deepEqual(opened,applyTerrainEdits(previewPilotWallOpening(generateForgottenCatacombs(seed),"crypt-shortcut"),edits));
  assert.notEqual(dungeonGeometryKey(opened),dungeonGeometryKey(one));
  assert.equal(opened,generateExpeditionLayout(seed,1,["crypt-shortcut"],false,false,[{...edits[0]}]));
  assert(Object.isFrozen(opened.tiles)&&Object.isFrozen(opened.terrain)&&Object.isFrozen(opened.terrain![0]));
  assert(!Object.isFrozen(edits)&&!Object.isFrozen(edits[0]));
  edits[0]={cell:edits[0].cell,value:1};
  assert.notEqual(opened,generateExpeditionLayout(seed,1,["crypt-shortcut"],false,false,edits));
  assert.equal(opened.terrain![0].value,0);
  const two=generateExpeditionLayout(seed,2);
  assert.deepEqual(two,generateFloodedHalls(dungeonSeed(seed,2),false));
  const ebb=generateExpeditionLayout(seed,2,[],true,false,edits);
  assert.deepEqual(ebb,applyTerrainEdits(generateFloodedHalls(dungeonSeed(seed,2),true),edits));
  assert.notEqual(two,ebb);
  const three=generateExpeditionLayout(seed,3),gallery=lanternGalleryLayout(generateLanternGalleries(seed));
  assert.deepEqual(three,gallery);
  const lit=generateExpeditionLayout(seed,3,[],false,true,edits);
  assert.deepEqual(lit,applyTerrainEdits({...gallery,gallery:{...gallery.gallery!,luminous:true}},edits));
  assert.notEqual(three,lit);
  for(const floor of [4,7,10]){
    const map=generateExpeditionLayout(seed,floor);
    assert.deepEqual(map,floor===4?generateDungeonLayout(seed,floor,19,19):generateDungeonLayout(seed,floor));
    assert.deepEqual(dungeonDownStair(map),dungeonDownStair(floor===4?generateDungeonLayout(seed,floor,19,19):generateDungeonLayout(seed,floor)));
  }
  assert.throws(()=>generateExpeditionLayout(seed,0),RangeError);
});

test("bounded cache evicts old projections and does not change regenerated geometry",()=>{
  const first=generateExpeditionLayout(8100,1);
  for(let seed=8101;seed<=8164;seed++)generateExpeditionLayout(seed,1);
  const again=generateExpeditionLayout(8100,1);
  assert.notEqual(again,first);
  assert.deepEqual(again,first);
});

// Reference implementation with the original point-based BFS, including tie order.
function referencePath(layout:DungeonLayout,start:DungeonPoint,goal:DungeonPoint):DungeonPoint[]{
  const key=(p:DungeonPoint)=>p.z*layout.width+p.x;
  const queue=[[start]],seen=new Set([key(start)]);
  for(let i=0;i<queue.length;i++){
    const path=queue[i],last=path.at(-1)!;
    if(key(last)===key(goal))return path;
    for(const next of dungeonNeighbors(layout,last))if(!seen.has(key(next))){
      seen.add(key(next));queue.push([...path,next]);
    }
  }
  return [];
}
test("integer BFS preserves exact original paths and cardinal ties",()=>{
  for(const seed of [42,7351])for(const floor of [1,2,3,4,7,10]){
    const layout=generateExpeditionLayout(seed,floor);
    for(const room of layout.rooms){
      if(layout.flood?.depth[room.z*layout.width+room.x]===2)continue;
      assert.deepEqual(dungeonShortestPath(layout,layout.entrance,room),referencePath(layout,layout.entrance,room));
    }
  }
});
