import {Quaternion,Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {Node} from "@babylonjs/core/node";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import {HqHeroSockets,hqTwoHandSpearFrame,type HqHand} from "./hqHeroSockets.ts";

interface Borrowed {
  mesh:Mesh;parent:Node|null;position:Vector3;rotation:Vector3;
  quaternion:Quaternion|null;scaling:Vector3;
}
/** Borrow the existing stock clone. Never clone, own, or dispose merchandise.
 * Restore its original local transform before the legacy owner changes cart
 * lines or disposes the actor. World socket follows the sampled pose. */
export class HqShopCarriedProp{
  private readonly socket:TransformNode;
  private readonly sockets:HqHeroSockets;
  private borrowed:Borrowed[]=[];
  private hand:HqHand|"Both"="Right";
  constructor(private readonly actor:HqHeroActor){
    this.socket=new TransformNode(actor.name+":cargo-socket",actor.anchor.getScene());
    this.socket.rotationQuaternion=Quaternion.Identity();
    this.sockets=new HqHeroSockets(actor.skeleton);
  }
  attach(meshes:readonly Mesh[],hand:HqHand|"Both"):void{
    const live=[...new Set(meshes.filter(mesh=>!mesh.isDisposed()))];
    if(live.length!==this.borrowed.length||live.some((mesh,i)=>this.borrowed[i].mesh!==mesh)){
      this.restore();
      for(const [i,mesh] of live.entries()){
        this.borrowed.push({mesh,parent:mesh.parent,position:mesh.position.clone(),
          rotation:mesh.rotation.clone(),quaternion:mesh.rotationQuaternion?.clone()??null,scaling:mesh.scaling.clone()});
        mesh.parent=this.socket;
        // Preserve the actual stock clones and authored size; distribute
        // their centers around the grip. Exact bulky-item fit is provisional.
        mesh.position.set(.03+.13*(i%2),-.10*Math.floor(i/2),.03-.13*(i%2));
        mesh.rotationQuaternion=null;
        mesh.rotation.set(0,0,0);
      }
    }
    this.hand=hand;
    this.update();
  }
  update():void{
    if(!this.borrowed.some(b=>!b.mesh.isDisposed()))return;
    const right=this.sockets.hand(this.hand==="Left"?"Left":"Right");
    const left=this.hand==="Both"?this.sockets.hand("Left"):null;
    const frame=this.hand==="Both"?(right&&left?hqTwoHandSpearFrame(right,left):null):right;
    if(!frame)throw Error("Missing animated merchandise grip");
    this.socket.position.copyFrom(left&&right?Vector3.Center(right.center,left.center):frame.center);
    this.socket.rotationQuaternion!.copyFrom(frame.rotation);
    this.socket.computeWorldMatrix(true);
  }
  restore():void{
    const borrowed=this.borrowed;
    this.borrowed=[];
    for(const b of borrowed){
      if(b.mesh.isDisposed())continue;
      b.mesh.parent=b.parent;
      b.mesh.position.copyFrom(b.position);
      b.mesh.rotation.copyFrom(b.rotation);
      b.mesh.rotationQuaternion=b.quaternion;
      b.mesh.scaling.copyFrom(b.scaling);
    }
  }
  dispose():void{this.restore();this.socket.dispose();}
}
