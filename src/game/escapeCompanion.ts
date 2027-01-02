import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {metal,Stonework,contact} from "./arenaDressing.ts";
import {HqRuntimeHeadAssets} from "./hqHeroRuntimeFace.ts";
import {visionHead} from "./escapeCartFaces.ts";
import type {EscapeStage} from "./escapeStage.ts";

/** Brown gown, linen neckline, loose dark hair and the little pendant
 * from the bedroom painting. Her gait is driven by actual metres walked. */
export function companion({scene,lens}:EscapeStage){
  const root=new TransformNode("walking-companion",scene);
  const waist=new TransformNode("waist",scene);waist.parent=root;
  const head=new TransformNode("home-gaze",scene);head.parent=waist;head.position.set(0,1.56,-.012);
  const dress=metal(scene,"chestnut","#632f25",.029),sleeve=metal(scene,"velvet","#462426",.055);
  const trim=metal(scene,"linen","#f7dfb3",.033),skin=metal(scene,"complexion","#e1a47f",.03);
  const hair=metal(scene,"walnut","#442621",.078),gold=metal(scene,"filigree","#edad46",.47);
  const eyes=metal(scene,"eyes","#3a2322");
  function oval(w:Stonework,m:typeof dress,x:number,y:number,z:number,a:number,b:number,c:number){
    return w.add(MeshBuilder.CreateSphere("oval",{segments:11,diameterX:a,diameterY:b,diameterZ:c},scene),m,x,y,z);
  }
  const standIn=new TransformNode("waiting-portrait",scene);standIn.parent=head;
  const face=new Stonework(scene,"profile");
  oval(face,skin,0,-.013,0,.187,.241,.205);
  oval(face,hair,0,.038,.036,.213,.222,.219);
  for(const s of [-1,1])oval(face,eyes,.041*s,.002,-.094,.021,.011,.014);
  oval(face,dress,0,-.062,-.089,.046,.008,.01);face.finish(standIn);
  let loaded=false;
  const assets=new HqRuntimeHeadAssets(import.meta.env.BASE_URL);
  let animate:Awaited<ReturnType<typeof visionHead>>;
  void visionHead(assets,head,"beloved").then(pose=>{
    if(pose&&!scene.isDisposed){animate=pose;standIn.setEnabled(false);}
  }).catch(error=>{if(!scene.isDisposed)console.warn('Portrait fallback',error);}).finally(()=>{loaded=true;});
  const plait=new Stonework(scene,"locks");
  for(let i=0;i<14;i++){
    const r=.134-.0049*i;
    oval(plait,hair,.014*Math.sin(i*2.7),.018-i*.032,.083+i*.004,r*1.41,r,r);
  }
  for(const s of [-1,1])for(let i=0;i<6;i++){
    const path=Array.from({length:18},(_,k)=>new Vector3(
      s*(.065+i*.006+.012*Math.sin(k*.5+i*.86)+.016*Math.sin(k*.16)),
      .068-k*(.014+.0012*i),-.065+.009*k+.018*Math.sin(k*.22+i)));
    plait.add(MeshBuilder.CreateTube("tendril",{path,radius:.006,tessellation:5},scene),hair,0,0,0);
  }
  plait.finish(head);
  const bodice=new Stonework(scene,"bodice");
  function folds(w:Stonework,m:typeof dress,rings:number[][]){
    const pathArray=rings.map(([y,x,z,dip=0])=>Array.from({length:65},(_,i)=>{
      const a=i/32*Math.PI,r=.037*Math.sin(a*14+y*2)+.016*Math.sin(a*9);
      return new Vector3(x*Math.sin(a)*(1+r),y-dip*Math.max(0,Math.cos(a)),-z*Math.cos(a)*(1+r));
    }));
    w.add(MeshBuilder.CreateRibbon("pleated",{pathArray,sideOrientation:Mesh.DOUBLESIDE},scene),m,0,0,0);
  }
  folds(bodice,dress,[[.83,.183,.134],[1,.139,.118],[1.23,.193,.162],[1.377,.19,.147,.067]]);
  folds(bodice,trim,[[1.377,.19,.147,.067],[1.407,.156,.132,.068],[1.423,.124,.114,.05]]);
  folds(bodice,skin,[[1.423,.124,.114,.05],[1.433,.118,.089,.033],[1.461,.064,.073],[1.56,.058,.068]]);
  folds(bodice,sleeve,[[.945,.162,.13],[1.009,.149,.124]]);
  for(let i=-14;i<=14;i++){
    const y=1.293+Math.abs(i)*.011;
    oval(bodice,gold,i*.004,y,-.169+.004*Math.abs(i)**1.16,.009,.009,.009);
  }
  oval(bodice,gold,0,1.277,-.167,.031,.047,.015);
  for(let i=0;i<5;i++)oval(bodice,gold,0,1.03+i*.042,-.13-.008*i,.018,.018,.013);
  bodice.finish(waist);
  const skirt=new TransformNode("skirt",scene);skirt.parent=root;
  const hems=new Stonework(scene,"gown");
  folds(hems,dress,[[.052,.389,.39],[.25,.341,.32],[.55,.266,.24],[.79,.221,.192],[.965,.154,.132]]);
  folds(hems,sleeve,[[.045,.398,.401],[.132,.389,.39]]);
  folds(hems,gold,[[.125,.391,.393],[.136,.391,.393]]);
  hems.finish(skirt);
  const arms=[-1,1].map(s=>{
    const arm=new TransformNode("sleeve",scene);arm.parent=waist;arm.position.set(.19*s,1.355,0);
    const w=new Stonework(scene,"arm");
    oval(w,sleeve,0,-.082,0,.156,.284,.183);
    w.drum(dress,0,-.295,0,.096,.313,.126).rotation.x=.075;
    w.drum(trim,0,-.468,-.022,.092,.057,.105);
    oval(w,skin,0,-.532,-.046,.082,.135,.086);
    for(let i=-1;i<=2;i++)oval(w,skin,i*.016-.009,-.595,-.061,.019,.079-.007*Math.abs(i),.026);
    w.finish(arm);
    const boot=new TransformNode("shoe",scene);boot.parent=root;
    const leather=new Stonework(scene,"shoe");
    oval(leather,hair,s*.095,.082,-.059,.124,.147,.255);leather.finish(boot);
    return {arm,boot,s};
  });
  const shadow=contact(scene,0,.022,0,1.18,1,.95);shadow.parent=root;
  const long=contact(scene,.61,.018,-1.7,.76,5.6,.59);long.parent=root;
  const reach=new TransformNode("galvik-reaches",scene);reach.parent=lens;
  const palm=new Stonework(scene,"palm"),cuff=metal(scene,"cuff","#543521");
  palm.drum(cuff,-.041,-.056,-.216,.143,.493,.103).rotation.set(1.33,.18,0);
  oval(palm,skin,0,0,.042,.135,.083,.162);
  for(let i=0;i<4;i++)oval(palm,skin,i*.028-.044,.014,.132,.029,.041,.107);
  oval(palm,skin,.057,.043,.039,.046,.051,.134).rotation.y=-.44;
  palm.finish(reach);reach.setEnabled(false);
  root.position.set(.58,0,3.54);
  let distance=0,facing=0,stride=0,attention=0;
  return {root,ready:()=>loaded,dispose:()=>assets.dispose(),
    pose(t:number,dt:number,z:number,jaw:number,hold=0){
      const step=z-root.position.z;
      root.position.z=z;distance+=Math.abs(step);
      const walking=Math.abs(step)>.0001;
      stride+=(Number(walking)-stride)*Math.min(1,dt*7);
      const swing=Math.sin(distance*5)*stride;
      const toPlayer=Math.atan2(root.position.x-lens.position.x,z-lens.position.z);
      attention+=(Number(walking&&step>0&&jaw>0)-attention)*Math.min(1,dt*4);
      const goal=walking&&step>0?Math.PI-.77*attention:toPlayer;
      const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
      facing+=angle(goal-facing)*Math.min(1,dt*4.2);
      root.rotation.y=facing;
      waist.position.y=.019*Math.abs(swing)+.004*Math.sin(t*2.57);
      waist.rotation.y=swing*.057;skirt.rotation.set(.041*swing,.095*swing,.023*swing);
      head.rotation.set(-.05+.037*Math.sin(t*1.94)+.13*hold,
        Math.max(-.78,Math.min(.78,angle(toPlayer-facing)))*(.85-(.61-.6*attention)*stride),.046*Math.sin(t*1.3)+.082*hold);
      animate?.(t,jaw,0,.4+.16*Math.sin(.82*t)+.21*hold);
      for(const {arm,boot,s} of arms){
        const lift=s<0?hold:0;
        arm.rotation.set(.035+.4*swing*s+1.31*lift,0,s*(.184+.06*stride+.04*lift));
        boot.position.z=-.194*s*swing;boot.position.y=.066*Math.max(0,swing*s);
      }
      reach.setEnabled(hold>.035);
      if(hold>.035){
        const hand=arms[0].arm;
        hand.computeWorldMatrix(true);
        const point=Vector3.TransformCoordinates(new Vector3(0,-.56,-.068),hand.getWorldMatrix());
        const local=Vector3.TransformCoordinates(point,lens.getViewMatrix(true));
        Vector3.LerpToRef(new Vector3(-.21,-.51,.22),local,hold,reach.position);
        reach.position.z-=.077;reach.position.y-=.036;reach.rotation.x=-.26;
      }
    }};
}
