import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {Vector3,Matrix} from "@babylonjs/core/Maths/math.vector";
import {contact} from "./arenaDressing.ts";
import {CELLAR_FLOOR_Y} from "./cellarRoom.ts";
import {TABLE_DIORAMA_WELL} from "./tableDioramaGeometry.ts";
import {tableWalk,TABLE_STANCE} from "./tableWalk.ts";
import {worldPoint} from "./escapePassage.ts";
import {createTettelVisual} from "./tettelVisual.ts";
import {TETTEL_BIND_FACE_FORWARD_LOCAL,aimBone,findArm,orientRigPalm,reachRigWrist,rotateWorldAxis} from "./tettelArmPose.ts";
import {ease} from "./escapeJourney.ts";
import type {EscapeContext,EscapeStage} from "./escapeStage.ts";

// The disposable set is in Galvik's walking metres. Transform the lens
// instead of rescaling the actual cellar, its furniture or its inhabitants.
// Identical near/far ratios preserve depth across the two passes, including
// the real table rim in front of Tettel's legs.
export function atTable({scene,lens,lamp}:EscapeStage,{shop,state,table}:EscapeContext,centre:number){
  if(!table)throw Error("Missing cellar table");
  const {visuals,floor}=table();
  const placement=state.cellarTable;
  const near=new Vector3(placement.x,CELLAR_FLOOR_Y+1,placement.z);
  const lensInShop=new FreeCamera("in-the-well",near.clone(),shop);
  const worker=createTettelVisual(scene,"table");
  const root=worker.root;
  const shadow=contact(scene,0,.03,0,8,7);
  const ground=TABLE_DIORAMA_WELL.floorY+.0017;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const fill=lamp(0,0,0,"#ffdda5",1.24,1);
  let frame:ReturnType<typeof tableWalk>;
  let stage:ReturnType<typeof visuals.prepareWalk>=null;
  let loaded=false,available=false,rig:ReturnType<typeof workHands>|undefined;
  let yaw=0,clock=0;
  const position=new Vector3();
  void worker.ready.then(ok=>{
    if(scene.isDisposed||root.isDisposed())return;
    loaded=true;available=ok;
    if(ok)rig=workHands(worker);
    root.setEnabled(available&&frame?.stance!=null);
  });
  const ready=(expired=false):boolean|"unavailable"=>{
    if(!frame){
      stage=visuals.prepareWalk(floor,expired);
      if(!stage||stage.layout.floor!==floor)return expired?"unavailable":false;
      frame=tableWalk(stage.layout,state);
      if(!frame)return "unavailable";
      const {scale,x,z,side,stance}=frame;
      const at=worldPoint({...placement,yaw:placement.rotation*Math.PI/2},x,z);
      yaw=placement.rotation*Math.PI/2+(side<0?Math.PI:0);
      position.set(at.x,ground+CELLAR_FLOOR_Y,at.z);
      if(stance===null){
        root.setEnabled(false);shadow.setEnabled(false);
      }else{
        root.rotation.y=Math.PI;
        root.scaling.setAll(1/scale);
        root.position.set((stance-x)*side/scale,-ground/scale,centre+(TABLE_STANCE-side*z)/scale);
        root.setEnabled(available);
      }
      fill.position.set(-.34/scale,.55/scale,.11/scale);fill.range=1.36/scale;
      lens.maxZ=38/scale;
      scene.autoClear=scene.autoClearDepthAndStencil=false;
    }
    return frame.stance===null||loaded;
  };
  function render(){
    if(!frame){scene.render();return;}
    const {scale}=frame,p=lens.position.clone(),r=lens.rotation.clone();
    const descent=reduced.matches?0:1-ease(clock,0,1.96);
    // Descend onto the selected room from above its real neighbours.
    lens.position.y+=descent*.51/scale;
    lens.position.z-=descent*.66/scale;
    lens.rotation.x+=(.28-r.x)*descent;
    const at=worldPoint({x:position.x,z:position.z,yaw},lens.position.x*scale,(lens.position.z-centre)*scale);
    lensInShop.position.set(at.x,position.y+lens.position.y*scale,at.z);
    lensInShop.rotation.copyFrom(lens.rotation);lensInShop.rotation.y+=yaw;
    lensInShop.minZ=lens.minZ*scale;lensInShop.maxZ=lens.maxZ*scale;lensInShop.fov=lens.fov;
    const original=shop.activeCamera;
    // Leave the actual stone grid in place. Retire the duplicate cast,
    // oversized stairs and floating floor label for the borrowed shot only.
    const hidden=stage?[stage.art,stage.label].filter(m=>m.isEnabled(false)):[];
    try{
      shop.activeCamera=lensInShop;
      for(const node of hidden)node.setEnabled(false);
      shop.render();
      scene.render();
    }finally{
      for(const node of hidden)node.setEnabled(true);
      shop.activeCamera=original;
      lens.position.copyFrom(p);lens.rotation.copyFrom(r);
    }
  }
  return {
    render,castReady:ready,
    metres:(length:number)=>length/(frame?.scale??.009),
    pose(time:number,target:Vector3,reach:number,paper?:Vector3){
      clock=time;
      if(!frame||frame.stance===null)return;
      const {scale}=frame;
      const focus=Vector3.Lerp(lens.position,target,reach);
      worker.animate("cashier",time,0,null,Infinity,Math.atan2(root.position.x-focus.x,
        root.position.z-focus.z),-.2,"table");
      worker.standOn(()=>-ground/scale);
      rig?.(target,focus,reach,paper,scale);
      shadow.position.set(target.x,.036,target.z);
      shadow.visibility=.72*reach;
      shadow.scaling.setAll(1.6-.61*reach);
    },
    dispose(){worker.dispose();lensInShop.dispose();},
  };
}

function workHands(worker:ReturnType<typeof createTettelVisual>){
  const nodes=worker.root.getChildTransformNodes();
  const origin=nodes.find(n=>n.name==="Armature");
  const spine=nodes.find(n=>n.name==="mixamorig:Spine");
  const right=findArm(nodes,"Right"),left=findArm(nodes,"Left");
  if(!origin||!spine||!right||!left)return;
  const head=nodes.find(n=>n.name==="mixamorig:Head");
  function hand(side:"Right"|"Left",arm:NonNullable<typeof right>){
    const chain=nodes.filter(n=>n.name.startsWith("mixamorig:"+side+"HandIndex"))
      .sort((a,b)=>a.name.localeCompare(b.name));
    // Measured lowest points of the animated pads relative to Index4.
    // The Tripo skin and weights are slightly asymmetric, in metres.
    const pad=side==="Right"?new Vector3(-.0157,.0051,.0319):new Vector3(.0179,.0066,.0277);
    const pole=new Vector3(arm.side,-.46,.12);
    const down=new Vector3(0,-.85,-.54);
    const at=(i:number)=>chain[i].computeWorldMatrix(true).getTranslation();
    return (tip:Vector3,scale:number)=>{
      if(chain.length!==4)return;
      // Preserve source bone lengths. First extend the index along the
      // palm, then compensate the wrist for the real fingertip offset.
      // Rear chambers on some seeds sit further inside the well.
      // Reach forward from the wrist instead of extending either bone.
      const distance=(worker.root.position.z-tip.z)*scale;
      const extension=ease(distance,.75,1.08);
      const tilt=Matrix.RotationX(.78*extension+.19*ease(tip.y*scale,.14,.27)*ease(distance,.72,.90));
      const end=tip.subtract(Vector3.TransformNormal(pad,tilt).scale(1/scale));
      const offset=Vector3.TransformNormal(new Vector3(arm.side*.054,.38,.123),tilt);
      const goal=end.add(offset.scale(1/scale));
      const aim=()=>{
        reachRigWrist(arm,goal,pole);
        orientRigPalm(origin!,arm,Vector3.TransformNormal(Vector3.Down(),tilt),1,Vector3.TransformNormal(down,tilt));
      };
      aim();
      const direction=Vector3.TransformNormal(new Vector3(-arm.side*.1,-1,.012),tilt);
      for(let i=0;i<3;i++)aimBone(chain[i],at(i).add(direction),1);
      for(const finger of arm.fingerRoots){
        if(!finger.name.endsWith("Index1")&&!finger.name.endsWith("Thumb1"))
          rotateWorldAxis(finger,Vector3.Right(),-1.10-.36*extension);
      }
      goal.addInPlace(end.subtract(at(3)));
      aim();
    };
  }
  const tap=hand("Right",right),slide=hand("Left",left);
  return (target:Vector3,focus:Vector3,reach:number,paper:Vector3|undefined,scale:number)=>{
    const raising=ease(target.y*scale,.07,.29);
    const stretch=ease((worker.root.position.z-target.z)*scale,.96,1.12)*reach;
    rotateWorldAxis(spine,Vector3.Right(),-.36-.29*reach+.28*raising-(paper?.245:.215)*stretch);
    if(head){
      const world=head.computeWorldMatrix(true);
      const face=Vector3.TransformNormal(TETTEL_BIND_FACE_FORWARD_LOCAL,world).normalize();
      const sight=focus.subtract(world.getTranslation()).normalize();
      const axis=Vector3.Cross(face,sight);
      if(axis.lengthSquared()>1e-8)
        rotateWorldAxis(head,axis.normalize(),Math.min(.74,Math.acos(Math.min(1,Vector3.Dot(face,sight)))));
    }
    const hover=new Vector3(-.26/scale,.21/scale,worker.root.position.z-.53/scale);
    tap(Vector3.Lerp(hover,target,reach),scale);
    hover.x*=-1;
    slide(paper??hover,scale);
  };
}
