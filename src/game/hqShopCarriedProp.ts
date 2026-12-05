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
  private borrowed:Borrowed|null=null;
  private hand:HqHand|"Both"="Right";
  constructor(private readonly actor:HqHeroActor){
    this.socket=new TransformNode(actor.name+":cargo-socket",actor.anchor.getScene());
    this.socket.rotationQuaternion=Quaternion.Identity();
    this.sockets=new HqHeroSockets(actor.skeleton);
  }
  attach(mesh:Mesh,hand:HqHand|"Both"):void{
    if(this.borrowed?.mesh!==mesh){
      this.restore();
      this.borrowed={mesh,parent:mesh.parent,position:mesh.position.clone(),
        rotation:mesh.rotation.clone(),quaternion:mesh.rotationQuaternion?.clone()??null,scaling:mesh.scaling.clone()};
      mesh.parent=this.socket;
      mesh.position.set(.03,0,.03);
      mesh.rotationQuaternion=null;
      mesh.rotation.set(0,0,0);
    }
    this.hand=hand;
    this.update();
  }
  update():void{
    if(!this.borrowed||this.borrowed.mesh.isDisposed())return;
    const right=this.sockets.hand(this.hand==="Left"?"Left":"Right");
    const left=this.hand==="Both"?this.sockets.hand("Left"):null;
    const frame=this.hand==="Both"?(right&&left?hqTwoHandSpearFrame(right,left):null):right;
    if(!frame)throw Error("Missing animated merchandise grip");
    this.socket.position.copyFrom(left&&right?Vector3.Center(right.center,left.center):frame.center);
    this.socket.rotationQuaternion!.copyFrom(frame.rotation);
    this.socket.computeWorldMatrix(true);
  }
  restore():void{
    const b=this.borrowed;
    this.borrowed=null;
    if(!b||b.mesh.isDisposed())return;
    b.mesh.parent=b.parent;
    b.mesh.position.copyFrom(b.position);
    b.mesh.rotation.copyFrom(b.rotation);
    b.mesh.rotationQuaternion=b.quaternion;
    b.mesh.scaling.copyFrom(b.scaling);
  }
  dispose():void{this.restore();this.socket.dispose();}
}
