import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import type {DungeonRoomArtPlan} from "./dungeonRoomArtPlan.ts";
import type {DungeonRoomDecoration} from "./dungeonReplayScene.ts";
import {getDungeonSurfaces} from "./dungeonSurfaces.ts";

/** Authored template dressing restricted to existing room-wall anchors.
 * The cinematic viewer and the physical world still use the same grid. */
export function createTerrainBiomeRoomArt(scene:Scene,plan:DungeonRoomArtPlan,world:Vector3,floor:2|3):DungeonRoomDecoration{
 const root=new TransformNode("biome-room-"+plan.room.id,scene);root.position.copyFrom(world);
 const groups:{node:TransformNode;cell:{x:number;z:number}}[]=[];
 const cave=getDungeonSurfaces(scene),stone=cave.stone;
 const material=(name:string,hex:string,metallic=false)=>{
   const old=scene.getMaterialByName(name);if(old instanceof StandardMaterial)return old;
   const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(hex);
   m.specularColor=metallic?new Color3(.37,.33,.23):new Color3(.03,.04,.04);return m;
 };
 const wet=material("cistern-wet-stone","#4e6664"),bronze=material("biome-aged-bronze","#69543a",true);
 const moss=material("cistern-moss","#2c4a34"),iron=material("gallery-aged-iron","#3d393b",true);
 const mount=(name:string,anchor:(typeof plan.anchors)[number]|(typeof plan.wallDetails)[number])=>{
   const node=new TransformNode("biome-"+name+"-"+plan.room.id,scene);
   node.parent=root;node.position.set(anchor.x,.05,anchor.z);groups.push({node,cell:anchor.cell});return node;
 };
 for(const a of plan.anchors){
   const node=mount("pier-"+a.corner,a),n=plan.room.id+"-"+a.corner;
   const block=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat:StandardMaterial)=>{
     const mesh=MeshBuilder.CreateBox(name+n,{width:w,height:h,depth:d},scene);mesh.parent=node;
     mesh.position.set(x,y,z);mesh.material=mat;mesh.isPickable=false;
     return mesh;
   };
   const drum=(name:string,y:number,d:number,h:number,mat:StandardMaterial)=>{
     const mesh=MeshBuilder.CreateCylinder(name+n,{diameter:d,height:h,tessellation:12},scene);
     mesh.parent=node;mesh.position.y=y;mesh.material=mat;mesh.isPickable=false;return mesh;
   };
   if(floor===2){
     const height=plan.room.id==="spillway"?2.7:plan.room.id==="cistern"?3.2:plan.room.id==="pump-house"?2.3:plan.room.id==="sunken-vault"?1.2:1.55;
     block("waterline-plinth",0,.17,0,1.08,.34,1.08,wet);
     drum("weathered-pier",.34+height/2,.68,height,stone);
     drum("bronze-watermark",.55,.76,.10,bronze);
     drum("waterline-moss",.39,.81,.19,moss);
     block("eroded-capital",0,height+.49,0,.92,.28,.92,wet);
     if(plan.room.id==="pump-house"||plan.room.id==="spillway"||plan.room.id==="ford")for(let i=0;i<5;i++){
       const link=MeshBuilder.CreateTorus("sluice-chain"+n+i,{diameter:.27,thickness:.045,tessellation:12},scene);
       link.parent=node;link.position.set(.35,height+.25-i*.20,0);link.rotation.z=i%2?Math.PI/2:0;link.material=iron;link.isPickable=false;
     }
   }else{
     // Tall paired shafts and funerary pillars, no permanently glowing floor paint.
     block("gothic-plinth",0,.2,0,.92,.4,.92,stone);
     drum("gallery-shaft",1.82,.54,2.85,stone);
     for(const side of [-1,1])block("gothic-buttress",side*.24,1.5,0,.19,2.25,.4,stone);
     drum("gallery-collar",2.9,.70,.18,bronze);
     drum("gallery-capital",3.28,.92,.32,stone);
     const id=plan.room.id;
     if(id==="whispering-crypt"||id==="black-sanctum"){
       block("funerary-relief",0,1.28,-.35,.42,1.50,.12,iron);
       block("funerary-lintel",0,2.01,-.40,.73,.11,.14,bronze);
     }else if(id==="watchers-hall"){
       drum("watcher-sentinel-base",.47,.85,.30,iron);
       block("watcher-shield",0,1.45,-.43,.57,.88,.12,bronze);
     }else if(id==="candle-chapel"){
       for(const off of [-.30,0,.30]){
         block("chapel-candle-stem",off,.62,-.43,.11,.6+Math.abs(off),.11,bronze);
         block("chapel-candle-wax",off,1.03,-.43,.12,.23,.12,material("gallery-old-wax","#c5b99c"));
       }
     }else if(id!=="blind-gallery")block("lantern-bracket",0,2.08,-.32,.36,.25,.25,bronze);
   }
 }
 // Small wall-bound grates and gothic ribs; don't occupy stairs/sites.
 for(const [i,a] of plan.wallDetails.entries()){
   const node=mount("wall-"+i,a);node.rotation.y=Math.atan2(a.dx,a.dz);
   const count=floor===2?6:5;
   for(let j=0;j<count;j++){
     const m=MeshBuilder.CreateBox("biome-rib-"+plan.room.id+"-"+i+"-"+j,{width:floor===2?.085:.13,height:floor===2?1.12:2.4,depth:.11},scene);
     m.parent=node;m.position.set((j-(count-1)/2)*.17,floor===2?.68:1.38,0);
     m.material=floor===2?bronze:stone;m.isPickable=false;
   }
 }
 // The existing fog renderer expects an AbstractMesh root; a tiny disabled-
 // collision shell gives it an actual render ownership point.
 const shell=MeshBuilder.CreateBox("biome-shell-"+plan.room.id,{size:.01},scene);
 shell.position.copyFrom(world);shell.isPickable=false;shell.visibility=0;
 root.parent=shell;root.position.setAll(0);
 return {x:plan.room.x,z:plan.room.z,mesh:shell,revealCells(known,width){
   for(const g of groups)g.node.setEnabled(!known||known.has(g.cell.z*width+g.cell.x));
 }};
}
