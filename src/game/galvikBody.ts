import type {AssetContainer} from "@babylonjs/core/assetContainer";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Scene} from "@babylonjs/core/scene";
import {metal} from "./arenaDressing.ts";
import {fitBoots,fallingAsh,MerchantCoat} from "./galvikCoat.ts";
import {HqRuntimeHeadAssets} from "./hqHeroRuntimeFace.ts";
import {loadHqRuntimeGlb} from "./hqHeroRuntimeGlb.ts";
import {findArm,orientRigPalm,reachRigWrist,rotateWorldAxis} from "./tettelArmPose.ts";
import {visionHead} from "./visionHead.ts";

export type HandTarget={wrist:Vector3;forward:Vector3;palm:Vector3;curl:number;contact?:{point:Vector3;amount:number}};
export type BodyPose={
  hands?:readonly HandTarget[];
  stride?:number;
  seated?:boolean|number;
  resting?:boolean;
  dragged?:boolean;
  ash?:number;
  eye?:number;
  jaw?:number;
  nod?:number;
  time?:number;
};
const point=(node:TransformNode)=>node.computeWorldMatrix(true).getTranslation();
const axis=(root:TransformNode,p:Vector3)=>Vector3.TransformNormal(p,root.getWorldMatrix()).normalize();

/** One skin with two viewing modes. A head is only needed when the lens
 * is outside the actor. Socket frames are in metres, relative to the feet. */
export function createGalvikBody(scene:Scene,name:string,external:boolean|"elder"=false){
  const root=new TransformNode(name,scene);
  const pivot=new TransformNode(name+"-scale",scene);
  pivot.parent=root;pivot.scaling.setAll(1.94);pivot.setEnabled(false);
  const sockets=[-1,1].map(side=>{
    const cuff=new TransformNode(name+"-cuff-"+side,scene),grip=new TransformNode(name+"-grip-"+side,scene);
    cuff.parent=root;grip.parent=root;
    return {cuff,grip,side};
  });
  const mat=metal(scene,name+"-cloth","#ffffff",.065),coat=new MerchantCoat(mat);
  const assets=external?new HqRuntimeHeadAssets(import.meta.env.BASE_URL):null;
  let dust:ReturnType<typeof fallingAsh>|undefined;
  let model:AssetContainer|undefined,apply:((pose:BodyPose)=>void)|undefined;
  let disposed=false,settled=false,failed=false;
  const dispose=()=>{
    if(disposed)return;
    disposed=true;release.remove();
    assets?.dispose();dust?.dispose();model?.dispose();root.dispose();mat.dispose();
    model=undefined;apply=undefined;
  };
  const release=scene.onDisposeObservable.addOnce(dispose);
  async function load(){
    const instance=await loadHqRuntimeGlb(import.meta.env.BASE_URL+import.meta.env.GALVIK_RIG,scene,true);
    if(disposed||scene.isDisposed){instance.dispose();return;}
    model=instance;
    const mesh=instance.meshes.find(m=>m.skeleton);
    const nodes=instance.skeletons[0].bones.map(b=>b.getTransformNode()!);
    if(!(mesh instanceof Mesh)||nodes.length!==65||nodes.some(n=>!n))throw Error("Missing merchant skin");
    const rig=instance.transformNodes.find(n=>n.name==="Armature")!;
    const joint=(key:string)=>nodes.find(n=>n.name==="mixamorig:"+key)!;
    const rest=nodes.map(n=>n.rotationQuaternion!.clone());
    const sides=(["Left","Right"] as const).map((side,i)=>{
      const arm=findArm(nodes,side)!;
      const fingers=["Index","Middle","Ring","Pinky","Thumb"].map(f=>
        [1,2,3].map(k=>joint(side+"Hand"+f+k)));
      return {arm,fingers,tip:joint(side+"HandMiddle4"),hip:joint(side+"UpLeg"),
        knee:joint(side+"Leg"),foot:joint(side+"Foot"),...sockets[i]};
    });
    instance.addAllToScene();
    for(const node of instance.rootNodes)node.parent=pivot;
    for(const m of instance.meshes){m.isPickable=false;m.checkCollisions=false;}
    mesh.name=name+"-skin";mesh.material=mat;
    // Keep the entire original head as an outage fallback until the face is
    // ready. Clip the source at the collar without touching weights or bones.
    let face:Awaited<ReturnType<typeof visionHead>>;
    let eyes:TransformNode|undefined;
    if(assets){
      eyes=new TransformNode(name+"-eyes",scene);eyes.parent=root;
      eyes.position.set(0,1.698,-.008);
      try{face=await visionHead(assets,eyes,external==="elder"?"elder":"galvik");}
      catch(e){if(!disposed)console.warn("Galvik head unavailable",e);}
      if(disposed)return;
      if(!face)eyes.dispose();
    }
    const v=mesh.getVerticesData("position")!,indices=mesh.getIndices()!;
    const keep:number[]=[];
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      if((!external||face)&&Math.min(v[a*3+1],v[b*3+1],v[c*3+1])>(external?.813:.789))continue;
      if(Math.max(v[a*3+1],v[b*3+1],v[c*3+1])<.06)continue;
      keep.push(a,b,c);
    }
    mesh.setIndices(keep);
    fitBoots(mesh);
    apply=pose=>{
      const matrix=root.computeWorldMatrix(true),inverse=matrix.clone().invert();
      const right=axis(root,Vector3.Right());
      for(let i=0;i<nodes.length;i++)nodes[i].rotationQuaternion!.copyFrom(rest[i]);
      const burn=coat.burn=pose.ash??0;
      const chains:Vector3[][]=[];
      for(const [i,{arm,side,fingers,hip,knee,foot,cuff,grip,tip}] of sides.entries()){
        const stride=-side*(pose.stride??0);
        const seated=Number(pose.seated??0);
        rotateWorldAxis(hip,right,stride*(1-seated)-1.49*seated);
        rotateWorldAxis(knee,right,Math.max(0,stride)*.52*(1-seated)+1.54*seated);
        if(pose.resting)rotateWorldAxis(hip,axis(root,Vector3.Forward()),-side*.119);
        const target=pose.hands?.[i]??(pose.dragged?
          {wrist:new Vector3(side*.301,.998,.077),forward:new Vector3(.018,-1,-.12),palm:new Vector3(-side,0,0),curl:.41}:
          pose.seated?
          {wrist:new Vector3(side*.134,1.205,.34),forward:new Vector3(-side*.65,-.16,.65),palm:new Vector3(0,-1,0),curl:.32}:
          {wrist:new Vector3(side*.142,1.154+side*.03,.163+side*.047),forward:new Vector3(-side,-.23,-.07),palm:new Vector3(0,0,-1),curl:.24});
        const goal=Vector3.TransformCoordinates(target.wrist,matrix);
        const pole=axis(root,new Vector3(side*.69,-1,-.38));
        reachRigWrist(arm,goal,pole);
        const forward=axis(root,target.forward),palm=axis(root,target.palm);
        orientRigPalm(rig,arm,palm,1,forward);
        // The socket sits inside the curled fingers. Compensate for the
        // actual posed palm length, including the rig's reflected parent.
        const grasp=()=>Vector3.Lerp(point(arm.hand),point(fingers[1][0]),.74).addInPlace(palm.scale(.038));
        if(target.contact){
          const error=target.contact.point.subtract(grasp()).scaleInPlace(target.contact.amount);
          reachRigWrist(arm,point(arm.hand).addInPlace(error),pole);
          orientRigPalm(rig,arm,palm,1,forward);
        }
        const bend=Vector3.Cross(forward,palm).normalize();
        for(const [f,digits] of fingers.entries()){
          const amount=target.curl*(f===4?.72:.84+f*.08);
          for(const [k,digit] of digits.entries())rotateWorldAxis(digit,bend,amount*[.87,1.1,.69][k]);
        }
        const wrist=point(arm.hand),fore=point(arm.fore);
        Vector3.TransformCoordinatesToRef(Vector3.Lerp(wrist,fore,.27),inverse,cuff.position);
        const sleeve=Vector3.TransformNormal(wrist.subtract(fore),inverse).normalize();
        cuff.rotation.set(Math.acos(Math.max(-1,Math.min(1,sleeve.y))),Math.atan2(sleeve.x,sleeve.z),0);
        Vector3.TransformCoordinatesToRef(grasp(),inverse,grip.position);
        if(burn>0)chains.push([point(tip),wrist,fore,point(arm.upper),point(hip),point(foot)]);
      }
      if(burn>0)dust??=fallingAsh(scene);
      dust?.update(burn,chains);
      if(face&&eyes){
        eyes.rotation.x=pose.nod??0;
        face(pose.time??0,pose.jaw??0,0,pose.eye??0);
      }
      pivot.setEnabled(burn<.965);
    };
  }
  const ready=load().catch(error=>{
    if(!disposed&&!scene.isDisposed){
      failed=true;console.warn("Merchant skin unavailable",error);
      model?.dispose();model=undefined;
    }
  }).finally(()=>{settled=true;});
  return {root,sockets,ready,get settled(){return settled;},get available(){return !!apply&&!failed&&!disposed;},
    pose(pose:BodyPose){if(!disposed)apply?.(pose);},dispose};
}
