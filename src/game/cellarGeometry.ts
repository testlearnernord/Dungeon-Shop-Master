import {createWallTorch} from "./wallTorchVisuals.ts";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {Scene} from "@babylonjs/core/scene";
import {applyCaveWorldUV,type DungeonSurfaces} from "./dungeonSurfaces.ts";
import {CELLAR_WALL_X,CELLAR_ORIGIN_Z,CELLAR_FLOOR_Y,CELLAR_ENTRY_X} from "./cellarRoom.ts";

/** Existing cave world, not a second scene or simulation. All world coordinates
 * stay physical, allowing the first-person camera to walk down the ramp.
 * The hall has one continuous floor and a permanent open pond alcove. */
const stairRun=8,stairTopZ=-12.1;
export function cellarRampHeight(z:number){
  return CELLAR_FLOOR_Y*Math.max(0,Math.min(1,(stairTopZ-z)/stairRun));
}
const ROCK_SPAN=15,WIDTH=2*CELLAR_WALL_X;
export function buildCellarGeometry(scene:Scene,surfaces:DungeonSurfaces):void{
  const cube=(name:string,width:number,height:number,depth:number,
    x:number,y:number,z:number,solid=true):Mesh=>{
    const mesh=MeshBuilder.CreateBox(name,{width,height,depth},scene);
    mesh.position.set(x,y,z);
    mesh.material=surfaces.stone;
    if(name!=="cellar-stair-walkable-ramp")applyCaveWorldUV(mesh);
    mesh.checkCollisions=solid;
    mesh.isPickable=!name.includes("ceiling")&&!name.includes("barrier");
    return mesh;
  };
  // A proper walkable floor below the original shop, so neither the shop's
  // paths nor the customer navigation graph can wander into the cellar.
  const floor=cube("cellar-floor",WIDTH,.4,ROCK_SPAN,0,
    CELLAR_FLOOR_Y-.2,CELLAR_ORIGIN_Z);
  floor.material=surfaces.floor;
  cube("cellar-ceiling",WIDTH,.35,ROCK_SPAN,0,
    CELLAR_FLOOR_Y+4.1,CELLAR_ORIGIN_Z);
  cube("cellar-left-wall",.4,4,15,-CELLAR_WALL_X,CELLAR_FLOOR_Y+2,CELLAR_ORIGIN_Z);
  cube("cellar-right-wall",.4,4,15,CELLAR_WALL_X,CELLAR_FLOOR_Y+2,CELLAR_ORIGIN_Z);
  cube("cellar-rear-wall",WIDTH,4,.4,0,CELLAR_FLOOR_Y+2,
    CELLAR_ORIGIN_Z-7.5);
  // The cellar front wall joins a protected ramp landing.
  cube("cellar-front-left",CELLAR_WALL_X-1.9,4,.4,-(CELLAR_WALL_X+1.9)/2,CELLAR_FLOOR_Y+2,-19.5);
  cube("cellar-front-right",CELLAR_WALL_X-.2,4,.4,(CELLAR_WALL_X+.2)/2,CELLAR_FLOOR_Y+2,-19.5);
  // Real sloping collision surface, with non-colliding visible individual
  // treads. Thin disconnected step colliders would stop Babylon's walking
  // camera from ever climbing the staircase.
  // Both ends of the collider overlap their flat floors. The old ramp
  // began at z=-12.7 while the bedroom floor ended at -12.5, leaving an
  // unwalkable threshold seam. Submerge its top surface a few centimetres
  // so that the ramp never creates a vertical lip under the FPS ellipsoid.
  const run=stairRun,drop=-CELLAR_FLOOR_Y;
  const upperZ=stairTopZ,midZ=upperZ-run/2;
  const ramp=cube("cellar-stair-walkable-ramp",1.92,.18,
    Math.hypot(run,drop),CELLAR_ENTRY_X,CELLAR_FLOOR_Y/2-.10,midZ);
  ramp.rotation.x=-Math.atan2(drop,run);
  ramp.isPickable=false;
  // The actual collision ramp remains enabled; visible stone treads and
  // risers replace its sloped face. Mesh visibility does not disable
  // collision or the existing traversal/navigation.
  ramp.visibility=0;
  const steps=23,treadDepth=run/steps,rise=drop/steps;
  for(let i=0;i<steps;i++){
    const t=(i+.5)/steps;
    const top=-drop*i/steps;
    const tread=cube("cellar-stair-tread-"+i,1.92,rise+.07,treadDepth+.012,
      CELLAR_ENTRY_X,top-(rise+.07)/2,upperZ-run*t,false);
    tread.material=surfaces.floor;
    tread.isPickable=false;
  }
  // Preserve the same enlarged clearance through the full corridor,
  // including the opening in the cellar's front wall at the bottom.
  for(const side of [-1,1]){
    cube("cellar-stair-wall-"+side,.35,9.8,7.6,
      CELLAR_ENTRY_X+side*1.16,-1.2,-16.0);
    const wood=MeshBuilder.CreateBox("cellar-stair-rail-"+side,
      {width:.09,height:.12,depth:Math.hypot(run,drop)},scene);
    wood.position.set(CELLAR_ENTRY_X+side*.95,
      CELLAR_FLOOR_Y/2+.92,midZ);
    wood.rotation.x=ramp.rotation.x;
    wood.material=surfaces.woodEdge;
    wood.isPickable=false;
    for(let i=0;i<4;i++){
      const t=(i+.5)/4;
      const bracket=MeshBuilder.CreateBox("cellar-stair-rail-bracket-"+side+"-"+i,
        {width:.20,height:.10,depth:.12},scene);
      bracket.position.set(CELLAR_ENTRY_X+side*1.03,-drop*t+.90,upperZ-run*t);
      bracket.material=surfaces.woodEdge;bracket.isPickable=false;
    }
  }
  // Existing headroom: the underside follows the walkable incline at
  // 3.15m vertical clearance. Overlap the cellar ceiling/arch, not the player path.
  const roof=cube("cellar-stair-ceiling",2.70,.30,Math.hypot(run,drop)+.45,
    CELLAR_ENTRY_X,CELLAR_FLOOR_Y/2+3.32,midZ);
  roof.rotation.x=ramp.rotation.x;
  applyCaveWorldUV(roof);
  // Close the upper front face above the actual portrait opening.
  cube("cellar-stair-upper-lintel",2.70,.85,.40,CELLAR_ENTRY_X,3.55,-12.50);
  // A full-width stone cap over the short bottom opening meets the cellar
  // room's ceiling. Keep the established passage untouched below.
  cube("cellar-stair-lower-lintel",2.70,.48,.40,CELLAR_ENTRY_X,CELLAR_FLOOR_Y+3.80,-19.5);
  const arch=cube("cellar-stair-arch",2.12,.28,.55,CELLAR_ENTRY_X,
    3.07,-12.75);
  arch.isPickable=false;
  // Secret door covers the structural opening. The portrait mesh is the
  // interaction target; this invisible collider is never ray-pickable.
  const barrier=cube("cellar-portrait-barrier",1.98,2.75,.22,
    CELLAR_ENTRY_X,1.38,-12.35);
  barrier.visibility=0;
  barrier.isPickable=false;
  // Attach the ramp torch to the actual right stair wall, not the air.
  createWallTorch(scene,{light:"cellar-torch-0",flame:"cellar-flame-0",
    bracket:"cellar-bracket-0",wallX:CELLAR_ENTRY_X+1.16-.175,
    wallZ:-15,flameY:.5,inwardX:-1,inwardZ:0,intensity:1.35,range:11});
  for(const [index,row] of [[1,5],[2,-4]] as const){
    createWallTorch(scene,{light:"cellar-torch-"+index,flame:"cellar-flame-"+index,
      bracket:"cellar-bracket-"+index,wallX:CELLAR_WALL_X-.2,wallZ:CELLAR_ORIGIN_Z+row,
      flameY:CELLAR_FLOOR_Y+2.8,inwardX:-1,inwardZ:0,intensity:1.7,range:11,
      support:{scope:"cellar",side:1,row}});
  }
}
