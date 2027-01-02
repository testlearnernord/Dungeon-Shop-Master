import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Scene} from "@babylonjs/core/scene";
import {metal,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {cartBeat,ease} from "./escapeJourney.ts";
import type {EscapeStage} from "./escapeStage.ts";
import {mountainPass} from "./escapePines.ts";
import {passengers} from "./escapeCartCostume.ts";
import {roadFaces} from "./escapeCartFaces.ts";
import type {HemisphericLight} from "@babylonjs/core/Lights/hemisphericLight";

/** The road is separate from the foundry. The camera, prisoner, ropes and
 * benches share a sprung wagon frame. Scenery passes in world space. */
export function winterCart({scene,lens,lamp}:EscapeStage){
  const origin=112;
  const sky=scene.getLightByName("borrowed-sky") as HemisphericLight;
  const foundry=scene.lights.filter(light=>light!==sky);
  const {woodEdge,iron,bronze}=shopFinish(scene);
  const wood=metal(scene,"winter boards","#928778",.047);
  const rings=new DynamicTexture("worn timber",{width:1024,height:128},scene,true);
  const c=rings.getContext() as CanvasRenderingContext2D;
  c.fillStyle="#746e64";c.fillRect(0,0,1024,128);
  for(let i=0;i<1900;i++){
    const x=(i*163)%1087-90,y=(i*71)%127;
    c.lineWidth=.4+1.24*(.5+.5*Math.cos(i*45));
    c.strokeStyle=i%3?"#372c2268":"#dad7be6d";
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+37,y+4*Math.sin(i),x+27+i%154,y+1);c.stroke();
  }
  rings.update();wood.diffuseTexture=rings;wood.bumpTexture=woodEdge.bumpTexture;
  const road=new TransformNode("mountain-pass",scene);
  road.position.x=origin;
  const snow=mountainPass(road);
  const bed=new TransformNode("cart",scene);bed.parent=road;
  const cart=new Stonework(scene,"boards");
  for(let i=-4;i<=4;i++)cart.block(wood,i*.242,0,0,.237,.11,3.8);
  for(const s of [-1,1]){
    cart.block(wood,0,.41,s*1.04,2.1,.121,.46);
    for(let i=0;i<5;i++){
      cart.block(wood,1.08*s,.14+i*.188,0,.085,.144,3.8).rotation.x=.008*Math.sin(i+3*s);
      cart.block(wood,0,.14+i*.188,s*1.86,2.17,.142,.074).rotation.z=.011*Math.cos(i*61);
    }
    for(const z of [-1.77,-.7,.7,1.77]){
      cart.block(iron,1.032*s,.51,z,.078,1.27,.109);
      for(const y of [.21,.68])cart.drum(bronze,s*.989,y,z,.049,.03).rotation.z=1.57;
    }
  }
  for(const x of [-.97,.83]){
    cart.block(wood,x,.52,1.77,.122,1.23,.113);
    for(let i=0;i<5;i++)cart.drum(iron,x,.14+i*.188,1.705,.034,.022,.042).rotation.x=1.57;
  }
  cart.block(woodEdge,0,.37,.52,2.08,.12,.43);
  cart.finish(bed);
  const {lead,other}=passengers(bed);
  const faces=roadFaces(lead.head,other.head);
  let ready=false;
  void faces.ready.then(()=>{ready=true;});
  // The escort falls in and out of the mist behind the prisoners.
  const horse=new TransformNode("escort",scene);horse.parent=road;
  const chestnut=metal(scene,"chestnut","#553933"),cloak=metal(scene,"wool","#56383a");
  const mount=new Stonework(scene,"packhorse");
  const round=(mat:typeof wood,x:number,y:number,z:number,w:number,h:number,d:number)=>
    mount.add(MeshBuilder.CreateSphere("horse",{diameterX:w,diameterY:h,diameterZ:d,segments:6},scene),mat,x,y,z);
  round(chestnut,0,1.28,0,.73,.85,1.84);
  round(chestnut,0,1.72,-.83,.5,1.25,.62).rotation.x=-.48;
  round(chestnut,0,2.057,-1.278,.373,.404,.84).rotation.x=-.83;
  round(chestnut,0,2.118,-1.28,.434,.432,.412);
  for(let i=0;i<12;i++)
    round(iron,.041*Math.sin(i),2.29-.031*i,-1.23+.065*i,.162,.213,.183).rotation.x=-.48;
  const harness=metal(scene,"bridle","#34291f",.017);
  mount.ring(harness,0,1.927,-1.469,.359,.04).rotation.x=.71;
  round(iron,0,1.776,-1.563,.303,.248,.291);
  for(const s of [-1,1]){
    mount.drum(chestnut,.132*s,2.36,-1.17,.109,.233,.011,7).rotation.z=-s*.27;
    round(iron,.154*s,2.13,-1.406,.064,.061,.079);
    mount.block(harness,.166*s,2.1,-1.3,.039,.037,.597).rotation.x=-.63;
    mount.block(harness,.186*s,1.93,-.781,.018,.022,1.52).rotation.x=-.11;
    round(cloak,s*.271,1.98,-.161,.175,.213,.516).rotation.x=-.34;
    mount.block(iron,s*.32,1.41,-.16,.19,.72,.26);
  }
  round(cloak,0,1.966,0,.73,1.04,.571);
  round(iron,0,2.54,-.093,.361,.438,.375);
  mount.drum(iron,0,2.58,-.095,.473,.073,.359);
  mount.block(cloak,0,2.55,-.282,.214,.047,.03);
  mount.finish(horse);
  const legs=[-1,1].flatMap(s=>[-1,1].map(f=>{
    const shin=new TransformNode("stride",scene);shin.parent=horse;shin.position.set(s*.21,1.29,f*.61);
    const leg=new Stonework(scene,"leg");
    leg.drum(chestnut,0,-.59,0,.122,1.21,.26);
    leg.drum(iron,0,-1.197,0,.21,.153,.176);
    leg.finish(shin);return shin;
  }));
  const key=lamp(-.68,1.99,-.35,"#fff4e7",.36,2.68);key.parent=bed;
  const rim=lamp(.16,2.57,1.61,"#dfefef",1.24,3.4);rim.parent=bed;
  const spark=lamp(.24,1.09,-.26,"#ff935e",0,1.11);spark.parent=bed;
  const flakes=new Stonework(scene,"flurries"),snowfall=new TransformNode("drift",scene);
  snowfall.parent=road;
  for(let i=0;i<530;i++){
    const x=6.7*Math.sin(i*12.01);
    flakes.block(snow,x+Math.sign(x||1)*1.46,i%13+.6,15*Math.cos(i*7.7),.014,.021,.014);
  }
  flakes.finish(snowfall);
  road.setEnabled(false);
  let riding=false;
  function draw(time:number,reduced:boolean,beat=cartBeat(time,reduced)){
    if(!riding){
      riding=true;road.setEnabled(true);
      for(const light of foundry)light.setEnabled(false);
      scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=.087;
      scene.clearColor.set(.73,.79,.78,1);scene.fogColor=new Color3(.67,.74,.72);
      sky.diffuse.set(.81,.91,.94);sky.groundColor.set(.34,.32,.32);sky.intensity=.64;
      lens.maxZ=45;
    }
    const motion=reduced?0:1,t=time;
    const wake=ease(t,3.16,8.17),look=ease(t,8.6,12.79),notice=ease(t,10.29,12.67);
    const {change,lean}=beat;
    const rock=motion*(Math.sin(t*4.83)+.39*Math.sin(t*7.77+.34));
    const rut=motion*(Math.exp(-((t-8.64)**2)*17)+.76*Math.exp(-((t-13.63)**2)*21));
    bed.position.set(0,.84+.014*rock+.046*rut,13-1.92*t);
    bed.rotation.set(.011*rock+.027*rut,0,.025*Math.sin(t*2.35)*motion);
    horse.position.set(-.56+.29*Math.cos(t*.55),.042*Math.sin(t*5.1),bed.position.z+7.32);
    horse.rotation.y=.27+.14*Math.sin(t*.62);
    legs.forEach((leg,i)=>leg.rotation.x=.34*Math.sin(5.1*t+[0,3.14,4.71,1.57][i]));
    snowfall.position.set(.25*Math.sin(t*.92),-t*.43,bed.position.z+5);
    lead.root.rotation.x=-.082-.04*notice-.23*lean+.011*Math.sin(t*2.6);
    lead.head.rotation.set(.014*(1-notice)+.207*notice+.356*lean+.018*rock,
      .59*(1-notice)-.036*notice-.11*lean,.048*Math.cos(1.34*t)-.128*change);
    other.root.rotation.x=-.16+.011*rock;
    other.head.rotation.set(.25+.064*Math.sin(t*.93),-.49+.71*ease(t,6.6,9.3),-.13);
    faces.draw(t,beat.jaw,change,lean);
    spark.intensity=.44*Math.sin(Math.PI*change)+.32*change;
    // The wagon, the passenger's upper body and the player's neck settle
    // at slightly different times. Let the road pass before picking a face.
    const nod=motion*(.09*Math.sin(t*1.7)*(1-look)+.019*Math.sin(t*4.88-.37)+.047*rut);
    lens.fov=.96-.155*look-.156*lean;
    lens.position.set(origin-.08+.16*lean,bed.position.y+1.04+.21*wake-.026*rock,bed.position.z-.79+.39*lean);
    lens.rotation.set(.63-.44*wake-.063*look+.098*lean+nod,
      -.39+.18*wake+.306*look+.177*lean+.015*rock,
      motion*(-.32+.19*wake+.12*look-.09*Math.sin(t*.81)*(1-look))+.012*rock);
  }
  return Object.assign(draw,{seated:()=>riding,ready:()=>ready,dispose:faces.dispose});
}
