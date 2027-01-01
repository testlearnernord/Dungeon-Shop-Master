import type {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {aura,metal,Stonework} from "./arenaDressing.ts";
import {dragPose} from "./bodyDrag.ts";
import {liveExpeditionLayout} from "./dungeonLayout.ts";
import {createRoomStones} from "./dungeonMasonry.ts";
import {DUNGEON_WORLD_TILE_SIZE} from "./dungeonObservationOrientation.ts";
import {dungeonRoomArtPlan} from "./dungeonRoomArtPlan.ts";
import {createDungeonStairwayProp} from "./dungeonStairProps.ts";
import {dungeonFloorStairways} from "./dungeonStairways.ts";
import {DROP,IMPACT,ease,rescueBeat} from "./escapeJourney.ts";
import {aisle,scoreEffects,type EscapeContext,type EscapeStage,type EscapeStory} from "./escapeStage.ts";
import {createDungeonRoomArt} from "./ghoulCryptArt.ts";
import {shopFinish} from "./shopJoinery.ts";
import {SHOP_PORTAL_X} from "./shopPortal.ts";
import {createTettelVisual,type TettelVisual} from "./tettelVisual.ts";
import {createThresholdDoor,portalVeil} from "./thresholdDoor.ts";

/** The same ankle grip as a normal recovery, seen from the other end.
 * The player sees his heels, the floor and the worker pulling him. */
function draggedView(scene:Scene){
  const rig=new TransformNode("galvik-dragged",scene);
  const pants=metal(scene,"travel-wool","#45374b",.025);
  const boots=metal(scene,"travel-boots","#42261c",.12);
  const buckle=metal(scene,"travel-buckles","#c79758",.32);
  const legs=new Stonework(scene,"merchant-on-his-back");
  for(const s of [-1,1]){
    const x=s*.112;
    legs.drum(pants,x,1.07,0,.174,.93,.238,16);
    legs.drum(boots,x,.635,.003,.198,.065,.201,14);
    legs.drum(boots,x,.42,0,.155,.48,.198,10);
    for(const y of [.23,.58]){
      legs.drum(buckle,x,y,0,.184,.028,.19,10);
      legs.block(buckle,x,y,.083,.07,.057,.018);
    }
    legs.block(boots,x,.135,.021,.171,.16,.22);
    legs.block(boots,x,.089,.113,.168,.085,.103);
  }
  // Joined boot strap under the fingers and the near hem of the coat.
  legs.block(boots,0,.115,.084,.31,.043,.041);
  legs.block(boots,0,1.35,.04,.47,.35,.152);
  legs.block(buckle,0,1.22,.12,.43,.022,.016);
  legs.finish(rig);rig.setEnabled(false);
  return {
    pose(worker:TettelVisual,lens:FreeCamera,distance:number,t:number,reduced:boolean){
      worker.animate("move",t,distance,null,Infinity,0,0,null,true);
      const yaw=worker.root.rotation.y;
      const pose=dragPose(worker.dragGrip(),yaw,()=>0);
      rig.setEnabled(true);
      rig.position.copyFrom(pose.boots);rig.rotationQuaternion=pose.rotation;
      const bump=reduced?0:Math.sin(distance*16)*.013+Math.sin(distance*5)*.021;
      lens.position.copyFrom(pose.shoulders);
      lens.position.z-=Math.cos(yaw)*.24;
      lens.position.y=.39+bump;
      lens.rotation.set(-.235+bump*.51,yaw-.135,.115+bump);
    },
    dispose(){
      rig.dispose();
      for(const mat of [pants,boots,buckle])mat.dispose();
    },
  };
}

/** A second blink sees the real shop. Borrow the worker only for this draw,
 * preserving his real route, cargo, position and any active assignment. */
function shopGlimpse(context:EscapeContext){
  const {shop}=context;
  const lens=new FreeCamera("threshold-return",Vector3.Zero(),shop);
  lens.minZ=.025;lens.fov=1.03;
  const boots=draggedView(shop);
  return {
    render(t:number,reduced:boolean){
      const worker=context.employee(),root=worker.root;
      const pos=root.position.clone(),yaw=root.rotation.y,shown=root.isEnabled();
      const camera=shop.activeCamera;
      const hide=shop.meshes.filter(m=>m.isVisible&&
        (m.name==="employee-label-tettel"||m.name.startsWith("employee-cargo-tettel")||
         m.name.startsWith("npc-")&&m.name.endsWith("-label")));
      try{
        for(const m of hide)m.isVisible=false;
        root.setEnabled(true);
        const metres=(t-7.7)*1.23;
        root.position.set(SHOP_PORTAL_X,0,9.12-metres);root.rotation.y=Math.PI;
        boots.pose(worker,lens,metres+3.46,t,reduced);
        shop.activeCamera=lens;shop.render();
      }finally{
        shop.activeCamera=camera;
        root.position.copyFrom(pos);root.rotation.y=yaw;root.setEnabled(shown);
        for(const m of hide)m.isVisible=true;
      }
    },
    dispose(){lens.dispose();boots.dispose();},
  };
}

export function createTrapdoor(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp,surface}=stage;
  const {iron,wood,woodEdge,bronze,gold,stone,floor}=shopFinish(scene);
  const walk=aisle(lens,1.08,4.92);
  const heading=lens.rotation.clone();
  lens.position.y+=DROP;
  const hatch=new Stonework(scene,"hatch-frame");
  // There is an actual hole between the two landings.
  surface(0,DROP-.16,.19,4.8,.32,6.38);
  surface(0,DROP-.16,8.48,4.8,.32,3.8);
  surface(0,DROP+4.35,3.7,5,.36,13.4);
  surface(0,DROP+2,-2.8,5,4.5,.4);
  surface(0,DROP+2,10.15,5,4.5,.4);
  createThresholdDoor(scene,"bait",0,9.87).root.position.y+=DROP;
  const flaps=[-1,1].map(side=>{
    surface(side*2.37,DROP+2.03,3.7,.32,4.5,13.4);
    surface(side*1.95,DROP-.16,4.98,.9,.32,3.2);
    for(const z of [1.1,3.28,6.67,9.45]){
      hatch.block(woodEdge,side*2.07,DROP+2,z,.24,4.22,.28);
      hatch.block(bronze,side*2.07,DROP+.33,z,.29,.12,.33);
      hatch.block(bronze,side*2.07,DROP+3.57,z,.29,.13,.33);
      if(side===1)hatch.block(woodEdge,0,DROP+4.02,z,4.45,.31,.3);
    }
    const hinge=new TransformNode("hatch-hinge",scene);
    hinge.position.set(side*1.5,DROP,4.98);
    const leaf=new Stonework(scene,"trapdoor");
    for(let i=0;i<6;i++)leaf.block(wood,-side*(i+.5)*.25,-.08,0,.245,.16,3.18);
    for(const z of [-1.34,-.88,.88,1.34]){
      leaf.block(iron,-side*.75,.009,z,1.49,.045,.118);
      for(const offset of [.15,.6,1.31])leaf.drum(bronze,-side*offset,.043,z,.07,.027,.049);
    }
    leaf.block(gold,-side*1.45,.029,0,.026,.01,3.09);
    leaf.finish(hinge);
    return hinge;
  });
  hatch.finish();
  lamp(0,DROP+2.75,4.5,"#f7a453",2.4,6);
  lamp(0,DROP+1.4,8.7,"#b780ff",1.3,4);
  // Descent ends in the same authored entrance chamber and stair as LIVE.
  const layout=liveExpeditionLayout(context.state,1);
  const plan=dungeonRoomArtPlan(layout).find(p=>p.room.id==="pilot-entrance")!;
  const way=dungeonFloorStairways(layout)[0];
  const w=plan.room.width*DUNGEON_WORLD_TILE_SIZE,d=plan.room.height*DUNGEON_WORLD_TILE_SIZE;
  const z=4.98+d/2-1.08;
  const stones=createRoomStones(scene,floor).get(plan.theme)!;
  surface(0,-.17,z,w,.34,d,stones);
  for(const s of [-1,1]){
    surface(s*w/2,3.8,z,.41,7.6,d);
    surface(0,3.8,z+s*d/2,w,7.6,.41);
    // Surround the opening with stone, leaving the view up the shaft clear.
    surface(s*4.25,7.29,z,5.5,.29,d,stone);
  }
  surface(0,7.29,z+2,3,.29,d-4,stone);
  createDungeonRoomArt(scene,plan,new Vector3(0,0,z),0);
  const stair=createDungeonStairwayProp(scene,way,new Vector3(0,0,z));
  stair.scaling.setAll(1.82);
  // The spectator's small stair is now seen at eye level. Give its faces
  // the same masonry relief as the landing and keep the veil inside the lintel.
  for(const part of [stair,...stair.getChildMeshes()]){
    const mat=part.material as StandardMaterial;
    mat.diffuseTexture=stone.diffuseTexture;
    mat.bumpTexture=stone.bumpTexture;
    mat.specularColor.set(.075,.067,.05);
  }
  const veil=portalVeil(scene,0,z+1.24,2.77);
  const blue=lamp(0,2.4,z-.67,"#6aedff",2.7,7);
  for(const side of [-1,1]){
    aura(scene,side*2.23,1.54,z-.2,"#ffbd50",3.3,.51);
    lamp(side*2.8,2,z-3,"#ffae5d",1.7,7);
  }
  const porter=createTettelVisual(scene,"curse-rescue");
  let loaded=false;
  void porter.ready.then(()=>{loaded=true;});
  const boots=draggedView(scene);
  let blink:ReturnType<typeof shopGlimpse>|undefined;
  const sounds=scoreEffects(context.sfx,[[0,"portal-lock"],[.22,"rock-crumble"],[IMPACT,"curse-impact"],
    [4.1,"curse-drag"],[5.21,"curse-drag"],[6.39,"curse-drag"],[7.41,"light-kindled"],
    [8.14,"curse-drag"],[9.29,"curse-drag"],[10.45,"curse-drag"]]);
  return {
    castReady:()=>loaded,
    walk(){heading.copyFrom(lens.rotation);return walk.walk();},
    finish(t,reduced){
      const beat=rescueBeat(t);
      sounds(t);veil(t,1);blue.intensity=1.28+.21*Math.sin(t*4);
      const swing=ease(t,.05,.52)*1.53;
      flaps[0].rotation.z=-swing;flaps[1].rotation.z=swing;
      let caption="";
      if(t<IMPACT){
        const held=1-ease(t,0,.45);
        lens.position.set(walk.start.x*held,walk.start.y-beat.drop,walk.start.z);
        lens.rotation.set(heading.x*held+(reduced?.25*(1-held):beat.pitch),
          Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*held,reduced?0:-.42*ease(t,.6,IMPACT));
      }else if(t<4){
        lens.position.set(-.38,.22,4.94);lens.rotation.set(-.15,.075,reduced?0:.29);
        if(t>IMPACT+1.2)caption="Floor One. I know that stain.";
      }else if(!beat.shop){
        const distance=(t-4)*.95;
        porter.root.setEnabled(true);porter.root.position.set(-.3,0,6.46+distance);
        porter.root.rotation.y=0;
        boots.pose(porter,lens,distance,t,reduced);
        if(t>4.5)caption="Tettel? I’m still breathing.";
      }else{
        blink??=shopGlimpse(context);
        blink.render(t,reduced);
        if(t>8.34)caption="That’s the good pair of boots, you little bastard.";
      }
      return {...beat,caption,rendered:beat.shop};
    },
    dispose(){blink?.dispose();porter.dispose();boots.dispose();},
  };
}
