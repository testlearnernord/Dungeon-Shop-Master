import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {metal,Stonework} from "./arenaDressing.ts";
import {chamberInlay} from "./chamberInlay.ts";
import {getDungeonSurfaces} from "./dungeonSurfaces.ts";
import type {DungeonPassageArtPlan,DungeonRoomArtPlan,DungeonRoomTheme} from "./dungeonRoomArtPlan.ts";
import type {DungeonRoomDecoration} from "./dungeonReplayScene.ts";

export const chamberPalette={
  hall:{trim:"#e6c894",field:"#344562",light:"#ffa252",core:"#ffdf9a"},
  crypt:{trim:"#81c6b6",field:"#263b3b",light:"#22c1b2",core:"#94fff3"},
  vault:{trim:"#f8c451",field:"#502849",light:"#ffb32a",core:"#fff2a1"},
  guardroom:{trim:"#d89c65",field:"#962b29",light:"#fc5728",core:"#ffac4f"},
  workshop:{trim:"#c28c63",field:"#394661",light:"#ff5d21",core:"#ff9a37"},
} as const satisfies Record<DungeonRoomTheme,object>;
const turn=Math.PI*2;

/** Names are shared within the current scene. The table owns the newly
 * allocated finishes and releases them on floor change. Its cave maps stay live. */
function finishes(scene:Scene,theme:DungeonRoomTheme){
  const paint=chamberPalette[theme],cave=getDungeonSurfaces(scene);
  function finish(id:string,colour:string,shine:number,glow=0,source?:StandardMaterial){
    const name="chamber-"+id;
    const existing=scene.getMaterialByName(name);
    if(existing instanceof StandardMaterial)return existing;
    const mat=metal(scene,name,colour,shine);
    mat.emissiveColor=mat.diffuseColor.scale(glow);
    if(source){
      mat.diffuseTexture=source.diffuseTexture;
      mat.bumpTexture=source.bumpTexture;
      mat.diffuseColor.scaleInPlace(1.48);
    }
    return mat;
  }
  return {
    stone:finish("wall-frame","#cabdab",.07,0,cave.stone),
    wood:finish("oak","#ac7650",.09,0,cave.wood),
    iron:finish("wrought-iron","#342d30",.29),
    trim:finish(theme+"-trim",paint.trim,.41,.13),
    field:finish(theme+"-field",paint.field,.06,.055),
    core:finish(theme+"-lamp",paint.core,.15,1.08),
  };
}
type Paint=ReturnType<typeof finishes>;

/** Lantern centred over a pier. Its cap, cage and bright core are opaque
 * and remain readable from the high map camera as well as a low orbit. */
function lantern(w:Stonework,m:Paint,y:number){
  w.drum(m.iron,0,y,0,.78,.23,.95,8);
  w.drum(m.trim,0,y+.13,0,1,.08,1,8);
  w.drum(m.core,0,y+.42,0,.62,.54,.49,8);
  for(let i=0;i<4;i++){
    const a=turn*i/4+turn/8;
    w.block(m.iron,Math.sin(a)*.328,y+.42,Math.cos(a)*.328,.07,.61,.07);
  }
  w.drum(m.trim,0,y+.75,0,.85,.16,.51,8);
  w.drum(m.core,0,y+.91,0,.34,.25,.04,6);
}

/** All corner work fits the 1.16 m square reserved by the room planner. */
function corner(w:Stonework,m:Paint,theme:DungeonRoomTheme,n:number){
  const {stone,wood,trim,field,core,iron}=m;
  switch(theme){
    case "hall":{
      // Alternating tall fluted shafts and shorter capitals preserve the view in.
      const h=n<2?1.67:2.55;
      w.block(stone,0,.21,0,1.12,.34,1.12);
      w.drum(trim,0,.44,0,1.09,.16,.84,8);
      w.drum(stone,0,.52+h/2,0,.76,h,.67,10);
      for(let i=0;i<6;i++){
        const a=i*turn/6;
        w.drum(stone,.337*Math.cos(a),.52+h/2,.337*Math.sin(a),.13,h,.11,5);
      }
      w.drum(trim,0,h+.52,0,.86,.14,1.01,8);
      w.block(stone,0,h+.68,0,1.08,.21,1.08);
      lantern(w,m,h+.87);
      break;
    }
    case "crypt":
      if(n%2){
        // Stepped funerary stele with an inset slit.
        w.block(stone,0,.2,0,1.06,.32,1.06);
        w.drum(stone,0,1.23,0,1.06,1.76,.66,4).rotation.y=turn/8;
        w.drum(trim,0,2.1,0,.78,.10,.78,4).rotation.y=turn/8;
        w.drum(core,0,2.39,0,.64,.52,.025,4).rotation.y=turn/8;
        for(const z of [-1,1])w.block(core,0,1.28,z*.316,.068,.88,.065);
      }else{
        w.block(stone,0,.2,0,1.06,.28,1.14);
        w.block(field,0,.54,0,.84,.42,1.02);
        w.block(trim,0,.77,0,.96,.08,1.1);
        w.block(stone,0,.89,0,1,.17,1.13);
        w.block(stone,0,1.1,.42,.9,.42,.21);
        w.block(core,0,.99,-.036,.14,.032,.55).rotation.y=turn/8;
        for(const x of [-.32,.32])w.drum(core,x,1.35,.42,.086,.2,.04,6);
      }
      break;
    case "vault":
      // Gilded lantern cages, deliberately distinct from a loot chest.
      w.drum(iron,0,.21,0,1.13,.32,.94,8);
      w.drum(trim,0,.43,0,1.1,.14,.89,8);
      w.drum(field,0,.85,0,.77,.77,.77,8);
      for(let i=0;i<6;i++){
        const a=turn*i/6;
        w.drum(trim,.39*Math.cos(a),.86,.39*Math.sin(a),.096,.77,.096,6);
      }
      w.drum(trim,0,1.24,0,.86,.15,1.12,8);
      lantern(w,m,1.4);
      break;
    case "guardroom":
      w.drum(wood,0,.31,0,.8,.54,1,12);
      w.drum(wood,0,.84,0,1,.52,.82,12);
      for(const y of [.23,.96])w.drum(iron,0,y,0,.97,.105,.97,12);
      if(n%2)lantern(w,m,1.2);
      else{
        w.drum(trim,0,1.23,0,.11,.44,.11,8);
        w.drum(field,0,1.45,0,1.08,.11,.96,10);
        w.drum(trim,0,1.53,0,.42,.12,.19,8);
        for(let i=0;i<8;i++){
          const a=i*turn/8;
          w.drum(trim,.41*Math.cos(a),1.51,.41*Math.sin(a),.072,.035,.072,5);
        }
      }
      break;
    case "workshop":
      w.block(stone,0,.23,0,1.11,.36,1.11);
      w.block(iron,0,.81,0,.92,.84,.92);
      for(const y of [.54,1.17])w.block(trim,0,y,0,1.02,.105,1.02);
      for(const x of [-.23,0,.23])for(const z of [-.47,.47])
        w.block(core,x,.86,z,.103,.38,.025);
      w.drum(iron,0,1.44,0,1.07,.42,.62,8);
      for(const x of [-.21,.21]){
        const y=x<0?2.75:2.29;
        w.drum(iron,x,(y+1.53)/2,0,.36,y-1.53,.36,8);
        w.drum(trim,x,y,0,.43,.14,.43,8);
        w.drum(core,x,y+.074,0,.28,.018,.28,8);
      }
  }
}

/** Local +Z points into a solid wall. No part spans a doorway. */
function niche(w:Stonework,m:Paint,theme:DungeonRoomTheme){
  const {stone,iron,field,trim,core}=m;
  w.block(iron,0,1.17,.09,1.73,2.28,.19);
  for(const x of [-.9,.9]){
    w.block(stone,x,1.19,0,.28,2.28,.36);
    w.block(trim,x,2.24,0,.39,.17,.4);
    w.block(stone,x,.26,0,.43,.42,.42);
  }
  // Individually cut voussoirs follow a half arch.
  for(let i=0;i<9;i++){
    const angle=(i+.5)*Math.PI/9;
    w.block(i===4?trim:stone,Math.cos(angle)*.9,2.32+Math.sin(angle)*.9,0,
      .33,i===4?.5:.31,.37).rotation.z=angle-Math.PI/2;
  }
  w.block(field,0,1.59,-.035,1.15,1.97,.085);
  if(theme==="crypt"){
    for(const x of [-.34,0,.34]){
      w.block(core,x,1.62,-.09,.112,x===0?1.48:1.04,.05);
      w.block(trim,x,.74,-.13,.26,.18,.18);
    }
  }else if(theme==="workshop"){
    w.block(core,0,1.41,-.09,.89,.76,.045);
    for(let i=-2;i<=2;i++)w.block(iron,i*.18,1.4,-.131,.079,.94,.06);
    w.block(trim,0,1.86,-.11,1.1,.13,.16);
  }else{
    for(const x of [-.51,.51])w.block(trim,x,1.59,-.087,.041,1.95,.043);
    w.block(trim,0,2.58,-.106,1.42,.09,.13);
    if(theme==="guardroom"){
      for(const y of [1.32,1.77])for(const side of [-1,1])
        w.block(trim,side*.206,y,-.101,.51,.092,.04).rotation.z=-side*.56;
    }else if(theme==="hall"){
      for(const angle of [0,Math.PI/2,Math.PI/4,-Math.PI/4])
        w.block(trim,0,1.65,-.102,.088,.88,.043).rotation.z=angle;
    }else{
      w.drum(trim,0,1.64,-.123,.88,.088,.88,12).rotation.x=Math.PI/2;
      w.drum(iron,0,1.64,-.17,.68,.038,.68,12).rotation.x=Math.PI/2;
      w.block(trim,0,1.64,-.2,.31,.31,.054).rotation.z=Math.PI/4;
    }
  }
  w.block(stone,0,.4,0,1.6,.25,.39);
  w.drum(core,0,2.87,-.085,.27,.54,.025,6);
}

function artRoot(scene:Scene,id:string,world:Vector3){
  const root=new Mesh(id,scene);
  root.position.copyFrom(world);
  root.isPickable=false;root.checkCollisions=false;
  return root;
}

/** Batch by finish within one fog cell. Each piece moves with the same
 * miniature root on the table and can be hidden separately in the viewer. */
export function createDungeonRoomArt(scene:Scene,plan:DungeonRoomArtPlan,world:Vector3,
  floorTop=.05,miniature=false):DungeonRoomDecoration{
  const {room,theme,anchors,wallDetails}=plan;
  const id="dungeon-room-art-"+room.id;
  const root=artRoot(scene,id,world);
  root.metadata={dungeonRoomArt:true,roomId:room.id,roomTheme:theme};
  const paint=chamberPalette[theme],m=finishes(scene,theme);
  const reveal=chamberInlay(root,plan,paint.trim,paint.light,floorTop+.017);
  const groups:{node:TransformNode;cell:{x:number;z:number}}[]=[];
  function mount(name:string,p:(typeof anchors)[number]|(typeof wallDetails)[number],
    yaw:number,draw:(work:Stonework)=>void){
    const node=new TransformNode(id+"-"+name,scene);
    node.parent=root;node.position.set(p.x,floorTop-.05,p.z);node.rotation.y=yaw;
    node.metadata={roomArtCell:p.cell};
    const work=new Stonework(scene,node.name);
    draw(work);work.finish(node);
    groups.push({node,cell:p.cell});
  }
  for(const p of anchors)
    mount("pier-"+p.corner,p,p.corner<2?Math.PI:0,w=>corner(w,m,theme,p.corner));
  for(const [i,p] of wallDetails.entries())
    mount("arcade-"+i,p,Math.atan2(p.dx,p.dz),w=>niche(w,m,theme));

  // The mapped falloff lights the floor uniformly across GPU light limits.
  // Limit specular highlights to the same chamber, never across a wall.
  const lamp=wallDetails[0]??anchors[0];
  let light:PointLight|undefined;
  if(lamp&&!miniature){
    light=new PointLight("dungeon-torchlight-"+room.id,
      new Vector3(world.x+lamp.x*.72,2.85,world.z+lamp.z*.72),scene);
    light.diffuse=Color3.FromHexString(paint.light);
    light.specular=light.diffuse.scale(.46);
    light.intensity=2.15;light.range=13;
    light.includedOnlyMeshes=root.getChildMeshes();
  }
  return {x:room.x,z:room.z,mesh:root,light,
    revealCells(known,width){
      reveal(known);
      for(const {node,cell} of groups)node.setEnabled(!known||known.has(cell.z*width+cell.x));
    },
  };
}

/** Lanterns on actual corridor wall faces. Leave the passage clear. */
export function createDungeonPassageArt(scene:Scene,plan:DungeonPassageArtPlan,world:Vector3):DungeonRoomDecoration{
  const {cell,dx,dz,doorway}=plan;
  const id="dungeon-passage-art-"+cell.x+"-"+cell.z;
  const root=artRoot(scene,id,world);
  root.metadata={dungeonPassageArt:true,roomId:id,roomTheme:doorway?"threshold":"passage"};
  const bracket=new TransformNode(id+"-bracket",scene);
  bracket.parent=root;bracket.position.set(dx*1.04,0,dz*1.04);
  bracket.rotation.y=Math.atan2(dx,dz);
  const w=new Stonework(scene,id),m=finishes(scene,"hall");
  if(doorway){
    w.block(m.stone,0,1.35,.04,.68,2.6,.3);
    w.block(m.stone,0,.24,.01,.89,.41,.38);
    w.block(m.trim,0,2.57,.013,.87,.16,.37);
    w.block(m.stone,0,2.78,0,.99,.25,.41);
  }
  w.block(m.iron,0,1.78,-.083,.4,.94,.18);
  w.drum(m.trim,0,1.62,-.25,.25,.27,.54,8);
  w.drum(m.core,0,1.98,-.25,.38,.48,.31,8);
  w.drum(m.trim,0,2.27,-.25,.57,.17,.13,8);
  w.finish(bracket);
  return {x:cell.x,z:cell.z,mesh:root};
}
