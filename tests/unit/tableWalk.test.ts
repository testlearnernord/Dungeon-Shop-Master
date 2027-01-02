import assert from "node:assert/strict";
import test from "node:test";
import {createGameState} from "../../src/game/gameState.ts";
import {liveExpeditionLayout,tileAt} from "../../src/game/dungeonLayout.ts";
import {tableDioramaFit,TABLE_DIORAMA_WELL} from "../../src/game/tableDioramaGeometry.ts";
import {tableWalk,TABLE_STANCE} from "../../src/game/tableWalk.ts";
import {worldPoint} from "../../src/game/escapePassage.ts";
import {isCellarFloor} from "../../src/game/cellarRoom.ts";

test("the glass, bill, walls and small coffer fit real room tiles on every selected floor",()=>{
  for(const seed of [1,37,7351,91912]){
    const initial=createGameState(seed);
    for(let n=1;n<=10;n++){
      const layout=liveExpeditionLayout(initial,n);
      const fit=tableDioramaFit(layout);
      for(const rotation of [0,1,2,3] as const){
        const cellarTable={...initial.cellarTable,rotation,x:-2,z:-27};
        const site=tableWalk(layout,{...initial,cellarTable});
        assert.ok(site&&site.stance!==null);
        const {x,z,side,scale,stance}=site;
        const feet=worldPoint({...cellarTable,yaw:rotation*Math.PI/2},stance,side*TABLE_STANCE);
        assert.ok(isCellarFloor(initial.cellarRoom,feet.x,feet.z));
        // The observation adapter rotates the canonical grid by pi.
        for(let i=-6;i<=6;i++)for(let j=-9;j<=9;j++){
          const tx=Math.round((layout.width-1)/2-(x+i*scale)/fit.tileWidth);
          const tz=Math.round((layout.height-1)/2-(z-TABLE_DIORAMA_WELL.centerZ+j*scale)/fit.tileDepth);
          assert.equal(tileAt(layout,tx,tz),"room",seed+" floor "+n);
        }
      }
    }
  }
});

test("rotating against the rear wall moves Tettel to the accessible edge",()=>{
  const state=createGameState(7351),layout=liveExpeditionLayout(state,1);
  const turned={...state,cellarTable:{...state.cellarTable,rotation:2 as const}};
  assert.equal(tableWalk(layout,state)?.side,1);
  assert.equal(tableWalk(layout,turned)?.side,-1);
});

test("a chest and a wall can block both edges without taking away the walk",()=>{
  const state=createGameState(7351),layout=liveExpeditionLayout(state,1);
  const blocked={...state,cellarChest:{...state.cellarChest,x:0,z:-31.25}};
  const site=tableWalk(layout,blocked);
  assert.ok(site&&site.scale>0);
  assert.equal(site.stance,null);
  assert.equal(tableWalk({...layout,tiles:layout.tiles.map(()=>"wall")},blocked),undefined);
});
