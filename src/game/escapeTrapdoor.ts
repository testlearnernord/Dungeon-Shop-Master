import {thresholdLines} from "./escapeDialogue.ts";
import {createGalvikBody} from "./galvikBody.ts";
import {employeeFloorY} from "./employeeNavigation.ts";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {aura,metal,Stonework} from "./arenaDressing.ts";
import {dragPose,DRAG_LENGTH} from "./bodyDrag.ts";
import {liveExpeditionLayout,tileAt} from "./dungeonLayout.ts";
import {dungeonTileSources,WALL_HEIGHT} from "./dungeonMasonry.ts";
import {DUNGEON_WORLD_TILE_SIZE} from "./dungeonObservationOrientation.ts";
import {dungeonPassageArtPlan} from "./dungeonRoomArtPlan.ts";
import {createDungeonStairwayProp} from "./dungeonStairProps.ts";
import {dungeonFloorStairways,exitStairSurface,exitTreadTop} from "./dungeonStairways.ts";
import {shaftDescent} from "./escapeFlecks.ts";
import {DROP,hatchFall,IMPACT,ARRIVAL,GRIP,SHOP_BLINK,ease,rescueBeat} from "./escapeJourney.ts";
import {aisle,scoreEffects,type EscapeContext,type EscapeStage,type EscapeStory} from "./escapeStage.ts";
import {createDungeonRoomArt,createDungeonPassageArt} from "./ghoulCryptArt.ts";
import {shopFinish} from "./shopJoinery.ts";
import {SHOP_PORTAL_X} from "./shopPortal.ts";
import {createTettelVisual,type TettelVisual} from "./tettelVisual.ts";
import {createThresholdDoor,portalVeil} from "./thresholdDoor.ts";

/** The same ankle grip as a normal recovery, seen from the other end.
 * The player sees his heels, the floor and the worker pulling him. */
function draggedView(scene:Scene,ground:(z:number)=>number,footing=ground){
  const actor=createGalvikBody(scene,"galvik-dragged"),rig=actor.root;
  rig.setEnabled(false);
  return {
    get settled(){return actor.settled;},
    hide(){rig.setEnabled(false);},
    pose(worker:TettelVisual,lens:FreeCamera,distance:number,t:number,reduced:boolean){
      worker.animate("move",t,distance,null,Infinity,0,0,null,true);
      worker.standOn(footing);
      const yaw=worker.root.rotation.y;
      // Allow the bulk of Galvik's coat under his shoulder blades.
      const pose=dragPose(worker.dragGrip(),yaw,z=>ground(z)+.045);
      rig.setEnabled(true);
      rig.position.copyFrom(pose.boots);rig.rotationQuaternion=pose.rotation;
      actor.pose({resting:true,dragged:true});
      const bump=reduced?0:Math.sin(distance*16)*.013+Math.sin(distance*5)*.021;
      lens.position.copyFrom(pose.shoulders);
      lens.position.z-=Math.cos(yaw)*.24;
      lens.position.y=Math.max(lens.position.y+.2,ground(lens.position.z)+.37)+bump;
      const slope=Math.atan2(ground(pose.boots.z)-ground(pose.shoulders.z),DRAG_LENGTH);
      lens.rotation.set(-.235-slope*.78+bump*.51,yaw-.135,.115+bump);
    },
    dispose:actor.dispose,
  };
}

/** A second blink sees the real shop. Borrow the worker only for this draw,
 * preserving his real route, cargo, position and any active assignment. */
function shopGlimpse(context:EscapeContext){
  const {shop}=context;
  const lens=new FreeCamera("threshold-return",Vector3.Zero(),shop);
  lens.minZ=.025;lens.fov=1.03;
  const boots=draggedView(shop,employeeFloorY);
  return {
    get settled(){return boots.settled;},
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
        boots.hide();shop.activeCamera=camera;
        root.position.copyFrom(pos);root.rotation.y=yaw;root.setEnabled(shown);
        for(const m of hide)m.isVisible=true;
      }
    },
    dispose(){lens.dispose();boots.dispose();},
  };
}

export function createTrapdoor(stage:EscapeStage,context:EscapeContext):EscapeStory{
  const {scene,lens,lamp,surface}=stage;
  const {iron,wood,woodEdge,bronze,gold}=shopFinish(scene);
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
  const ceiling=WALL_HEIGHT,centre=4.98,shaft=new Stonework(scene,"lift-shaft");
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
  const descent=shaftDescent(stage,context.sfx,hatchFall,DROP,ceiling,centre);
  const fallLight=lamp(0,DROP-1,centre,"#f99247",1.58,4.2);

  // Project the visible entrance of this campaign's LIVE floor. Share tile
  // sources and room plans with the viewer, without borrowing its HUD or fog.
  const layout=liveExpeditionLayout(context.state,1);
  const {roomArt,wallPrefab,floorAt}=dungeonTileSources(scene,layout);
  const way=dungeonFloorStairways(layout)[0],tile=DUNGEON_WORLD_TILE_SIZE;
  const z=centre+4.78;
  const world=(cell:{x:number;z:number})=>
    new Vector3((cell.x-way.x)*tile,0,z+(cell.z-way.z)*tile);
  const nearby=(x:number,row:number)=>Math.abs(x-way.x)<=8&&Math.abs(row-way.z)<=3;
  for(let row=0;row<layout.height;row++)for(let x=0;x<layout.width;x++){
    if(!nearby(x,row))continue;
    const type=tileAt(layout,x,row);
    const block=type==="wall"?wallPrefab:floorAt(row*layout.width+x,type==="room");
    const mesh=block.createInstance("dungeon-"+type+"-"+x+"-"+row);
    mesh.position.copyFrom(world({x,z:row}));
    if(block===wallPrefab)mesh.position.y=ceiling/2;
  }
  for(const detail of dungeonPassageArtPlan(layout))
    if(nearby(detail.cell.x,detail.cell.z))createDungeonPassageArt(scene,detail,world(detail.cell));
  for(const plan of roomArt)
    if(nearby(plan.room.x,plan.room.z))createDungeonRoomArt(scene,plan,world(plan.room));
  for(const side of [-1,1])surface(11.5*side,ceiling+.14,z,20,.28,19);
  surface(0,ceiling+.14,centre-3.1,3,.28,3);
  surface(0,ceiling+.14,centre+8.1,3,.28,13);
  createDungeonStairwayProp(scene,way,world(way));
  const ground=(at:number)=>exitStairSurface(at-z);
  const footing=(at:number)=>exitTreadTop(at-z);
  const veil=portalVeil(scene,0,z+.91,2.96,1.82);
  const blue=lamp(0,2.4,z-.67,"#6aedff",1,7);
  for(const side of [-1,1]){
    lamp(side*4.86,2.4,z-4.9,"#ffa252",2.15,8);
    lamp(side*7.9,1.97,z,side<0?"#22c1b2":"#fc5728",2.3,9);
  }
  const porter=createTettelVisual(scene,"curse-rescue");
  let loaded=false;
  void porter.ready.then(()=>{loaded=true;});
  const boots=draggedView(scene,ground,footing);
  function placePorter(offset:number){
    const at=z+offset;
    porter.root.setEnabled(true);
    porter.root.position.set(-.23,ground(at),at);
  }
  const blink=shopGlimpse(context);
  const sounds=scoreEffects(context.sfx,[[0,"portal-lock"],[.11,"rock-crumble"],
    [IMPACT,"stone-impact"],[ARRIVAL-.46,"light-kindled"],
    [GRIP+.14,"curse-drag"],[GRIP+1.26,"curse-drag"],[GRIP+2.48,"curse-drag"],
    [SHOP_BLINK-.33,"light-kindled"],[SHOP_BLINK+.59,"curse-drag"],
    [SHOP_BLINK+1.75,"curse-drag"],[SHOP_BLINK+2.86,"curse-drag"]]);
  porter.root.setEnabled(false);
  return {
    castReady:()=>loaded&&boots.settled&&blink.settled,
    walk(){
      heading.copyFrom(lens.rotation);
      const result=walk.walk();
      if(result>=0)descent.launch.copyFrom(walk.start);
      return result;
    },
    finish(t,reduced){
      const beat=rescueBeat(t);
      descent.draw(t,reduced,heading,beat);
      sounds(t);veil(t,1);blue.intensity=.93+.14*Math.sin(t*4);
      fallLight.position.y=DROP-beat.drop;
      fallLight.intensity=(1-ease(beat.drop,DROP-8,DROP-4))*(1.55+.45*Math.sin(beat.drop*1.72));
      const swing=ease(t,.05,.52)*1.53;
      flaps[0].rotation.z=-swing;flaps[1].rotation.z=swing;
      let caption="";
      if(t<IMPACT)return {...beat,caption};
      if(t<GRIP){
        const arrival=ease(t,ARRIVAL-.12,GRIP-.52);
        lens.position.set(-.37,ground(centre)+.19,centre-.12);
        lens.rotation.set(-.133-.21*arrival,-.47*(1-ease(t,IMPACT+3.11,ARRIVAL))+.076,reduced?0:.19);
        if(t>=ARRIVAL){
          placePorter(.59-3.88*arrival);
          porter.root.rotation.y=Math.PI*(1-ease(t,GRIP-1.02,GRIP-.25));
          porter.animate("move",t,arrival*3.88,null,Infinity,0,0,null,false);
          porter.standOn(footing);
          if(t>ARRIVAL+.32)caption=thresholdLines["trapdoor.arrival"];
        }else if(t>IMPACT+3.22)caption=thresholdLines["trapdoor.floor"];
      }else if(!beat.shop){
        const distance=(t-GRIP)*1.02;
        placePorter(distance-3.29);
        porter.root.rotation.y=0;
        boots.pose(porter,lens,distance,t,reduced);
        if(t>GRIP+.5)caption=thresholdLines["trapdoor.drag"];
      }else{
        blink.render(t,reduced);
        if(t>SHOP_BLINK+.6)caption=thresholdLines["trapdoor.shop"];
      }
      return {...beat,caption,rendered:beat.shop};
    },
    dispose(){descent.stop();blink.dispose();porter.dispose();boots.dispose();},
  };
}
