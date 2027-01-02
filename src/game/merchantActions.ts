import {createGalvikBody,type HandTarget} from "./galvikBody.ts";
import {ease} from "./escapeJourney.ts";
import type {bindings} from "./escapeBindings.ts";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { SHELF_GOODS, type ItemId } from "./economy.ts";
import {getShopStockTemplates,cloneShopStockModel} from "./shopStockAssets.ts";
import { merchantActionPose, merchantGaitPose, merchantWalkDistance, type MerchantAction } from "./merchantMotion.ts";

export type MerchantView={
  ash?:number;
  seated?:boolean|number;
  boundSeat?:{anchor:TransformNode;lift:number;pose:(cuffs:readonly TransformNode[])=>void};
  contact?:{point:Vector3;amount:number;clasp?:boolean};
  embrace?:{points:readonly Vector3[];amount:number};
  fishing?:Vector3;
};

export type {MerchantAction} from "./merchantMotion.ts";

/** First-person hands + a grounded lower body. Body geometry follows the
 * camera's world position/yaw but NOT its pitch, so looking down reveals
 * actual legs and boots instead of feet glued to the screen. */
export function createMerchantActions(
  scene:Scene,camera:UniversalCamera,enabled:()=>boolean,volume:()=>number,
  isShopView:()=>boolean=()=>true,
  vision?:()=>MerchantView,
  cords?:ReturnType<typeof bindings>,
){
  const actor=createGalvikBody(scene,"galvik-grounded-body");
  const bodyRoot=actor.root;
  bodyRoot.setEnabled(false);
  const grips=actor.sockets.map(s=>s.grip);
  const cuffs=actor.sockets.map(s=>s.cuff);
  const wood=new StandardMaterial("galvik-pickaxe-wood",scene);
  wood.diffuseColor=new Color3(.30,.19,.12);
  const iron=new StandardMaterial("galvik-pickaxe-iron",scene);
  iron.diffuseColor=new Color3(.48,.48,.46);
  const coins=new StandardMaterial("galvik-coins",scene);
  coins.diffuseColor=new Color3(.86,.65,.20);
  coins.specularColor=new Color3(.5,.4,.2);
  const materials=[wood,iron,coins];
  const meshes:Mesh[]=[];
  const box=(name:string,size:{width:number;height:number;depth:number},
    parent:TransformNode,at:[number,number,number],mat:StandardMaterial):Mesh=>{
    const mesh=MeshBuilder.CreateBox(name,size,scene);
    mesh.parent=parent;mesh.position=new Vector3(...at);
    mesh.material=mat;mesh.isPickable=false;mesh.checkCollisions=false;
    meshes.push(mesh);return mesh;
  };
  const cylinder=(name:string,height:number,diameter:number,parent:TransformNode,
    at:[number,number,number],mat:StandardMaterial):Mesh=>{
    const mesh=MeshBuilder.CreateCylinder(name,{height,diameter},scene);
    mesh.parent=parent;mesh.position=new Vector3(...at);
    mesh.material=mat;mesh.isPickable=false;mesh.checkCollisions=false;
    meshes.push(mesh);return mesh;
  };
  const sphere=(name:string,diameter:number,parent:TransformNode,
    at:[number,number,number],mat:StandardMaterial):Mesh=>{
    const mesh=MeshBuilder.CreateSphere(name,{diameter,segments:8},scene);
    mesh.parent=parent;mesh.position=new Vector3(...at);
    mesh.material=mat;mesh.isPickable=false;mesh.checkCollisions=false;
    meshes.push(mesh);return mesh;
  };
  const pickGrip=new TransformNode("galvik-pick-grip",scene);
  pickGrip.parent=grips[1];
  const pickHandle=cylinder("galvik-pick-handle",.98,.075,pickGrip,
    [0,.43,0],wood);
  pickHandle.rotation.z=-.08;
  box("galvik-pick-head",{width:.72,height:.12,depth:.14},
    pickGrip,[0,.88,0],iron);
  for(const side of [-1,1]){
    const tooth=MeshBuilder.CreateCylinder("galvik-pick-tooth-"+side,{
      height:.40,diameterTop:0,diameterBottom:.14,tessellation:8,
    },scene);
    tooth.parent=pickGrip;
    tooth.position.set(side*.54,.87,0);
    // The tapered point faces away from the center of the iron head.
    tooth.rotation.z=side===-1?Math.PI/2:-Math.PI/2;
    tooth.material=iron;
    tooth.isPickable=false;
    tooth.checkCollisions=false;
    meshes.push(tooth);
  }
  const pickParts=meshes.filter(m=>m.name.startsWith("galvik-pick-"));
  // Use the same item-specific GLB templates as the shelf and the customers.
  // Hold only one cosmetic instance, and latch the successfully transferred
  // item at the action boundary, not the next inventory selection.
  let held:Mesh|null=null,heldId:ItemId|null=null;
  let templates:ReadonlyMap<ItemId,Mesh>|null=null,disposed=false;
  if(camera.name==="player-camera")void getShopStockTemplates(scene).then(stock=>{
    if(!disposed&&!scene.isDisposed)templates=stock;
  }).catch(error=>console.error("Galvik stock GLB loading failed",error));
  const coin=sphere("galvik-held-coin",.061,grips[0],[.009,0,-.008],coins);
  coin.scaling.set(1,.17,1);coin.rotation.x=-.14;
  const setItems=(visible:boolean)=>{
    if(!held&&heldId&&templates){
      const item=SHELF_GOODS.find(entry=>entry.id===heldId);
      const template=templates.get(heldId);
      if(item&&template){
        held=cloneShopStockModel(template,"galvik-held-stock");
        held.parent=grips[1];
        const weapon=item.kind==="weapon",armor=item.kind==="armor";
        const scale=weapon?.72:armor?.68:.78;
        held.scaling.setAll(scale);
        // Assets sit on their local shelf origin; bring their centre towards
        // the palm instead of anchoring the bottom of a tall vest to it.
        const center=template.getBoundingInfo().boundingBox.center;
        held.position.set(-center.x*scale,(weapon?.05:center.y*scale)-center.y*scale,-center.z*scale);
        held.rotation.set(weapon?-.12:0,0,weapon?.32:0);
        held.metadata={...held.metadata,heldItemId:heldId};
      }
    }
    if(held)held.setEnabled(visible);
  };

  let context:AudioContext|null=null;
  const tone=(frequency:number,time:number,duration:number,level:number,
    wave:OscillatorType="triangle")=>{
    if(!context)return;
    const osc=context.createOscillator(),gain=context.createGain();
    osc.type=wave;
    osc.frequency.setValueAtTime(Math.max(40,frequency),time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40,frequency*.55),time+duration);
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,level),time+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    osc.connect(gain);gain.connect(context.destination);
    osc.start(time);osc.stop(time+duration+.015);
  };
  const sound=(kind:MerchantAction|"step")=>{
    // Checkout already has a dedicated QTE + coin SFX system: one cash
    // transaction must not trigger two different audio chimes.
    if(kind==="checkout"||!enabled()||volume()<=0)return;
    try{
      context??=new AudioContext();
      if(context.state==="suspended")void context.resume().catch(()=>{});
      const at=context.currentTime;
      const level=Math.min(.11,volume()*.09);
      if(kind==="mine"){
        // Impact follows the visible overhead strike instead of playing
        // as soon as the mouse button begins the wind-up.
        tone(115,at+.30,.14,level,"sawtooth");
        tone(77,at+.35,.19,level*.7,"triangle");
      }else if(kind==="stock"){
        tone(180,at,.09,level*.48);
        tone(240,at+.09,.12,level*.30);
      }else if(kind==="destock"){
        tone(245,at,.09,level*.38);
        tone(150,at+.09,.12,level*.35);
      }else{
        tone(88,at,.07,level*.16);
        tone(130,at+.026,.06,level*.09);
      }
    }catch{/* Optional synthesized sound cannot break inventory actions. */}
  };

  let action:MerchantAction|null=null,started=0;
  const durations:Record<MerchantAction,number>={
    stock:480,destock:480,mine:650,checkout:520,
  };
  let distanceWalked=0,lastFootstep=0,lastX=camera.position.x,lastZ=camera.position.z;
  let lastShow=false;
  const observer=scene.onBeforeRenderObservable.add(()=>{
    const view=vision?.()??{};
    const show=actor.available&&(isShopView()||!!view.fishing)&&!document.querySelector("dialog[open]:not(#cashier-overlay)");
    if(lastShow!==show){
      bodyRoot.setEnabled(show);lastShow=show;
    }
    if(!show){
      lastX=camera.position.x;lastZ=camera.position.z;return;
    }
    const now=performance.now();
    const moved=Math.hypot(camera.position.x-lastX,camera.position.z-lastZ);
    lastX=camera.position.x;lastZ=camera.position.z;
    const yaw=camera.rotation.y,seat=!!view.seated;
    const step=merchantWalkDistance(moved,seat);
    distanceWalked+=step;
    const gait=merchantGaitPose(distanceWalked,step>0);
    const bound=view.boundSeat;
    bodyRoot.parent=bound?.anchor??null;
    bodyRoot.rotation.y=bound?0:yaw;
    const lean=seat||view.fishing||view.contact||view.embrace?0:.075*ease(camera.rotation.x,.82,1.5);
    const eyeOffset=.085+lean;
    if(bound)bodyRoot.position.setAll(0);
    else bodyRoot.position.set(camera.position.x-eyeOffset*Math.sin(yaw),camera.position.y-1.7+gait.sway,
      camera.position.z-eyeOffset*Math.cos(yaw));
    bodyRoot.computeWorldMatrix(true);
    if(step>0&&distanceWalked-lastFootstep>=.53){
      lastFootstep=distanceWalked;sound("step");
    }
    let elapsed=action?(now-started)/durations[action]:1;
    if(action&&elapsed>=1){action=null;elapsed=1;}
    const pose=merchantActionPose(action,elapsed);
    const ash=view.ash??0,heat=ease(ash,0,.22),strain=cords?.strain??0;
    const hands=actor.sockets.map(({side},i):HandTarget=>{
      const pitch=i?pose.rightPitch:pose.leftPitch;
      const tool=i===1&&pose.toolVisible;
      const lift=Math.max(strain,heat);
      const work=tool?1:Math.abs(pitch);
      const breath=.007*Math.sin(now*.002)*side;
      const forward=new Vector3(-side*.21,-.91,1);
      const palm=new Vector3(-side,.19,.015);
      const wrist=new Vector3(side*(.295-.089*work),1.076+breath-.028*side*gait.leftSwing,.17);
      let curl=.26;
      if(tool){
        wrist.set(.237,1.48-.275*Math.sin(pitch),.344-.08*Math.abs(pitch));
        forward.set(-.35,.04,1);palm.set(-1,0,-.4);curl=1.13;
      }else if(work>0&&action!=="mine"){
        // Present the coin or goods below the reticle even when the
        // counter or shelf is well below eye level. Keep both feet grounded.
        const reach=ease(Math.sin(Math.PI*elapsed),0,.88);
        const angle=Math.max(-.22,Math.min(1.23,camera.rotation.x));
        const active=action==="checkout"?i===0:i===1;
        const arc=angle+(active?.365:.68);
        const target=new Vector3(side*(active?.169:.224),
          1.7-.41*Math.sin(arc),eyeOffset+.41*Math.cos(arc));
        Vector3.LerpToRef(wrist,target,reach,wrist);
        Vector3.LerpToRef(forward,new Vector3(-side*.36,-.43*Math.sin(angle),1),reach,forward);
        Vector3.LerpToRef(palm,new Vector3(-side*.08,1,-.12),reach,palm);
        curl=.18;
      }
      if(seat){
        wrist.set(side*.13,1.19,.322);forward.set(-side*.58,-.06,.92);palm.set(0,-1,.1);
      }
      if(bound){
        const up=bound.lift;
        wrist.set(side*.125,1.224+.106*up+breath*.34,.417+.043*up);
        forward.set(-side*.095,.14+.39*up,1);palm.set(-side,-.51,.13);
        curl=.5-.26*up;
      }
      if(lift>0){
        const angle=Math.max(-.36,Math.min(.62,camera.rotation.x));
        Vector3.LerpToRef(wrist,new Vector3(side*(.162+.023*heat),1.613-.37*angle+breath,
          .448-.06*Math.abs(angle)),lift,wrist);
        Vector3.LerpToRef(forward,new Vector3(side*.16,.23+.24*heat-angle,1),lift,forward);
        Vector3.LerpToRef(palm,new Vector3(-side*.38,-1+1.68*heat,-.32),lift,palm);
        curl=.09+.26*heat*ease(ash,.18,.42);
      }
      if(view.embrace){
        const {points,amount}=view.embrace,point=points[i];
        const to=Vector3.TransformCoordinates(point,bodyRoot.getWorldMatrix().clone().invert());
        Vector3.LerpToRef(wrist,to.addInPlaceFromFloats(side*.074,-.028,-.081),amount,wrist);
        Vector3.LerpToRef(forward,new Vector3(-side*.65,-.19,1),amount,forward);
        Vector3.LerpToRef(palm,new Vector3(-side,-.58,-.16),amount,palm);
        return {wrist,palm,forward,curl:.25*amount,contact:{point,amount}};
      }
      const touch=i?view.fishing:view.contact?.point;
      if(touch){
        const a=i?1:view.contact!.amount;
        const to=Vector3.TransformCoordinates(touch,bodyRoot.getWorldMatrix().clone().invert());
        if(i){to.x+=.057;to.y+=.028;to.z-=.024;}
        else{to.x-=.024;to.y-=.044;to.z-=.071;}
        Vector3.LerpToRef(wrist,to,a,wrist);
        const clasp=!i&&view.contact?.clasp;
        Vector3.LerpToRef(forward,clasp?new Vector3(.31,.14,1):new Vector3(i?-.88:-.29,i?.08:-.15,i?.29:1),a,forward);
        Vector3.LerpToRef(palm,clasp?new Vector3(.72,-.74,-.06):new Vector3(i?-.1:.25,i?-.8:.94,-.1),a,palm);
        curl+=a*(i?.86:clasp?.61:.055);
        return {wrist,palm,forward,curl,contact:{point:touch,amount:a}};
      }
      return {wrist,palm,forward,curl};
    });
    actor.pose({stride:gait.leftSwing,seated:view.seated,hands,ash});
    cords?.pose(cuffs);
    bound?.pose(cuffs);
    pickGrip.rotation.set(pose.rightPitch,0,pose.rightRoll);
    pickParts.forEach(mesh=>mesh.setEnabled(pose.toolVisible));
    setItems(pose.itemVisible);
    coin.setEnabled(pose.coinVisible);
  });
  // No pickable/collidable body meshes: looking down, moving furniture and
  // mining cannot accidentally raycast Galvik's own limbs.
  pickParts.forEach(mesh=>mesh.setEnabled(false));
  setItems(false);coin.setEnabled(false);
  return {
    ready:actor.ready,
    get settled(){return actor.settled;},
    play(next:MerchantAction,itemId?:ItemId){
      if(!isShopView())return;
      const product=next==="stock"||next==="destock"?itemId??null:null;
      if(product!==heldId){
        held?.dispose();held=null;heldId=product;
      }
      action=next;started=performance.now();
      setItems(false);
      sound(next);
    },
    dispose(){
      disposed=true;held?.dispose();held=null;
      scene.onBeforeRenderObservable.remove(observer);
      meshes.forEach(mesh=>mesh.dispose());
      pickGrip.dispose();
      actor.dispose();
      materials.forEach(material=>material.dispose());
      if(context)void context.close().catch(()=>{});
    },
  };
}
