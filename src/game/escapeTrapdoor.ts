import type {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {aura,metal,Stonework} from "./arenaDressing.ts";
import {dragPose} from "./bodyDrag.ts";
import {liveExpeditionLayout,tileAt} from "./dungeonLayout.ts";
import {createRoomStones,shadeWallCrown} from "./dungeonMasonry.ts";
import {DUNGEON_WORLD_TILE_SIZE} from "./dungeonObservationOrientation.ts";
import {dungeonRoomArtPlan,dungeonPassageArtPlan} from "./dungeonRoomArtPlan.ts";
import {createDungeonStairwayProp} from "./dungeonStairProps.ts";
import {dungeonFloorStairways} from "./dungeonStairways.ts";
import {shaftFall} from "./escapeFlecks.ts";
import {DROP,RELEASE,IMPACT,ARRIVAL,GRIP,SHOP_BLINK,ease,rescueBeat} from "./escapeJourney.ts";
import {aisle,scoreEffects,type EscapeContext,type EscapeStage,type EscapeStory} from "./escapeStage.ts";
import {createDungeonRoomArt,createDungeonPassageArt} from "./ghoulCryptArt.ts";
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
        const metres=(t-SHOP_BLINK)*1.23;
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
  // The hole is open from the hinged leaves to the sanctuary ceiling.
  const ceiling=4.5,centre=4.98,shaft=new Stonework(scene,"lift-shaft");
  const ember=metal(scene,"hot-coals","#f99b36");
  ember.emissiveColor=new Color3(1,.32,.045);
  for(const side of [-1,1]){
    const h=DROP-ceiling;
    surface(side*1.72,ceiling+h/2,centre,.43,h,3.8);
    surface(0,ceiling+h/2,centre+side*1.8,3.06,h,.41);
    for(let i=0;i<10;i++){
      const y=DROP-2.85-i*3.65;
      shaft.block(iron,side*1.42,y,centre,.19,.18,3.2);
      shaft.block(iron,0,y,centre+side*1.51,2.7,.18,.19);
      shaft.block(bronze,side*1.3,y,centre+1.4,.24,.25,.26);
      shaft.block(ember,side*1.33,y+.16,centre,.095,.075,1.14);
      aura(scene,side*1.34,y+.16,centre,"#ff8338",2.4,.61);
      for(let j=0;j<5;j++){
        const link=shaft.ring(iron,side*1.22,y+j*.73,centre-1.11,.48,.081);
        link.scaling.y=1.86;link.rotation.y=j%2*Math.PI/2;
      }
    }
  }
  shaft.finish();
  const grit=shaftFall(scene,DROP,ceiling,centre,false);
  const fallLight=lamp(0,DROP-1,centre,"#f99247",1.58,4.2);

  // Use the viewer's tile size, one atlas per block, entrance decoration,
  // both actual exits and their passage fixtures, rather than a sealed box.
  const layout=liveExpeditionLayout(context.state,1);
  const plan=dungeonRoomArtPlan(layout).find(p=>p.room.id==="pilot-entrance")!;
  const way=dungeonFloorStairways(layout)[0],tile=DUNGEON_WORLD_TILE_SIZE;
  const z=centre+4.78;
  const world=(cell:{x:number;z:number})=>
    new Vector3((cell.x-way.x)*tile,0,z+(cell.z-way.z)*tile);
  const roomStone=createRoomStones(scene,floor).get(plan.theme)!;
  const prefab=(name:string,width:number,height:number,mat:typeof floor)=>{
    const mesh=MeshBuilder.CreateBox(name,{width,depth:width,height},scene);
    mesh.material=mat;mesh.position.y=-900;mesh.isPickable=false;
    return mesh;
  };
  const wall=prefab("catacomb-wall",tile-.025,ceiling,stone);
  shadeWallCrown(wall,1);
  const hall=prefab("catacomb-hall",tile,.10,roomStone);
  const path=prefab("catacomb-path",tile,.09,floor);
  const nearby=(x:number,z:number)=>Math.abs(x-way.x)<=8&&Math.abs(z-way.z)<=3;
  for(let dx=-8;dx<=8;dx++)for(let dz=-3;dz<=3;dz++){
    const x=way.x+dx,row=way.z+dz,type=tileAt(layout,x,row);
    const block=type==="wall"?wall:type==="room"?hall:path;
    if(block===wall&&Math.abs(dx)>3&&Math.abs(dz)>1)continue;
    const mesh=block.createInstance("catacomb-"+x+"-"+row);
    mesh.position.copyFrom(world({x,z:row}));mesh.position.y=block===wall?ceiling/2:-.05;
  }
  for(const detail of dungeonPassageArtPlan(layout))
    if(nearby(detail.cell.x,detail.cell.z))createDungeonPassageArt(scene,detail,world(detail.cell));
  createDungeonRoomArt(scene,plan,world(plan.room),0);
  for(const side of [-1,1])surface(11.5*side,ceiling+.14,z,20,.28,19);
  surface(0,ceiling+.14,centre-3.1,3,.28,3);
  surface(0,ceiling+.14,centre+8.1,3,.28,13);
  const stair=createDungeonStairwayProp(scene,way,world(way));
  stair.scaling.setAll(1.42);
  for(const part of [stair,...stair.getChildMeshes()]){
    const face=part.material as StandardMaterial;
    face.diffuseTexture=stone.diffuseTexture;face.bumpTexture=stone.bumpTexture;
    face.specularColor.set(.066,.06,.054);
    face.emissiveColor.scaleInPlace(.48);
  }
  const stairLift=(offset:number)=>ease(offset,-1.47,-1.05)*(.61+.36*ease(offset,-.79,.72));
  const veil=portalVeil(scene,0,z+.96,2);
  const blue=lamp(0,2.4,z-.67,"#6aedff",1,7);
  for(const side of [-1,1]){
    lamp(side*4.86,2.4,z-4.9,"#ffa252",2.15,8);
    lamp(side*7.9,1.97,z,side<0?"#22c1b2":"#fc5728",2.3,9);
  }
  const porter=createTettelVisual(scene,"curse-rescue");
  let loaded=false;
  void porter.ready.then(()=>{loaded=true;});
  const boots=draggedView(scene);
  let blink:ReturnType<typeof shopGlimpse>|undefined;
  let wind:ReturnType<typeof context.sfx.shaftWind>;
  const stopWind=()=>{wind?.stop();wind=undefined;};
  const sounds=scoreEffects(context.sfx,[[0,"portal-lock"],[.11,"rock-crumble"],
    [IMPACT-.045,"curse-impact"],[ARRIVAL-.46,"light-kindled"],
    [GRIP+.14,"curse-drag"],[GRIP+1.26,"curse-drag"],[GRIP+2.48,"curse-drag"],
    [SHOP_BLINK-.33,"light-kindled"],[SHOP_BLINK+.59,"curse-drag"],
    [SHOP_BLINK+1.75,"curse-drag"],[SHOP_BLINK+2.86,"curse-drag"]]);
  porter.root.setEnabled(false);
  return {
    castReady:()=>loaded,
    walk(){heading.copyFrom(lens.rotation);return walk.walk();},
    finish(t,reduced){
      const beat=rescueBeat(t);
      grit(t,beat.drop,reduced);
      if(t>=RELEASE&&t<IMPACT-.045){
        wind??=context.sfx.shaftWind();
        wind?.follow(beat.drop/(DROP+1.4));
      }else stopWind();
      sounds(t);veil(t,1);blue.intensity=.93+.14*Math.sin(t*4);
      fallLight.position.y=DROP-beat.drop;
      fallLight.intensity=(1-ease(beat.drop,DROP-8,DROP-4))*(1.55+.45*Math.sin(beat.drop*1.72));
      const swing=ease(t,.05,.52)*1.53;
      flaps[0].rotation.z=-swing;flaps[1].rotation.z=swing;
      let caption="";
      if(t<IMPACT){
        const held=1-ease(t,0,.45);
        lens.position.set(walk.start.x*held,walk.start.y-beat.drop,walk.start.z);
        lens.rotation.set(heading.x*held+(reduced?.25*(1-held):beat.pitch),
          Math.atan2(Math.sin(heading.y),Math.cos(heading.y))*held,reduced?0:-.42*ease(t,.6,IMPACT));
      }else if(t<GRIP){
        const arrival=ease(t,ARRIVAL-.12,GRIP-.52);
        lens.position.set(-.37,.19,centre-.12);
        lens.rotation.set(-.133-.21*arrival,-.47*(1-ease(t,IMPACT+3.11,ARRIVAL))+.076,reduced?0:.19);
        if(t>=ARRIVAL){
          porter.root.setEnabled(true);
          porter.root.position.set(-.3,stairLift(-.73-2.56*arrival),z-.73-2.56*arrival);
          porter.root.rotation.y=Math.PI*(1-ease(t,GRIP-1.02,GRIP-.25));
          porter.animate("move",t,arrival*2.56,null,Infinity,0,0,null,false);
          if(t>ARRIVAL+.32)caption="Oh, thank the gods. Tettel.";
        }else if(t>IMPACT+3.22)caption="Floor One. I know that stain.";
      }else if(!beat.shop){
        const distance=(t-GRIP)*.84;
        porter.root.setEnabled(true);porter.root.position.set(-.3,stairLift(distance-3.29),z-3.29+distance);
        porter.root.rotation.y=0;
        boots.pose(porter,lens,distance,t,reduced);
        if(t>GRIP+.5)caption="Tettel? I’m still breathing.";
      }else{
        blink??=shopGlimpse(context);
        blink.render(t,reduced);
        if(t>SHOP_BLINK+.6)caption="That’s the good pair of boots, you little bastard.";
      }
      return {...beat,caption,rendered:beat.shop};
    },
    dispose(){stopWind();blink?.dispose();porter.dispose();boots.dispose();},
  };
}
