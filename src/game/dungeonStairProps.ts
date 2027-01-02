import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Scene} from "@babylonjs/core/scene";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {EXIT_STEPS,exitStairSurface,type DungeonStairway} from "./dungeonStairways.ts";
import {getDungeonSurfaces} from "./dungeonSurfaces.ts";

const material=(scene:Scene,name:string,hex:string,glow=0)=>{
  const m=new StandardMaterial(name,scene);
  m.diffuseColor=Color3.FromHexString(hex);
  if(glow)m.emissiveColor=m.diffuseColor.scale(glow);
  return m;
};
export function createDungeonStairwayProp(
  scene:Scene,way:DungeonStairway,world:Vector3,
):Mesh{
  const prefix="dungeon-"+way.kind+"-stair-"+way.id;
  const exit=way.kind==="exit";
  const root=MeshBuilder.CreateBox(prefix,exit?
    {width:1.85,depth:1.86,height:.1}:{width:1.84,depth:1.65,height:.2},scene);
  root.position.set(world.x,exit?0:.16,world.z);
  root.material=material(scene,prefix+"-slate","#393e3d");
  root.metadata={dungeonStairwayId:way.id,visualKind:"3d-stairway",
    destinationFloor:way.destinationFloor,kind:way.kind,
    label:way.label,gridX:way.x,gridZ:way.z};
  root.checkCollisions=false;
  const make=(id:string,w:number,h:number,d:number,
    x:number,y:number,z:number,mat:StandardMaterial)=>{
    const p=MeshBuilder.CreateBox(prefix+"-"+id,{width:w,height:h,depth:d},scene);
    p.parent=root;p.position.set(x,y,z);p.material=mat;
    p.metadata=root.metadata;p.checkCollisions=false;
    p.isPickable=true;
  };
  const stone=material(scene,prefix+"-stone","#71685a");
  const trim=material(scene,prefix+"-trim",
    way.kind==="sealed"?"#ac5349":way.kind==="descend"?"#c19a55":"#65ad9d",.29);
  if(exit){
    const {first,run,count,base,end}=EXIT_STEPS;
    const slate=getDungeonSurfaces(scene).stone;
    for(let i=0;i<count;i++){
      const front=first+i*run,depth=i===count-1?end-front:run;
      const h=exitStairSurface(front)-base;
      make("step-"+i,1.77,h,depth,0,base+h/2,front+depth/2,slate);
    }
    const crown=exitStairSurface(end)+2.16;
    for(const side of [-1,1]){
      const x=.94*side;
      make(side<0?"post-left":"post-right",.23,crown,.34,x,crown/2,.83,slate);
      make("capital-"+side,.34,.18,.42,x,crown-.09,.83,stone);
      make("band-"+side,.26,.07,.37,x,crown-.33,.83,trim);
    }
    make("lintel",2.28,.24,.46,0,crown+.12,.83,trim);
    return root;
  }
  for(let i=0;i<4;i++){
    const height=way.kind==="descend"?.10+.05*i:.28+.10*i;
    make("step-"+i,1.35,height,.39,0,height/2+.08,-.57+i*.39,stone);
  }
  // Arch and illuminated lintel identify the connection at default
  // bird's-eye zoom. No fake door collision/teleport physics is created.
  make("post-left",.21,1.25,.27,-.75,.67,.53,stone);
  make("post-right",.21,1.25,.27,.75,.67,.53,stone);
  make("lintel",1.7,.22,.34,0,1.34,.53,trim);
  if(way.kind==="sealed"){
    make("sealed-gate",1.36,.98,.11,0,.55,.54,trim);
  }else{
    make("threshold",1.48,.10,.25,0,.16,.72,trim);
  }
  return root;
}
