import type {Scene} from "@babylonjs/core/scene";
import {setupTutorialShopBody} from "./corpseRecoveryVisuals.ts";
import {recoveryInDungeon,recoveryCarrying,recoveryGestureProgress} from "./corpseRecovery.ts";
import type {GameStore} from "./gameStore.ts";
import {EMPLOYEE_DEFINITIONS} from "./employees.ts";
import {createDungeonGhoulVisual} from "./dungeonGhoulVisual.ts";
import {createTettelVisual,TETTEL_VISUAL_HEIGHT,type TettelVisual} from "./tettelVisual.ts";
import {
  advanceTettelWalkDistance,validTettelRenderStep,tettelServiceAgeSeconds,
  sampleTettelAttention,
  type TettelPhase,
} from "./tettelMotion.ts";
import type {GhoulVisual} from "./dungeonGhoulVisual.ts";
import {employeeFloorY} from "./employeeNavigation.ts";
import {interpolateSavedShopPose} from "./shopVisualInterpolation.ts";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {getShopStockTemplates,cloneShopStockModel} from "./shopStockAssets.ts";
import type {ItemId} from "./economy.ts";

export function setupEmployeeVisuals(scene:Scene,store:GameStore){
  let templates:ReadonlyMap<ItemId,Mesh>|null=null;
  void getShopStockTemplates(scene).then(value=>{templates=value;}).catch(error=>console.error("Employee stock visuals",error));
  const models=EMPLOYEE_DEFINITIONS.map(def=>{
    const visual=def.id==="tettel"?createTettelVisual(scene,def.id):
      createDungeonGhoulVisual(scene,def.id,"employee");
    const label=MeshBuilder.CreatePlane("employee-label-"+def.id,
      {width:def.id==="tettel"?1.05:1.4,height:def.id==="tettel"?.24:.3},scene);
    label.parent=visual.root;
    label.position.y=def.id==="tettel"?TETTEL_VISUAL_HEIGHT+.2:2.16;
    label.billboardMode=Mesh.BILLBOARDMODE_ALL;
    label.isPickable=false;
    const texture=new DynamicTexture("employee-label-texture-"+def.id,{width:512,height:112},scene,true);
    texture.hasAlpha=true;
    texture.drawText(def.name,null,77,"bold 68px Georgia","#f2d294","transparent",true);
    const mat=new StandardMaterial("employee-label-material-"+def.id,scene);
    mat.diffuseTexture=texture;mat.opacityTexture=texture;mat.emissiveColor=Color3.White();
    mat.disableLighting=true;mat.backFaceCulling=false;label.material=mat;
    void visual.ready.then(ready=>{if(ready&&!visual.root.isDisposed())visual.root.setEnabled(true);});
    return {def,visual,cargo:null as Mesh|null,cargoId:null as ItemId|null,
      phase:"idle" as TettelPhase,phaseTime:0,walkDistance:0,
      serviceIdentity:null as string|null,
      lastCommittedTick:null as number|null,
      lastX:null as number|null,lastZ:null as number|null,walkGrace:0};
  });
  const tutorialBody=setupTutorialShopBody(scene);
  let prior=store.state.employees,current=prior;
  const unsubscribe=store.subscribe(()=>{
    const next=store.state.employees;
    if(next===current)return;
    prior=next.some(e=>e.lastStepTick<(current.find(p=>p.id===e.id)?.lastStepTick??0))?next:current;
    current=next;
  });
  const reset=()=>{prior=store.state.employees;current=prior;
    for(const model of models){model.phase="idle";model.phaseTime=0;model.walkDistance=0;
      model.serviceIdentity=null;model.lastCommittedTick=null;
      model.lastX=null;model.lastZ=null;model.walkGrace=0;}
  };
  const render=(alpha:number)=>{
    const dt=Math.min(.1,Math.max(0,scene.getEngine().getDeltaTime()/1000));
    for(const model of models){
      const {def,visual}=model;
      const e=current.find(v=>v.id===def.id);
      if(!e)continue;
      if(def.id==="tettel"){
        const away=recoveryInDungeon(store.state.corpseRecovery);
        if(away){visual.root.setEnabled(false);tutorialBody(store.state,visual as TettelVisual);continue;}
        if(visual.root.metadata?.tripoStatus==="ready"||visual.root.metadata?.tripoStatus==="ghoul-fallback")visual.root.setEnabled(true);
      }
      const old=prior.find(v=>v.id===def.id)??e;
      const pose=interpolateSavedShopPose(old,e,alpha);
      visual.root.position.set(pose.x,employeeFloorY(pose.z),pose.z);
      visual.root.rotation.y=pose.yaw;
      // The committed employee clock freezes when all jobs are disabled.
      // Animation is a read-only presentation clock, never a work timer.
      const step=model.lastX===null||model.lastZ===null?0:
        Math.hypot(pose.x-model.lastX,pose.z-model.lastZ);
      const elapsedCommittedTicks=model.lastCommittedTick===null?0:
        e.lastStepTick-model.lastCommittedTick;
      const moving=validTettelRenderStep(step,elapsedCommittedTicks);
      model.lastCommittedTick=e.lastStepTick;
      model.lastX=pose.x;model.lastZ=pose.z;
      model.walkGrace=moving?.18:Math.max(0,model.walkGrace-dt);
      // Preserve the stride through a blocked/idle phase. An explicit scene
      // reset still clears it. Accept legitimate multi-tick low-FPS travel.
      if(moving)model.walkDistance=advanceTettelWalkDistance(
        model.walkDistance,step,elapsedCommittedTicks);
      const restock=e.restock;
      // Only genuine committed restock service may move Tettel's hands.
      // Failed cashier motion generations remain deliberately disabled.
      const working=e.status==="ready"&&restock?.readySince!==null&&
        restock?.readySince!==undefined&&
        (restock?.stage==="collect"||restock?.stage==="deliver");
      const cashierAge=e.job?.task==="cashier"&&e.status==="ready"&&
        e.cashierReadySince!==null?
        tettelServiceAgeSeconds(store.state.worldClock.tick,e.cashierReadySince,alpha)
        :Infinity;
      const recovery=store.state.corpseRecovery;
      const phase:TettelPhase=def.id==="tettel"&&recovery?.phase==="deposit"?"corpse-deposit":e.status==="walking"&&model.walkGrace>0?"move":
        working&&restock?.stage==="collect"?"collect":
        working&&restock?.stage==="deliver"?"stock":
        Number.isFinite(cashierAge)?"cashier":"idle";
      const serviceIdentity=working&&restock?
        [restock.slotId,restock.stage,restock.readySince].join(":"):null;
      if(model.serviceIdentity!==serviceIdentity)
        model.serviceIdentity=serviceIdentity;
      const serviceAge=working&&restock?.readySince!==null&&
        restock?.readySince!==undefined
        ?tettelServiceAgeSeconds(store.state.worldClock.tick,restock.readySince,alpha)
        :0;
      if(model.phase!==phase){model.phase=phase;model.phaseTime=0;}
      else if(phase==="idle"||phase==="move"||phase==="cashier")model.phaseTime+=dt;
      if(phase==="collect"||phase==="stock")model.phaseTime=serviceAge;
      const cargo=e.restock&&e.restock.stage!=="collect"?e.restock:null;
      const cargoId=cargo?.itemId??null;
      if(def.id==="tettel"){
        // Observe the actual shop camera only. Spectator cameras are not
        // physical players; restored sessions need no new saved state.
        const firstPerson=scene.getCameraByName("player-camera");
        const camera=firstPerson&&scene.activeCamera===firstPerson?
          firstPerson.position:null;
        const attention=sampleTettelAttention({
          x:pose.x,z:pose.z,yaw:pose.yaw,
          headY:employeeFloorY(pose.z)+1.43,
        },store.state.shopTraffic.actors.map(actor=>({
          x:actor.x,z:actor.z,phase:actor.phase,
          y:employeeFloorY(actor.z)+1.45,
        })),camera?{x:camera.x,y:camera.y,z:camera.z}:null);
        (visual as TettelVisual).animate(phase,phase==="corpse-deposit"?recoveryGestureProgress(recovery,store.state.worldClock.tick):model.phaseTime,
          model.walkDistance,cargoId,cashierAge,
          attention.yaw,attention.pitch,attention.kind,recoveryCarrying(store.state.corpseRecovery));
        tutorialBody(store.state,visual as TettelVisual);
      }else (visual as GhoulVisual).animate(phase==="move"?"move":"idle",model.phaseTime);
      if(cargoId!==model.cargoId||cargoId&&templates&&!model.cargo){
        model.cargo?.dispose();model.cargo=null;model.cargoId=cargoId;
        const template=cargoId?templates?.get(cargoId):null;
        if(template){
          const mesh=cloneShopStockModel(template,"employee-cargo-"+e.id);
          mesh.parent=visual.root;
          // Real authored Tettel grip lies in front of his abdomen, not at
          // the former floating cargo marker above the chest.
          if(def.id==="tettel")mesh.position.set(0,.98,.36);
          else mesh.position.set(0,1.10,.47);
          mesh.scaling.setAll(.85);mesh.isPickable=false;mesh.checkCollisions=false;
          model.cargo=mesh;
        }
      }
      Object.assign(visual.root.metadata,{employeeStatus:e.status,employeeTask:e.job?.task??null,
        restockStage:restock?.stage??null,serviceIdentity:model.serviceIdentity,
        serviceAgeSeconds:serviceAge,
        lastCommittedTick:model.lastCommittedTick,
        cargoItem:cargoId,cargoUnits:cargo?.units??0});
    }
  };
  render(1);
  scene.onDisposeObservable.addOnce(unsubscribe);
  return {render,reset,tettel:models.find(m=>m.def.id==="tettel")!.visual as TettelVisual};
}
