import {createBodyDrag,type BodyDragPose} from "./bodyDrag.ts";
import {employeeFloorY} from "./employeeNavigation.ts";
import type {Scene} from "@babylonjs/core/scene";
import {Vector3,Quaternion} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {PointLight} from "@babylonjs/core/Lights/pointLight";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {createHeroVisual,type HeroVisual} from "./heroVisual.ts";
import {createTettelVisual,type TettelVisual} from "./tettelVisual.ts";
import type {GameState} from "./gameState.ts";
import type {DungeonPoint} from "./dungeonLayout.ts";
import {recoveryInDungeon,recoveryCarrying,recoveryGestureProgress} from "./corpseRecovery.ts";
import {relicDefinition} from "./uniqueRelics.ts";
import {CELLAR_FLOOR_Y,GRAVEYARD_POSITION,cellarGraveyardPose,graveyardPoint} from "./cellarRoom.ts";
import {HqDungeonDetail,type HqDungeonDetailTarget} from "./hqDungeonDetail.ts";
import {Texture} from "@babylonjs/core/Materials/Textures/texture";
import {Mesh as BillboardMesh} from "@babylonjs/core/Meshes/mesh";
/** A full identity/equipment-bearing hero body, not the generic skeleton marker.
 * Presentation only: ownership remains in the dead roster and recovery checkpoint. */
export function tutorialBody(scene:Scene,state:GameState,heroId:string):HeroVisual|null{
 const hero=state.adventurers.find(h=>h.id===heroId);
 if(!hero)return null;
 const body=createHeroVisual(scene,{id:hero.id,role:hero.role,equipment:hero.equipment},"tutorial-body-"+hero.id);
 // No block-character corpse while HQ loads: the skull marker remains visible.
 for(const mesh of body.root.getChildMeshes()){mesh.isVisible=false;mesh.isPickable=false;}
 body.root.metadata={fallenHeroId:hero.id,visualKind:"complete-tutorial-corpse"};
 body.root.rotation.x=Math.PI/2;
 return body;
}
function corpseDetail(scene:Scene){
 const detail=new HqDungeonDetail(scene,async target=>{const {createHqShopPreviewOwner}=await import("./hqShopPreviewBootstrap.ts");return target.isDisposed?undefined:createHqShopPreviewOwner(target,import.meta.env.BASE_URL);});
 scene.onDisposeObservable.addOnce(()=>detail.dispose());return detail;
}
function corpseTarget(state:GameState,body:HeroVisual|null,id:string):HqDungeonDetailTarget[]{
 const h=state.adventurers.find(h=>h.id===id);
 return body&&h&&body.root.isEnabled()?[{model:body,identity:{id:h.id,name:h.name,role:h.role,equipment:h.equipment},walking:false,gait:0,floorPick:false,corpseMounted:true,replayTime:0}]:[];
}
const smooth=(t:number)=>{const n=Math.max(0,Math.min(1,t));return n*n*(3-2*n);};
const restingRotation=Quaternion.RotationYawPitchRoll(0,Math.PI/2,0);
function slackBody(body:HeroVisual,weight:number){
 body.headPivot.rotation.x=-.25*weight;
 body.arms.forEach((a,i)=>{a.rotation.x=-.9*weight;a.rotation.z=(i===0?-.12:.12)*weight;});
 body.legs.forEach(l=>{l.rotation.x=-.46*weight;});
}
function dragBody(body:HeroVisual,pose:BodyDragPose){
 body.root.parent=null;
 body.root.position.copyFrom(pose.boots);
 body.root.rotationQuaternion=pose.rotation;
 slackBody(body,1);
}
function laidBody(body:HeroVisual,at:Vector3){
 body.root.parent=null;body.root.position.copyFrom(at);
 body.root.rotationQuaternion=Quaternion.RotationYawPitchRoll(0,Math.PI/2,0);slackBody(body,0);
}
export function createGraveyardFixture(scene:Scene){
 const fixture=new TransformNode("cellar-graveyard-root",scene);
 const paint=new StandardMaterial("graveyard-stone",scene);paint.diffuseColor=new Color3(.28,.29,.32);
 const gold=new StandardMaterial("graveyard-runes",scene);gold.emissiveColor=new Color3(.49,.32,.13);
 const monument=MeshBuilder.CreateBox("graveyard-monument",{width:1.55,height:.32,depth:2.08},scene);
 monument.position.set(GRAVEYARD_POSITION.x,CELLAR_FLOOR_Y+.16,GRAVEYARD_POSITION.z);
 monument.material=paint;monument.isPickable=false;monument.checkCollisions=true;
 const head=MeshBuilder.CreateBox("graveyard-headstone",{width:.85,height:1.06,depth:.19},scene);
 head.position.set(GRAVEYARD_POSITION.x,CELLAR_FLOOR_Y+.53,GRAVEYARD_POSITION.z-1.10);head.material=paint;head.isPickable=false;head.checkCollisions=true;
 const rune=MeshBuilder.CreateTorus("graveyard-sigil",{diameter:.53,thickness:.045,tessellation:24},scene);rune.rotation.x=Math.PI/2;rune.position.set(head.position.x,head.position.y,head.position.z+.11);rune.material=gold;rune.isPickable=false;
 const dark=new StandardMaterial("graveyard-darkstone",scene);dark.diffuseColor=new Color3(.13,.16,.17);
 const wax=new StandardMaterial("graveyard-candle-wax",scene);wax.diffuseColor=new Color3(.79,.70,.49);
 const flame=new StandardMaterial("graveyard-candle-flame",scene);flame.disableLighting=true;flame.emissiveColor=new Color3(1,.57,.17);
 const trim=MeshBuilder.CreateBox("graveyard-slab-trim",{width:1.6,height:.11,depth:2.13},scene);trim.position.set(GRAVEYARD_POSITION.x,CELLAR_FLOOR_Y+.28,GRAVEYARD_POSITION.z);trim.material=dark;trim.isPickable=false;
 for(const side of [-1,1]){
  const plinth=MeshBuilder.CreateCylinder("graveyard-candle-base"+side,{diameter:.26,height:.18,tessellation:8},scene);plinth.position.set(GRAVEYARD_POSITION.x+side*.61,CELLAR_FLOOR_Y+.42,GRAVEYARD_POSITION.z-.83);plinth.material=gold;plinth.isPickable=false;
  for(let i=0;i<2;i++){
   const candle=MeshBuilder.CreateCylinder("graveyard-candle"+side+"-"+i,{diameter:.09,height:.18+i*.06,tessellation:8},scene);
   candle.position.set(plinth.position.x+side*(i-.5)*.11,CELLAR_FLOOR_Y+.60+i*.03,plinth.position.z);candle.material=wax;candle.isPickable=false;
   const fire=MeshBuilder.CreateSphere("graveyard-flame"+side+"-"+i,{diameter:.075,segments:5},scene);fire.position.set(candle.position.x,candle.position.y+.12+i*.03,candle.position.z);fire.scaling.y=1.6;fire.material=flame;fire.isPickable=false;
  }
 }
 for(const m of scene.meshes.filter(m=>m.name.startsWith("graveyard-")&&!m.parent)){m.parent=fixture;m.position.x-=GRAVEYARD_POSITION.x;m.position.z-=GRAVEYARD_POSITION.z;}
 monument.isPickable=head.isPickable=trim.isPickable=true;
 const vigil=new PointLight("graveyard-vigil",new Vector3(GRAVEYARD_POSITION.x,CELLAR_FLOOR_Y+1.15,GRAVEYARD_POSITION.z-.65),scene);vigil.diffuse=new Color3(1,.55,.24);vigil.intensity=.48;vigil.range=3.2;
 fixture.position.set(GRAVEYARD_POSITION.x,0,GRAVEYARD_POSITION.z);
 return {fixture,monument,gold,vigil};
}

export function setupTutorialShopBody(scene:Scene){
 const drag=createBodyDrag(employeeFloorY);
 let body:HeroVisual|null=null;let id="";
 const detail=corpseDetail(scene);
 let resting:HeroVisual|null=null,restingId="";
 const restingPoint=new Vector3(GRAVEYARD_POSITION.x,CELLAR_FLOOR_Y+.39,GRAVEYARD_POSITION.z-.92);
 const graves=new Map<string,Mesh>();
 const {fixture,monument,gold,vigil}=createGraveyardFixture(scene);
 return (state:GameState,tettel:TettelVisual)=>{
  const pose=cellarGraveyardPose(state);fixture.position.set(pose.x,0,pose.z);fixture.rotation.y=pose.rotation*Math.PI/2;
  const rest=graveyardPoint(pose,0,-.92);restingPoint.set(rest.x,CELLAR_FLOOR_Y+.39,rest.z);
  const lamp=graveyardPoint(pose,0,-.65);vigil.position.set(lamp.x,CELLAR_FLOOR_Y+1.15,lamp.z);
  const records=state.graveyard??[];
  for(const [key,mesh] of graves)if(!records.some(v=>v.heroId===key)){mesh.dispose();graves.delete(key);}
  // A persistent marker for each deposited body. Detailed ownership lives
  // in the ledger; only the latest body is laid out at the receiving slab.
  for(const [index,record] of records.entries())if(!graves.has(record.heroId)){
    const marker=MeshBuilder.CreateBox("graveyard-token-"+record.heroId,{width:.13,height:.22,depth:.11},scene);
    const slot=index%24;marker.position.set(GRAVEYARD_POSITION.x-.64+(slot%12)*.115,CELLAR_FLOOR_Y+.4+Math.floor(slot/12)*.24,GRAVEYARD_POSITION.z-1.00);
    marker.parent=fixture;marker.position.x-=GRAVEYARD_POSITION.x;marker.position.z-=GRAVEYARD_POSITION.z;marker.material=gold;marker.isPickable=false;marker.metadata={heroId:record.heroId,graveyard:true};graves.set(record.heroId,marker);
  }
  monument.metadata={graveyard:true,storedBodies:records.length};
  const latest=records.at(-1),r=state.corpseRecovery;
  if((latest?.heroId??"")!==restingId){resting?.root.dispose(false,true);resting=latest?tutorialBody(scene,state,latest.heroId):null;restingId=latest?.heroId??"";}
  if(resting){laidBody(resting,restingPoint);resting.root.rotationQuaternion=Quaternion.RotationYawPitchRoll(pose.rotation*Math.PI/2,Math.PI/2,0);resting.root.setEnabled(r?.phase!=="deposit");}
  const shown=r?.phase==="cross-in"||r?.phase==="to-cellar"||r?.phase==="deposit";
  if(!shown||!r){drag.reset();body?.root.dispose(false,true);body=null;id="";detail.setTargets(corpseTarget(state,resting,restingId),restingId);return;}
  if(id!==r.heroId){body?.root.dispose(false,true);body=tutorialBody(scene,state,r.heroId);id=r.heroId;}
  if(!body)return;
  const poseNow=drag.sample(tettel,body.root);
  dragBody(body,poseNow);
  if(r.phase==="deposit"){
    const n=smooth(recoveryGestureProgress(r,state.worldClock.tick));
    body.root.position.copyFrom(Vector3.Lerp(poseNow.boots,restingPoint,n));
    body.root.rotationQuaternion=Quaternion.Slerp(poseNow.rotation,
      Quaternion.RotationYawPitchRoll(pose.rotation*Math.PI/2,Math.PI/2,0),n);
    slackBody(body,1-n);
  }
  detail.setTargets([...corpseTarget(state,body,id),...corpseTarget(state,resting,restingId)],id);
 };
}
/** A one-shot, short, world-positioned magical impact. No render-driven death. */
function makeLightning(scene:Scene,at:Vector3){
 const meshes:Mesh[]=[];const light=new PointLight("forgotten-crystal-lightning",at.add(new Vector3(0,2.1,0)),scene);
 light.diffuse=new Color3(.68,.57,1);light.range=26;light.intensity=10;
 const core=new StandardMaterial("curse-bolt-core",scene);core.disableLighting=true;core.emissiveColor=new Color3(1,.94,1);
 const aura=new StandardMaterial("curse-bolt-aura",scene);aura.disableLighting=true;aura.emissiveColor=new Color3(.44,.19,1);aura.alpha=.55;
 const ringPaint=new StandardMaterial("curse-ring",scene);ringPaint.disableLighting=true;ringPaint.emissiveColor=new Color3(.78,.44,1);ringPaint.alpha=.8;
 const path=[new Vector3(.3,15,.3),new Vector3(-.5,12,-.2),new Vector3(.68,9,.45),new Vector3(-.4,6,-.6),new Vector3(.35,3.8,.4),new Vector3(0,.7,0)].map(p=>p.add(at));
 for(const [name,radius,mat] of [["core",.075,core],["aura",.24,aura]] as const){
  const bolt=MeshBuilder.CreateTube("curse-"+name,{path,radius,tessellation:6},scene);bolt.material=mat;meshes.push(bolt);
 }
 for(let i=0;i<5;i++){
  const origin=path[2+i%3],angle=i*2.39;
  const branch=MeshBuilder.CreateTube("curse-branch-"+i,{path:[origin,origin.add(new Vector3(Math.cos(angle)*1.3,-1.2,Math.sin(angle)*1.3)),origin.add(new Vector3(Math.cos(angle)*2.8,-2.5,Math.sin(angle)*2.8))],radius:.045,tessellation:5},scene);branch.material=aura;meshes.push(branch);
 }
 const rings=[0,1,2].map(i=>{const ring=MeshBuilder.CreateTorus("curse-impact-"+i,{diameter:1,thickness:.075,tessellation:48},scene);ring.position.copyFrom(at);ring.position.y=.16+i*.035;ring.material=ringPaint;meshes.push(ring);return ring;});
 meshes.forEach(m=>{m.isPickable=false;m.checkCollisions=false;});
 let elapsed=0;
 return {update(dt:number){elapsed+=Math.max(0,dt);
  const flash=Math.max(0,1-elapsed/1.05);
  light.intensity=10*flash*flash;
  core.alpha=Math.max(0,1-elapsed/.48);aura.alpha=.55*Math.max(0,1-elapsed/.7);
  ringPaint.alpha=.85*flash;
  rings.forEach((m,i)=>m.scaling.setAll(Math.max(.05,.5+(elapsed-i*.09)*11)));
  return elapsed<1.05;
 },dispose(){light.dispose();meshes.forEach(m=>m.dispose());core.dispose();aura.dispose();ringPaint.dispose();}};
}
export function setupTutorialDungeonVisuals(scene:Scene,floor:number,world:(p:DungeonPoint)=>Vector3,onStrike:()=>void){
 let body:HeroVisual|null=null,bodyId="",worker:TettelVisual|null=null,workerReady=false;
 let lastRelic="",effect:ReturnType<typeof makeLightning>|null=null;
 const detail=corpseDetail(scene),otherBodies=new Map<string,HeroVisual>(),markers=new Map<string,Mesh>();
 const markerMat=new StandardMaterial("fallen-skull-marker",scene);markerMat.disableLighting=true;markerMat.emissiveColor=Color3.White();markerMat.backFaceCulling=false;
 const tex=new Texture(import.meta.env.BASE_URL+"assets/ui/fallen-skull.svg",scene);tex.hasAlpha=true;markerMat.diffuseTexture=tex;markerMat.useAlphaFromDiffuseTexture=true;
 const drag=createBodyDrag(()=>0);
 let previousTarget:Vector3|null=null,lastTarget:Vector3|null=null,progress=1,gait=0;
 return {update(state:GameState,dt:number,visible:(p:DungeonPoint)=>boolean,active:boolean,frozen:boolean){
   const relic=state.uniqueRelics?.find(r=>{const d=relicDefinition(r.id);return d?.onPickup==="fatal-lightning"&&d.floor===floor;});
   const r=state.corpseRecovery;
   const inDungeon=recoveryInDungeon(r)&&r?.floor===floor;
   const carrying=inDungeon&&r?.phase==="carry";
   const fallen=state.fallenHeroes.find(b=>b.heroId===(inDungeon?r?.heroId:relic?.heroId)&&b.floor===floor);
   const victimId=carrying?r?.heroId:fallen?.heroId;
   const showBody=active&&!!victimId&&(!!fallen&&visible(fallen)||!!carrying&&!!r&&visible(r));
   if(showBody&&victimId&&bodyId!==victimId){body?.root.dispose(false,true);body=tutorialBody(scene,state,victimId);bodyId=victimId;}
   const old=fallen&&scene.getMeshByName("fallen-remains-"+fallen.heroId);
   if(old&&showBody)old.setEnabled(false);
   if(active&&inDungeon&&r){
     if(!worker){worker=createTettelVisual(scene,"tutorial-dungeon-tettel");const current=worker;void current.ready.then(ok=>{if(worker===current&&!current.root.isDisposed())workerReady=ok;});}
     const target=world(r);
     if(!lastTarget||!target.equals(lastTarget)){previousTarget=lastTarget??target;lastTarget=target;progress=previousTarget.equals(target)?1:0;const delta=target.subtract(previousTarget);if(delta.lengthSquared()>0)worker.root.rotation.y=Math.atan2(delta.x,delta.z);}
     if(!frozen)progress=Math.min(1,progress+dt/1.7);
     worker.root.position.copyFrom(Vector3.Lerp(previousTarget??target,lastTarget,progress));
     const pickup=r.phase==="pickup",age=recoveryGestureProgress(r,state.worldClock.tick);
     const moving=progress<1&&!pickup;if(moving&&!frozen)gait+=dt*1.47;
     if(pickup){worker.root.position.copyFrom(target);progress=1;}
     worker.animate(pickup?"corpse-pickup":moving?"move":"idle",pickup?age:gait,gait,null,Infinity,0,0,null,carrying);
     worker.root.setEnabled(workerReady&&visible(r));
   }else if(worker){drag.reset();worker.root.setEnabled(false);previousTarget=lastTarget=null;}
   if(body){body.root.setEnabled(showBody);
     if(showBody&&carrying&&worker)dragBody(body,drag.sample(worker,body.root));
     else if(showBody&&fallen){
       const at=world(fallen);at.y=.24;
       if(r?.phase==="pickup"&&worker&&inDungeon){
         const n=smooth((recoveryGestureProgress(r,state.worldClock.tick)-.3)/.7);
         const pose=drag.sample(worker,body.root);
         body.root.parent=null;body.root.position.copyFrom(Vector3.Lerp(at,pose.boots,n));
         body.root.rotationQuaternion=Quaternion.Slerp(restingRotation,pose.rotation,n);
         slackBody(body,n);
       }else laidBody(body,at);
     }
   }
   const visibleBodies=active?state.fallenHeroes.filter(b=>b.floor===floor&&visible(b)):[];
   for(const [id,m] of markers)if(!visibleBodies.some(b=>b.heroId===id)){m.dispose();markers.delete(id);}
   for(const [id,b] of otherBodies)if(!visibleBodies.some(v=>v.heroId===id)||id===victimId){b.root.dispose(false,true);otherBodies.delete(id);}
   for(const corpse of visibleBodies){
     let marker=markers.get(corpse.heroId);
     if(!marker){marker=MeshBuilder.CreatePlane("fallen-marker-"+corpse.heroId,{size:.85},scene);marker.billboardMode=BillboardMesh.BILLBOARDMODE_ALL;marker.material=markerMat;marker.isPickable=true;marker.checkCollisions=false;marker.metadata={fallenHeroId:corpse.heroId};markers.set(corpse.heroId,marker);}
     marker.position.copyFrom(world(corpse));marker.position.y=1.5;
     scene.getMeshByName("fallen-remains-"+corpse.heroId)?.setEnabled(false);
     if(corpse.heroId!==victimId){
       let model=otherBodies.get(corpse.heroId);if(!model){model=tutorialBody(scene,state,corpse.heroId)??undefined;if(model)otherBodies.set(corpse.heroId,model);}
       if(model){const at=world(corpse);at.y=.24;laidBody(model,at);model.root.setEnabled(true);}
     }
   }
   detail.setTargets([...corpseTarget(state,body,bodyId),...[...otherBodies].flatMap(([id,b])=>corpseTarget(state,b,id))],bodyId||null);
   const key=relic?.heroId??"";
   if(active&&key&&key!==lastRelic){
     lastRelic=key;
     if(fallen&&fallen.heroId===relic?.heroId&&visible(fallen)&&relic?.foundTick!==undefined&&state.worldClock.tick-relic.foundTick<=20){
       effect?.dispose();effect=makeLightning(scene,world(fallen));onStrike();
     }
   }
   if(!active){effect?.dispose();effect=null;}
   else if(effect&&!effect.update(dt)){effect.dispose();effect=null;}
 }};
}
