import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {AbstractMesh} from "@babylonjs/core/Meshes/abstractMesh";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {HqPresentationIdentity,HqHeroPresentation,HqHeroPresentationScene} from "./hqHeroPresentation.ts";
import type {NpcShopGestureInput} from "./npcShopGestures.ts";
import {HqShopCarriedProp} from "./hqShopCarriedProp.ts";
import {hqShopCue} from "./hqShopCue.ts";

/** Opt-in shop bridge. Keeps the existing NPC root, label, route, collision
 * and commerce authority. Only the original body/gear meshes are hidden.
 * Unsupported merchandise, buyback and failures retain the complete legacy body
 * until their physical HQ attachment contracts are approved. Garments are draft-only. */
export class HqShopVisualAdapter{
  private readonly request:HqHeroPresentation;
  private readonly legacy:ReadonlyArray<{mesh:AbstractMesh;visible:boolean}>;
  private equipmentKey="";
  private closed=false;
  private cargo:HqShopCarriedProp|null=null;
  constructor(owner:HqHeroPresentationScene,private readonly root:TransformNode,meshes:readonly AbstractMesh[],identity:HqPresentationIdentity){
    this.legacy=meshes.map(mesh=>({mesh,visible:mesh.isVisible}));
    this.request=owner.create(identity,"npc-hq-"+identity.id);
  }
  get ready(){return this.request.ready;}
  inspect(){
    const state=this.request.state;
    return {status:state.status,body:state.status==="ready"?state.actor.body:null,
      visible:state.status==="ready"&&state.actor.anchor.isEnabled(),
      legacyVisible:this.legacy.some(({mesh})=>!mesh.isDisposed()&&mesh.isEnabled()&&mesh.isVisible)};
  }
  private visibility(hq:boolean):void{
    for(const entry of this.legacy)if(!entry.mesh.isDisposed())entry.mesh.isVisible=hq?false:entry.visible;
  }
  releaseCargo():void{
    this.request.setAfterSync(null);
    this.cargo?.restore();this.request.setOccupiedHands([]);
  }
  suspend():void{
    this.releaseCargo();this.request.hide();this.visibility(false);
  }
  equipmentChanged(identity:HqPresentationIdentity):void{
    if(this.equipmentKey!==JSON.stringify([identity.role,identity.equipment]))this.suspend();
  }
  update(identity:HqPresentationIdentity,input:NpcShopGestureInput,gaitTime:number,cargo?:Mesh):void{
    if(this.closed)return;
    const supported=!!cargo&&!cargo.isDisposed()&&["healing-herb","bread","mana-potion"].includes(cargo.metadata?.carriedItemId);
    const cue=hqShopCue(input,gaitTime,supported);
    if(this.request.state.status!=="ready"||cue.status==="legacy"){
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
      // Restore before changing the pose or falling back; the stock owner
      // still holds the exact same mesh and original legacy local transform.
      this.releaseCargo();
      const result=this.request.pose(cue.action,cue.progress);
      if(result.status!=="selected"){this.suspend();return;}
      if(cue.occupied&&cargo&&supported){
        this.cargo??=new HqShopCarriedProp(actor);
        this.cargo.attach(cargo,cue.occupied);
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
