import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Quaternion,Vector3} from "@babylonjs/core/Maths/math.vector";
import {metal,Stonework,contact} from "./arenaDressing.ts";
import {createHqShopPreviewOwner} from "./hqShopPreviewBootstrap.ts";
import type {HqHeroPresentation} from "./hqHeroPresentation.ts";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import {findArm,orientRigPalm,reachRigWrist,rotateWorldAxis} from "./tettelArmPose.ts";
import {ease,homeLines} from "./escapeJourney.ts";
import type {EscapeStage} from "./escapeStage.ts";

const point=(n:TransformNode)=>n.computeWorldMatrix(true).getTranslation();
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle));

/** Keep the painted gown and pendant. Locomotion, skin, face and fingers
 * all belong to one ordinary, full-size HQ actor with a fixed identity. */
export function companion({scene,lens}:EscapeStage){
  const root=new TransformNode("walking-companion",scene);
  root.position.set(.58,0,3.54);root.rotation.y=-2.98;
  const dress=metal(scene,"chestnut","#632f25",.029),sleeve=metal(scene,"velvet","#462426",.055);
  const gold=metal(scene,"filigree","#edad46",.47),linen=metal(scene,"linen","#f7dfb3",.033);
  const skirt=new TransformNode("pleated-skirt",scene);skirt.parent=root;
  const hems=new Stonework(scene,"dress");
  function folds(w:Stonework,m:typeof dress,rings:number[][]){
    const pathArray=rings.map(([y,x,z,dip=0])=>Array.from({length:65},(_,i)=>{
      const a=i/32*Math.PI,r=.037*Math.sin(a*14+y*2)+.016*Math.sin(a*9);
      return new Vector3(x*Math.sin(a)*(1+r),y-dip*Math.max(0,Math.cos(a)),-z*Math.cos(a)*(1+r));
    }));
    w.add(MeshBuilder.CreateRibbon("pleated",{pathArray,sideOrientation:Mesh.DOUBLESIDE},scene),m,0,0,0);
  }
  folds(hems,dress,[[.052,.399,.41],[.25,.354,.356],[.55,.283,.269],[.79,.237,.219],[1.042,.174,.159]]);
  folds(hems,sleeve,[[.045,.406,.421],[.132,.397,.41]]);
  folds(hems,gold,[[.125,.399,.413],[.136,.399,.413]]);
  folds(hems,sleeve,[[.957,.216,.193],[1.056,.197,.183]]);
  hems.finish(skirt);
  const yoke=new TransformNode("linen-collar",scene);
  const necklace=new Stonework(scene,"locket");
  folds(necklace,linen,[[-.038,.171,.143],[.024,.119,.108]]);
  for(const s of [-1,1]){
    const chain=necklace.block(gold,s*.046,-.057,.155,.008,.201,.009);
    chain.rotation.set(-.31,0,-s*.52);
  }
  necklace.ring(gold,0,-.139,.188,.044,.009);
  necklace.finish(yoke);
  contact(scene,0,.022,0,1.18,1,.95).parent=root;
  contact(scene,.61,.018,-1.7,.76,5.6,.59).parent=root;
  // Bind the loose dark plait to the moving nape. Its ends settle on
  // the shoulders and keep their own weight when she turns to look back.
  const plait=new TransformNode("walnut-plait",scene),locks=new Stonework(scene,"locks");
  const hair=metal(scene,"walnut","#301b1b",.069),light=metal(scene,"chestnut-locks","#4e3026",.057);
  for(let i=0;i<15;i++){
    const r=.117-i*.004;
    locks.add(MeshBuilder.CreateSphere("braid",{segments:9,diameterX:r*1.52,diameterY:r,diameterZ:r},scene),
      hair,.012*Math.sin(2.7*i),.146-.031*i,-.064-.008*i);
  }
  for(const s of [-1,1])for(let i=0;i<12;i++){
    const path=Array.from({length:18},(_,k)=>new Vector3(
      s*(.059+i*.003+.014*Math.sin(k*.44+i*.39)+.029*Math.sin(k*.148)),
      .193-k*(.016+.00065*i),.044-.007*k+.016*Math.sin(k*.23+i)));
    locks.add(MeshBuilder.CreateTube("tendril",{path,radiusFunction:k=>.011-.00051*k,tessellation:6},scene),
      i%4?hair:light,0,0,0);
  }
  locks.finish(plait);
  const clasp={point:new Vector3(),amount:0,clasp:true};
  let caress=0,distance=0,stride=0;
  let request:HqHeroPresentation|undefined,disposed=false,loaded:boolean|"unavailable"=false;
  function fit(actor:HqHeroActor){
    const tunic=scene.getMeshByName(actor.name+":garment:tunic");
    if(tunic)tunic.material=dress;
    const nodes=actor.skeleton.bones.map(b=>b.getTransformNode()!);
    const joint=(part:string)=>nodes.find(n=>n.name.endsWith("mixamorig:"+part))!;
    const neck=joint("Neck"),arm=findArm(nodes,"Right")!,free=findArm(nodes,"Left")!;
    const sleeves=[arm,free].map(side=>{
      const puff=new TransformNode("puffed-sleeve",scene),cloth=new Stonework(scene,"velvet");
      cloth.add(MeshBuilder.CreateSphere("puff",{diameterX:.19,diameterY:.247,diameterZ:.194,segments:15},scene),dress,0,.068,0);
      cloth.drum(sleeve,0,.176,0,.156,.047,.14,24);
      cloth.drum(gold,0,.188,0,.154,.007,.152,24);
      cloth.finish(puff);
      return {puff,side};
    });
    const tip=joint("RightHandThumb4");
    const rig=actor.anchor.getChildTransformNodes().find(n=>n.name.endsWith("Armature"))!;
    const fingers=["Index","Middle","Ring","Pinky","Thumb"].map(f=>[1,2,3].map(i=>joint("RightHand"+f+i)));
    const palm=new Vector3(-.863,.08,.55).normalize(),forward=new Vector3(-.5,-.49,-.71).normalize();
    const pole=new Vector3(-.21,-1,.21),bend=Vector3.Cross(forward,palm).normalize();
    const middle=fingers[1][0];
    const hand=new TransformNode("companion-grip",scene);
    function grasp(){
      return Vector3.Lerp(point(arm.hand),point(middle),.74).addInPlace(palm.scale(.038));
    }
    return ()=>{
      const at=point(neck);
      yoke.position.set(at.x,at.y-.041,at.z);
      yoke.rotation.y=root.rotation.y;
      plait.position.copyFrom(at);plait.rotation.y=root.rotation.y;
      const natural=Vector3.TransformCoordinates(new Vector3(-.285,1.05,.153),root.computeWorldMatrix(true));
      reachRigWrist(free,natural,new Vector3(-.31,-.5,-1),.85*(1-stride));
      const weight=clasp.amount;
      if(weight>0){
        const wrist=clasp.point.subtract(forward.scale(.079)).subtractInPlace(palm.scale(.038));
        reachRigWrist(arm,wrist,pole,weight);
        orientRigPalm(rig,arm,palm,weight,forward);
        const error=clasp.point.subtract(grasp());
        reachRigWrist(arm,point(arm.hand).addInPlace(error),pole,weight);
        orientRigPalm(rig,arm,palm,weight,forward);
        for(const [i,digits] of fingers.entries()){
          const thumb=i===4;
          for(const [j,digit] of digits.entries()){
            const amount=thumb?.28:.34+.064*i;
            rotateWorldAxis(digit,bend,weight*amount*[.84,1.1,.64][j]);
          }
        }
        // Roll across the back of his hand on the spoken line. Only the
        // thumb moves, so neither the palm contact nor his wrist drifts.
        const target=clasp.point.add(new Vector3(-.013-.045*caress,.077-.018*caress,.037-.04*caress));
        for(const digit of fingers[4]){
          const base=point(digit),from=point(tip).subtract(base).normalize(),toward=target.subtract(base).normalize();
          const axis=Vector3.Cross(from,toward);
          const angle=Math.atan2(axis.length(),Vector3.Dot(from,toward));
          rotateWorldAxis(digit,axis,weight*Math.min(.85,angle));
        }
        hand.position.copyFrom(grasp());
      }
      for(const {puff,side} of sleeves){
        puff.position.copyFrom(point(side.upper));
        const axis=point(side.fore).subtract(puff.position).normalize();
        puff.rotationQuaternion=Quaternion.FromUnitVectorsToRef(Vector3.Up(),axis,puff.rotationQuaternion??Quaternion.Identity());
      }
    };
  }
  async function load(){
    const owner=await createHqShopPreviewOwner(scene,import.meta.env.BASE_URL);
    if(!owner||scene.isDisposed||disposed)return;
    const actor=owner.create({id:"long-way-home",name:null,role:"healer",
      portraitOverride:{portrait:49,body:"female"},equipment:{armor:null,weapon:null}},"beloved-hq");
    request=actor;
    await actor.ready;
    if(scene.isDisposed||disposed||actor.state.status!=="ready")return;
    actor.state.actor.anchor.parent=root;
    actor.setAfterSync(fit(actor.state.actor));
    loaded=actor.pose("hero.idle",0).status==="selected";
  }
  void load().catch(error=>{
    if(!disposed&&!scene.isDisposed)console.warn("Companion could not enter",error);
  }).finally(()=>{if(!loaded)loaded="unavailable";});
  return {
    root,get contactPoint(){return clasp.amount>.001?clasp:undefined;},
    ready:(expired=false)=>expired&&!loaded?"unavailable" as const:loaded,
    dispose(){disposed=true;request?.dispose();},
    pose(t:number,dt:number,z:number,jaw:number,hold=0,lineTime=0){
      const step=z-root.position.z;
      root.position.z=z;distance+=Math.abs(step);
      const walking=Math.abs(step)>.0001;
      stride+=(Number(walking)-stride)*Math.min(1,dt*7);
      const toward=Math.atan2(lens.position.x-root.position.x,lens.position.z-z);
      const goal=walking&&step>0?0:toward;
      root.rotation.y+=wrap(goal-root.rotation.y)*Math.min(1,dt*4.2);
      skirt.rotation.y=.095*Math.sin(distance*5)*stride;
      skirt.scaling.z=1+.14*stride;
      clasp.amount=hold;
      clasp.point.set(.148,1.329,40.453);
      const [from,to]=homeLines.hand[1];
      caress=ease(lineTime,from+.25,from+1.74)*(1-ease(lineTime,to-1.17,to-.21));
      if(loaded!==true)return;
      const p=lens.position;
      request!.pose(walking?"hero.walk":"hero.idle",walking?distance/1.26%1:t/4%1,0,1,undefined,
        {time:t,worldTarget:[p.x,p.y,p.z],speech:jaw>0?"speaker":"silent",speechTime:t,
          emotion:{emotion:"happy",intensity:.23+.15*hold,sourceId:"walk-home"}});
    },
  };
}
