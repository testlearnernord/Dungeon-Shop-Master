import {prologueShop} from "./prologueShop.ts";
import type {Scene} from "@babylonjs/core/scene";
import type {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import type {prologueFrame} from "./galvikPrologue.ts";
import type {CellarTableVisuals} from "./cellarTableVisuals.ts";
import type {HqHeroPresentationScene,HqPresentationIdentity} from "./hqHeroPresentation.ts";
import type {TettelVisual} from "./tettelVisual.ts";
import {createHeroVisual,setHeroVisualEquipment} from "./heroVisual.ts";
import {createDungeonGhoulVisual} from "./dungeonGhoulVisual.ts";
import {createBodyDrag} from "./bodyDrag.ts";
import {dungeonTileWorldCenter} from "./dungeonObservationOrientation.ts";
import {createDungeonFeaturePalette,createReadableDungeonTrap} from "./dungeonFeatureProps.ts";
import {getDungeonSurfaces} from "./dungeonSurfaces.ts";
import {shadeWallCrown} from "./dungeonMasonry.ts";
import {spawnTerrainEffect} from "./terrainFx.ts";

const span=(t:number,a:number,b:number)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
const ease=(t:number)=>t*t*(3-2*t);
type Action="shop.conversation"|"shop.checkout.paid"|"hero.walk"|"hero.idle"|"combat.defend.parry"|"combat.death";

function cast(scene:Scene,hq:HqHeroPresentationScene|undefined,name:string){
  const id="prologue-"+name;
  const identity:HqPresentationIdentity={id,name,role:name==="Alric"?"tank":"DPS",
    equipment:{weapon:"Iron Sword",armor:"Leather Vest"}};
  const root=new TransformNode(id,scene);
  root.setEnabled(false);
  const legacy=createHeroVisual(scene,identity,id);
  legacy.root.parent=root;
  legacy.root.rotation.y=Math.PI;
  const request=hq?.create(identity,id+"-hq","scaled");
  const unarmed={...identity.equipment,weapon:null};
  return {
    root,
    get loading(){return request?.state.status==="loading";},
    pose(action:Action,progress:number,handsFree=false,dialogue?:{speaker:string;speechTime:number;time:number}){
      const equipment=handsFree?unarmed:identity.equipment;
      if(request?.state.status==="ready"){
        const anchor=request.state.actor.anchor;
        anchor.parent=root;
        request.setOccupiedHands(handsFree?["Left","Right"]:[]);
        if(request.pose(action,progress,0,1,undefined,dialogue?{time:dialogue.time,speech:dialogue.speaker==="Alric"?"speaker":"silent",speechTime:dialogue.speechTime}:undefined).status==="selected"){
          legacy.root.setEnabled(false);
          return;
        }
      }
      legacy.root.setEnabled(true);
      setHeroVisualEquipment(legacy,equipment);
      const fall=action==="combat.death"?ease(progress):0;
      const stride=action==="hero.walk"?Math.sin(progress*2*Math.PI)*.52:0;
      legacy.root.rotation.x=fall*Math.PI/2;
      legacy.root.position.y=fall*.18;
      legacy.legs[0].rotation.x=stride;legacy.legs[1].rotation.x=-stride;
      legacy.arms[0].rotation.x=action==="combat.defend.parry"?1.5:-stride;
      legacy.arms[1].rotation.x=handsFree?0:.65+stride;
    },
    dispose(){request?.dispose();root.dispose(false,true);},
  };
}

/** A vignette inside the real Floor 01 room. All actions are sampled from
 * narration time. No campaign hero, terrain command, RNG or combat tick. */
export function createPrologueAction(scene:Scene,worker:TettelVisual,hq?:HqHeroPresentationScene){
  const shop=prologueShop(scene,worker);
  const stage=new TransformNode("prologue-crypt",scene);
  stage.setEnabled(false);
  const debtor=cast(scene,hq,"Alric"),survivor=cast(scene,hq,"Bram");
  const ghoul=createDungeonGhoulVisual(scene,"prologue");
  // The cutaway exaggerates height for readability from the shop.
  // Counter that stretch before rotating the skinned actors in a close shot.
  const figures=new TransformNode("prologue-figures",scene);
  figures.parent=stage;
  ghoul.root.parent=figures;
  const paint=createDungeonFeaturePalette(scene);
  const trap=createReadableDungeonTrap(scene,{id:"prologue",kind:"trap",subtype:"spikes",x:6,z:8},
    new Vector3(2.5,0,0),paint);
  trap.parent=stage;
  const spikes=trap.getChildMeshes().filter(mesh=>mesh.name.startsWith("trap-spike-"));
  const wall=MeshBuilder.CreateBox("prologue-wall",{size:2.5},scene);
  wall.parent=stage;wall.material=getDungeonSurfaces(scene).stone;
  shadeWallCrown(wall,1);
  const drag=createBodyDrag(()=>0);
  let waitUntil=0;
  let burst:ReturnType<typeof spawnTerrainEffect>|undefined,last=83.62;
  return {
    sample(clock:number,f:ReturnType<typeof prologueFrame>,lens:FreeCamera,table:CellarTableVisuals["filmStage"]){
      lens.maxZ=80;
      shop.pose(clock,f,lens);
      const customer=f.id==="threshold"||f.id==="shop"||f.id==="glass"||f.id==="credit";
      // Fight and wall use their original animation markers in local time.
      const t=clock-(f.id==="trap"?1.31:f.id==="wall"?1.89:0);
      const approach=f.id==="table",fight=f.id==="trap",rescue=f.id==="wall",haul=f.id==="tettel";
      // Hold the cut for slow downloads. A failed asset or a stalled
      // request must still allow captions, fallback geometry and Skip.
      const pending=(customer&&debtor.loading)||(fight||rescue)&&(!table||ghoul.root.metadata.tripoStatus==="loading"||
        (fight?debtor:survivor).loading);
      if(!pending)waitUntil=0;
      else if(!waitUntil)waitUntil=performance.now()+5000;
      if(pending&&performance.now()<waitUntil)return false;
      stage.setEnabled(!!table&&(approach||fight||rescue));
      debtor.root.setEnabled(customer||haul||(approach||fight)&&!!table);
      survivor.root.setEnabled(rescue&&!!table);
      if(customer){
        const door=f.id==="threshold";
        const step=ease(span(t,8,9.34));
        debtor.root.parent=null;
        debtor.root.rotationQuaternion=null;
        if(door){
          debtor.root.position.set(-4+.72*step,0,11.86-.86*step);
          debtor.root.rotation.y=Math.PI+.48*step;
        }else{
          debtor.root.position.set(-3.28,0,-4.58);
          debtor.root.rotation.y=-Math.PI/2;
        }
        const talking=f.speaker==="Alric",passing=t>=25.52&&t<26.91;
        const startled=t>=21.8&&t<23.7;
        debtor.pose(door&&step<1?"hero.walk":startled?"combat.defend.parry":passing?"shop.checkout.paid":talking?"shop.conversation":"hero.idle",
          startled?span(t,21.8,23.7):passing?(t-25.52)/1.39:door&&step<1?step:(t*.47)%1,!startled,{...f,time:t});
      }
      if(haul){
        const distance=7.2*ease(f.phase);
        worker.root.setEnabled(true);
        worker.root.position.set(-4,0,4.6-distance);
        worker.root.rotation.y=Math.PI;
        worker.animate("move",t,distance,null,Infinity,0,0,null,true);
        const pose=drag.sample(worker,debtor.root);
        debtor.root.parent=null;
        debtor.root.position.copyFrom(pose.boots);
        debtor.root.rotationQuaternion=pose.rotation;
        debtor.pose("hero.idle",.25,true);
      }
      if(!table||(!approach&&!fight&&!rescue))return true;
      stage.parent=table.root;
      const at=dungeonTileWorldCenter(table.layout,table.room);
      stage.position.set(at.x,0,at.z);
      const world=stage.computeWorldMatrix(true);
      // This close to the table the whole crypt fits inside half a
      // metre. Cull the cellar behind it and retain precision on the plate.
      if(!approach){
        lens.maxZ=.52;
        lens.position.copyFrom(Vector3.TransformCoordinates(new Vector3(f.x,f.y,f.z),world));
        lens.setTarget(Vector3.TransformCoordinates(new Vector3(f.aimX,f.aimY,f.aimZ),world));
      }
      const {x,y,z}=table.root.scaling;
      const scale=.027;
      figures.scaling.set(scale/x,scale/y,scale/z);
      const step=x/scale;
      ghoul.root.setEnabled(ghoul.root.metadata.tripoStatus==="ready");
      trap.setEnabled(approach||fight);
      wall.setEnabled(rescue&&t>=83.62);
      if(approach||fight){
        const retreat=span(t,57.56,60.87);
        debtor.root.parent=figures;debtor.root.rotationQuaternion=null;
        debtor.root.position.set((-1.85+4.35*retreat)*step,.28*span(t,60.18,60.66),0);
        debtor.root.rotation.y=-Math.PI/2;
        if(approach){
          // The two miniatures already occupy the same tiles when the
          // cut takes us down to their height.
          const entry=span(t,50.32,55.15);
          debtor.root.position.z=-2.3*(1-entry)*z/scale;
          debtor.root.rotation.y*=ease(span(entry,.73,1));
          debtor.pose(entry<1?"hero.walk":"hero.idle",(t*.98)%1);
        }else if(t<56.8)debtor.pose("hero.idle",t%1);
        else if(t<57.56)debtor.pose("combat.defend.parry",span(t,56.8,57.56));
        else if(t<60.91)debtor.pose("hero.walk",1-(retreat*3.7)%1);
        else debtor.pose("combat.death",span(t,60.91,62.12));
        ghoul.root.position.set((-5.4+1.6*span(t,54.9,57.28)+3.6*span(t,58.4,61.74))*step,0,.22);
        ghoul.root.rotation.y=Math.PI/2;
        if(approach)ghoul.animate("idle",t);
        else if(t<56.66)ghoul.animate("move",Math.max(0,t-54.9));
        else if(t<57.28)ghoul.animate("windup",t-56.66);
        else if(t<57.61)ghoul.animate("strike",t-57.28);
        else if(t<58.33)ghoul.animate("recover",t-57.61);
        else ghoul.animate(t<61.74?"move":"idle",t-58.33);
        // Leave the teeth half extended after Alric falls. Even if
        // a slow frame misses the thrust, its consequence stays legible.
        const extension=.05+3.1*span(t,60.86,60.98)*(1-.53*span(t,61.5,62.14));
        for(const spike of spikes){spike.scaling.y=extension;spike.position.y=.095+.215*extension;}
      }else{
        const entry=span(t,77.88,80.8),escape=span(t,85.47,90.16);
        survivor.root.parent=figures;
        survivor.root.position.set(-5*escape*step,0,-3.55*(1-entry)*z/scale);
        survivor.root.rotation.y=Math.PI/2*ease(span(t,80.5,81.4))-Math.PI*ease(span(t,84.6,85.64));
        survivor.pose(entry<1||escape>0?"hero.walk":"hero.idle",(t*1.14)%1);
        ghoul.root.position.set((6-1.45*span(t,79.8,83.8))*step,0,.1);
        ghoul.root.rotation.y=-Math.PI/2;
        ghoul.animate(t<83.8?"move":"idle",t);
        wall.scaling.y=Math.max(.001,ease(span(t,83.62,84.57)));
        wall.position.set(2.5,1.25*wall.scaling.y,0);
        if(t>=83.62&&t<84.67&&!burst)
          burst=spawnTerrainEffect(scene,new Vector3(2.5,0,0),2.5,2.5,"wall-raise",stage);
        if(burst&&!burst.update(t-last)){burst.dispose();burst=undefined;}
        if(t>=83.62)last=t;
      }
      return true;
    },
    dispose(){
      shop.dispose();burst?.dispose();debtor.dispose();survivor.dispose();ghoul.dispose();stage.dispose();
      for(const material of Object.values(paint))material.dispose();
    },
  };
}
