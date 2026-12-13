import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {AbstractMesh} from "@babylonjs/core/Meshes/abstractMesh";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {HqPresentationIdentity,HqHeroPresentation,HqHeroPresentationScene} from "./hqHeroPresentation.ts";
import type {NpcShopGestureInput} from "./npcShopGestures.ts";
import {HqShopCarriedProp} from "./hqShopCarriedProp.ts";
import {hqShopCue,type HqShopCue} from "./hqShopCue.ts";
import type {HqRuntimeFaceContext} from "./hqHeroRuntimeFace.ts";

/** Opt-in shop bridge. Keeps the existing NPC root, label, route, collision
 * and commerce authority. Only the original body/gear meshes are hidden.
 * Ordinary interactions retain the HQ body with conservative presentation.
 * Legacy is reserved for unresolved/loading/failed assets or actual render errors. */
export class HqShopVisualAdapter{
  private readonly request:HqHeroPresentation;
  private readonly legacy:ReadonlyArray<{mesh:AbstractMesh;visible:boolean}>;
  private equipmentKey="";
  private closed=false;
  private cargo:HqShopCarriedProp|null=null;
  private previous:{cue:HqShopCue;time:number}|null=null;
  private transition:{cue:HqShopCue;start:number}|null=null;
  constructor(owner:HqHeroPresentationScene,private readonly root:TransformNode,meshes:readonly AbstractMesh[],identity:HqPresentationIdentity){
    this.legacy=meshes.map(mesh=>({mesh,visible:mesh.isVisible}));
    this.request=owner.create(identity,"npc-hq-"+identity.id);
  }
  get ready(){return this.request.ready;}
  inspect(){
    const state=this.request.state;
    return {status:state.status,acting:this.request.actingSample,anatomy:this.request.anatomicalStatus,anatomyPerformance:this.request.anatomicalPerformance,bodyPerformance:this.request.bodyPerformance,body:state.status==="ready"?state.actor.body:null,
      visible:state.status==="ready"&&state.actor.anchor.isEnabled(),
      legacyVisible:this.legacy.some(({mesh})=>!mesh.isDisposed()&&mesh.isEnabled()&&mesh.isVisible)};
  }
  refreshFace(face:HqRuntimeFaceContext):void{if(!this.closed)this.request.refreshFace(face);}
  private visibility(hq:boolean):void{
    for(const entry of this.legacy)if(!entry.mesh.isDisposed())entry.mesh.isVisible=hq?false:entry.visible;
  }
  releaseCargo():void{
    this.request.setAfterSync(null);
    this.cargo?.restore();this.request.setOccupiedHands([]);
  }
  suspend():void{
    this.previous=null;this.transition=null;
    this.releaseCargo();this.request.hide();this.visibility(false);
  }
  equipmentChanged(identity:HqPresentationIdentity):void{
    // Reconcile gear on the next pose, without flashing the old body.
    if(this.equipmentKey!==JSON.stringify([identity.role,identity.equipment]))this.equipmentKey="";
  }
  update(identity:HqPresentationIdentity,input:NpcShopGestureInput,gaitTime:number,cargo:readonly Mesh[]=[],face?:HqRuntimeFaceContext):void{
    if(this.closed)return;
    const stock=cargo.filter(mesh=>!mesh.isDisposed()&&typeof mesh.metadata?.carriedItemId==="string");
    const cue=hqShopCue(input,gaitTime,stock.length>0);
    if(this.request.state.status!=="ready"){
      this.suspend();return;
    }
    try{
      const actor=this.request.state.actor;
      actor.anchor.parent=this.root;
      // The procedural root's Y value contains its old leg-bob correction.
      // Keep that legacy value intact but cancel it for the HQ visual.
      actor.anchor.position.set(0,-this.root.position.y,0);
      actor.mesh.isPickable=false;actor.mesh.checkCollisions=false;
      const key=JSON.stringify([identity.role,identity.equipment]);
      if(this.equipmentKey!==key){
        this.request.setEquipment(identity.role,identity.equipment);
        this.equipmentKey=key;
      }
      // Keep the same borrowed meshes through pose changes. The stock owner
      // explicitly releases them before cart replacement or disposal.
      this.request.setAfterSync(null);
      if(!cue.occupied||stock.length===0)this.releaseCargo();
      // Shop performanceTime is the existing presentation clock. Do not
      // blend across cargo occupancy changes, where exact grip owns props.
      const time=input.time,previous=this.previous;
      if(!previous||!Number.isFinite(time)||time<previous.time||time-previous.time>.25||
        previous.cue.occupied!==cue.occupied||input.carrying){
        this.transition=null;
      }else if(previous.cue.action!==cue.action){
        this.transition={cue:previous.cue,start:time};
      }
      const p=this.transition?Math.max(0,Math.min(1,(time-this.transition.start)/.16)):1;
      if(p>=1)this.transition=null;
      this.previous={cue,time};
      const result=this.request.pose(cue.action,cue.progress,0,p*p*(3-2*p),this.transition?.cue,face??{time});
      if(result.status!=="selected"){this.suspend();return;}
      if(cue.occupied&&stock.length){
        this.cargo??=new HqShopCarriedProp(actor);
        this.cargo.attach(stock,cue.occupied);
        this.request.setOccupiedHands(cue.occupied==="Both"?["Left","Right"]:["Right"]);
        this.request.setAfterSync(()=>{
          try{this.cargo?.update();}
          catch(error){console.warn("HQ cargo fallback",error);this.suspend();}
        });
      }
      this.visibility(true);
    }catch(error){
      console.warn("HQ shop visual fallback",error);
      this.dispose();
    }
  }
  dispose():void{
    if(this.closed)return;
    this.closed=true;this.releaseCargo();this.cargo?.dispose();this.cargo=null;
    this.visibility(false);this.request.dispose();
  }
}
