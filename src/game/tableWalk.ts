import type {DungeonLayout} from "./dungeonLayout.ts";
import {tableDioramaFit,tableDioramaPosition,TABLE_DIORAMA_WELL} from "./tableDioramaGeometry.ts";
import {cellarForgePose,cellarGraveyardPose,cellarPondPose,isCellarFloor} from "./cellarRoom.ts";
import {furnitureBounds,pointTouchesShopBounds} from "./furnitureRegistry.ts";
import type {GameState} from "./gameState.ts";
import {worldPoint} from "./escapePassage.ts";

// Half the depth of the furniture plus clearance for the forward leg
// of Tettel's working stance, including the leather apron.
export const TABLE_STANCE=1.21;

/** Fit both walks (including the glass and bill) inside one solid rectangle
 * of actual room tiles. Bounding boxes alone include clipped corners, water
 * channels and sealed bays. Prefer a short reach from the free long edge. */
export function tableWalk(layout:DungeonLayout,state:GameState){
  const table=state.cellarTable;
  const frame={...table,yaw:table.rotation*Math.PI/2};
  const bounds=[state.cellarChest,cellarForgePose(state),cellarPondPose(state),
    cellarGraveyardPose(state)].map(p=>furnitureBounds(p));
  const {tileWidth,tileDepth}=tableDioramaFit(layout);
  type Site={scale:number,x:number,z:number,side:number,stance:number|null};
  let best:Site|undefined,room:Site|undefined;
  let score=-Infinity,roomScore=-Infinity;
  for(const side of [1,-1]){
    for(let z=1;z<layout.height-1;z++)for(let x=1;x<layout.width-1;x++){
      if(layout.tiles[z*layout.width+x]!=="room")continue;
      const centre=tableDioramaPosition(layout,{x,z});
      const localX=-centre.x,localZ=TABLE_DIORAMA_WELL.centerZ-centre.z;
      if(side*localZ<0)continue;
      for(const rows of [5,3]){
        const scale=Math.min(rows*tileDepth/20,3*tileWidth/14,.011);
        const cols=3;
        let clear=true;
        for(let j=z-(rows-1)/2;j<=z+(rows-1)/2&&clear;j++)
          for(let i=x-(cols-1)/2;i<=x+(cols-1)/2;i++)
            if(i<0||i>=layout.width||layout.tiles[j*layout.width+i]!=="room"){clear=false;break;}
        if(!clear)continue;
        // Keep the walk playable even if Tettel cannot stand at either
        // edge. Off-camera casting never needs an invented floor position.
        const fit=localZ*side+scale*21-Math.abs(localX)*.12+(side===1?.06:0);
        if(fit>roomScore){
          room={x:localX,z:localZ,scale,side,stance:null};roomScore=fit;
        }
        for(const offset of [0,-.26,.26]){
          const stance=localX+side*offset;
          const feet=worldPoint(frame,stance,side*TABLE_STANCE);
          // The cellar walls extend 20 cm into the outermost floor cells.
          const free=[-.48,.48].every(dx=>[-.48,.48].every(dz=>
            isCellarFloor(state.cellarRoom,feet.x+dx,feet.z+dz)))&&
            !bounds.some(b=>pointTouchesShopBounds(b,feet,.42));
          if(!free)continue;
          const rank=fit-Math.abs(offset)*.38;
          if(rank>score){
            best={x:localX,z:localZ,scale,side,stance};score=rank;
          }
          break;
        }
      }
    }
  }
  return best??room;
}
