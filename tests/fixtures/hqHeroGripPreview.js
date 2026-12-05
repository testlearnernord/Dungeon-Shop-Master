/** Review-only grip proxies; neither gear models nor gameplay attachment contracts. */
import {Color3,MeshBuilder,Quaternion,StandardMaterial,TransformNode,Vector3} from "@babylonjs/core";

export function createGripPreview(scene,skeleton,label){
  const roots=new Map(),hands={};
  for(const side of ["Left","Right"]){
    hands[side]=Object.fromEntries(["","Index1","Middle1","Pinky1","Thumb1"].map(suffix=>{
      const name="mixamorig:"+side+"Hand"+suffix;
      const node=skeleton.bones.find(b=>b.name===name)?.getTransformNode();
      if(!node)throw Error(label+": missing linked grip landmark "+name);
      return [suffix||"Palm",node];
    }));
  }
  const material=(name,color)=>{const m=new StandardMaterial(label+name,scene);m.diffuseColor=Color3.FromHexString(color);return m;};
  const steel=material("-proxy-steel","#b3c5ce"),wood=material("-proxy-wood","#8d5e36"),gold=material("-proxy-gold","#d5ae6a"),orb=material("-proxy-orb","#7089d7");
  const addRoot=(name,side)=>{
    const root=new TransformNode(label+"-proxy-"+name,scene);root.rotationQuaternion=Quaternion.Identity();
    root.setEnabled(false);roots.set(name,{root,side});return root;
  };
  const part=(root,mesh,material,x,y,z)=>{mesh.parent=root;mesh.position.set(x,y,z);mesh.material=material;mesh.isPickable=false;return mesh;};
  const box=(root,name,w,h,d,x,y,z,mat)=>part(root,MeshBuilder.CreateBox(label+name,{width:w,height:h,depth:d},scene),mat,x,y,z);
  const cylinder=(root,name,h,d,x,y,z,mat,top=d)=>part(root,MeshBuilder.CreateCylinder(label+name,{height:h,diameterTop:top,diameterBottom:d,tessellation:12},scene),mat,x,y,z);
  const sword=addRoot("sword","Right");
  cylinder(sword,"-sword-grip",.075,.022,0,0,0,wood);
  box(sword,"-sword-guard",.09,.018,.025,0,.045,0,gold);
  box(sword,"-sword-blade",.034,.34,.013,0,.223,0,steel);
  const shield=addRoot("shield","Left");
  box(shield,"-shield",.19,.25,.035,0,0,.042,steel);
  box(shield,"-shield-rib",.025,.22,.012,0,0,.065,gold);
  const spear=addRoot("spear","Right");
  cylinder(spear,"-spear-shaft",.75,.019,0,.12,0,wood);
  cylinder(spear,"-spear-tip",.12,.048,0,.555,0,steel,0);
  const staff=addRoot("staff","Right");
  cylinder(staff,"-staff-shaft",.64,.025,0,.12,0,wood);
  part(staff,MeshBuilder.CreateSphere(label+"-staff-orb",{diameter:.075,segments:12},scene),orb,0,.47,0);
  const kinds={none:[],"sword-shield":["sword","shield"],spear:["spear"],"spear-two-hand":["spear"],staff:["staff"]};
  let selected="none";
  function select(kind){
    if(!Object.hasOwn(kinds,kind))throw Error("Unknown grip preview "+kind);
    selected=kind;for(const [name,x] of roots)x.root.setEnabled(kinds[kind].includes(name));
  }
  const point=node=>{node.computeWorldMatrix(true);return node.getAbsolutePosition().clone();};
  function handFrame(side){
    const h=hands[side],palm=point(h.Palm),index=point(h.Index1),middle=point(h.Middle1),pinky=point(h.Pinky1),thumb=point(h.Thumb1);
    // Across-palm shaft axis; remove its component from wrist-to-knuckle direction.
    // These provisional geometric sockets intentionally do not curl or repair fingers.
    const y=index.subtract(pinky),x=middle.subtract(palm);
    if(y.lengthSquared()<1e-10)return null;
    y.normalize();x.subtractInPlace(y.scale(Vector3.Dot(x,y)));
    if(x.lengthSquared()<1e-10)return null;
    x.normalize();const z=Vector3.Cross(x,y).normalize();
    const center=Vector3.Lerp(Vector3.Lerp(index,pinky,.5),thumb,.2);
    return {center,axis:y,across:x,rotation:Quaternion.RotationQuaternionFromAxis(x,y,z)};
  }
  function frameFor(name,side){
    const frame=handFrame(side);
    if(!frame||name!=="spear"||selected!=="spear-two-hand")return frame;
    const left=handFrame("Left");
    if(!left)return null;
    const y=left.center.subtract(frame.center);
    if(y.lengthSquared()<1e-8)return null;
    y.normalize();
    // The forward shaft axis connects the two grip centers. Neither hand moves.
    const x=frame.across.subtract(y.scale(Vector3.Dot(frame.across,y)));
    if(x.lengthSquared()<1e-8)return null;
    x.normalize();
    const z=Vector3.Cross(x,y).normalize();
    return {center:frame.center,axis:y,across:x,rotation:Quaternion.RotationQuaternionFromAxis(x,y,z)};
  }
  function update(){
    for(const name of kinds[selected]){
      const {root,side}=roots.get(name),frame=frameFor(name,side);
      if(!frame){root.setEnabled(false);continue;}
      root.setEnabled(true);root.position.copyFrom(frame.center);root.rotationQuaternion.copyFrom(frame.rotation);root.computeWorldMatrix(true);
    }
  }
  function snapshot(){
    return kinds[selected].map(name=>{
      const {root,side}=roots.get(name),frame=frameFor(name,side);
      const right=name==="spear"?handFrame("Right"):null,left=name==="spear"?handFrame("Left"):null;
      let spearFit=null;
      if(frame&&right&&left){
        const delta=left.center.subtract(frame.center),along=Vector3.Dot(delta,frame.axis);
        spearFit={handSeparation:delta.length(),leftAxisDistance:delta.subtract(frame.axis.scale(along)).length(),
          leftAlongShaft:along,leftWithinShaft:along>=-.255&&along<=.495,
          rightPalmAxisAlignment:Math.abs(Vector3.Dot(frame.axis,right.axis)),leftPalmAxisAlignment:Math.abs(Vector3.Dot(frame.axis,left.axis))};
      }
      return {name,side,enabled:root.isEnabled(),position:root.position.asArray(),rotation:root.rotationQuaternion.asArray(),gripError:frame?Vector3.Distance(root.position,frame.center):null,spearFit};
    });
  }
  return {select,update,snapshot};
}
