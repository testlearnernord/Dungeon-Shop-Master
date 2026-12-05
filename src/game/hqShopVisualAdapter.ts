import type {AbstractMesh} from "@babylonjs/core/Meshes/abstractMesh";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {HqPresentationIdentity,HqHeroPresentation,HqHeroPresentationScene} from "./hqHeroPresentation.ts";
import type {NpcShopGestureInput} from "./npcShopGestures.ts";
import {hqShopCue} from "./hqShopCue.ts";

/** Opt-in shop bridge. Keeps the existing NPC root, label, route, collision
 * and commerce authority. Only the original body/gear meshes are hidden.
 * Merchandise, buyback, armor and failures retain the complete legacy body
 * until their physical HQ attachment and garment contracts are approved. */
export class HqShopVisualAdapter{
  private readonly request:HqHeroPresentation;
  private readonly legacy:ReadonlyArray<{mesh:AbstractMesh;visible:boolean}>;
  private equipmentKey="";
  private closed=false;
  constructor(owner:HqHeroPresentationScene,private readonly root:TransformNode,meshes:readonly AbstractMesh[],identity:HqPresentationIdentity){
    this.legacy=meshes.map(mesh=>({mesh,visible:mesh.isVisible}));
    this.request=owner.create(identity,"npc-hq-"+identity.id);
  }
  get ready(){return this.request.ready;}
  private visibility(hq:boolean):void{
    for(const entry of this.legacy)if(!entry.mesh.isDisposed())entry.mesh.isVisible=hq?false:entry.visible;
  }
  suspend():void{
    this.request.hide();this.visibility(false);
  }
  equipmentChanged(identity:HqPresentationIdentity):void{
    if(this.equipmentKey!==JSON.stringify([identity.role,identity.equipment]))this.suspend();
  }
  update(identity:HqPresentationIdentity,input:NpcShopGestureInput,gaitTime:number):void{
    if(this.closed)return;
    const cue=hqShopCue(input,gaitTime);
    if(this.request.state.status!=="ready"||cue.status==="legacy"||identity.equipment.armor!==null){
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
      const result=this.request.pose(cue.action,cue.progress);
      this.visibility(result.status==="selected");
    }catch(error){
      console.warn("HQ shop visual fallback",error);
      this.dispose();
    }
  }
  dispose():void{
    if(this.closed)return;
    this.closed=true;this.visibility(false);this.request.dispose();
  }
}
