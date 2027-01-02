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
  // Cross-braces, bench legs and pegged joints are visible on waking.
  for(const s of [-1,1]){
    for(const z of [-1.04,.52,1.04]){
      cart.block(woodEdge,s*.827,.231,z,.102,.35,.274);
      cart.drum(bronze,s*.835,.439,z,.038,.071);
    }
    cart.block(woodEdge,s*.98,.955,0,.131,.079,3.8);
    cart.block(wood,s*.49,.527,1.808,.087,1.18,.076).rotation.z=s*.87;
  }
  for(const x of [-.97,.83]){
    cart.block(wood,x,.52,1.77,.122,1.23,.113);
    for(let i=0;i<5;i++)cart.drum(iron,x,.14+i*.188,1.705,.034,.022,.042).rotation.x=1.57;
  }
  cart.block(woodEdge,0,.37,.52,2.08,.12,.43);
  cart.finish(bed);
  const {lead,other,seat}=passengers(bed);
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
  const rider=new TransformNode("mounted-escort",scene);
  rider.parent=horse;rider.position.y=1.6;
  const guard=new Stonework(scene,"outrider");
  const wool=(mat:typeof wood,x:number,y:number,z:number,w:number,h:number,d:number)=>
    guard.add(MeshBuilder.CreateSphere("guard",{diameterX:w,diameterY:h,diameterZ:d,segments:9},scene),mat,x,y,z);
  round(harness,0,1.664,0,.845,.282,.972);
  for(const s of [-1,1]){
    mount.drum(chestnut,.132*s,2.36,-1.17,.109,.233,.011,7).rotation.z=-s*.27;
    round(iron,.154*s,2.13,-1.406,.064,.061,.079);
    mount.block(harness,.166*s,2.1,-1.3,.039,.037,.597).rotation.x=-.63;
    mount.block(harness,.225*s,1.989,-.905,.02,.025,1.013).rotation.x=.095;
    mount.drum(bronze,.195*s,1.958,-1.361,.087,.033).rotation.z=Math.PI/2;
    wool(cloak,s*.308,.452,-.179,.205,.226,.572).rotation.x=-.44;
    wool(harness,s*.243,.437,-.409,.141,.129,.19);
    wool(harness,s*.375,-.092,-.069,.191,.592,.321).rotation.x=.44;
    wool(iron,s*.41,-.462,-.194,.164,.39,.189).rotation.x=-.27;
    wool(iron,s*.406,-.635,-.245,.187,.135,.287);
    guard.block(bronze,s*.177,.58,-.212,.06,.053,.04);
  }
  wool(cloak,0,.427,.02,.695,.939,.535);
  guard.drum(cloak,0,.281,.195,.818,.99,.428).rotation.x=-.29;
  guard.drum(harness,0,.295,0,.683,.098,.68).scaling.z=.79;
  wool(harness,0,.922,-.132,.328,.408,.367);
  wool(iron,0,1.014,-.118,.379,.304,.413);
  guard.drum(iron,0,.986,-.118,.482,.065,.37);
  guard.block(iron,0,.894,-.317,.036,.16,.031);
  guard.block(bronze,0,1.124,-.109,.054,.096,.261);
  guard.finish(rider);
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
    const stride=t*5.1;
    horse.position.set(-.53+.33*Math.cos(t*.55),.033*Math.sin(stride),bed.position.z+6.48+.55*Math.sin(t*.81));
    horse.rotation.y=.18+.085*Math.sin(t*.62);
    rider.position.y=1.62+.043*Math.sin(stride-.72);
    rider.rotation.set(.066*Math.cos(stride-.38),-.06+.055*Math.cos(t*.87),.049*Math.sin(stride*.5));
    legs.forEach((leg,i)=>leg.rotation.x=.34*Math.sin(5.1*t+[0,3.14,4.71,1.57][i]));
    snowfall.position.set(.25*Math.sin(t*.92),-t*.43,bed.position.z+5);
    seat.lift=ease(t,3.03,4.7)*(1-ease(t,5.45,7.63));
    lead.root.rotation.x=-.082-.04*notice-.23*lean+.011*Math.sin(t*2.6);
    lead.head.rotation.set(.014*(1-notice)+.207*notice+.356*lean+.018*rock,
      .59*(1-notice)-.036*notice-.11*lean,.048*Math.cos(1.34*t)-.128*change);
    other.root.rotation.x=-.16+.011*rock+.036*Math.cos(t*1.5)-.082*change;
    other.head.rotation.set(.25+.064*Math.sin(t*.93),-.49+.71*ease(t,6.6,9.3)-.56*change,-.13+.039*rock);
    faces.draw(t,beat.jaw,change,lean);
    spark.intensity=.44*Math.sin(Math.PI*change)+.32*change;
    // The wagon, the passenger's upper body and the player's neck settle
    // at slightly different times. Let the road pass before picking a face.
    const nod=motion*(.09*Math.sin(t*1.7)*(1-look)+.019*Math.sin(t*4.88-.37)+.047*rut);
    lens.fov=.96-.155*look-.156*lean;
    lens.position.set(origin-.08+.16*lean,bed.position.y+1.04+.21*wake+.077*seat.lift-.026*rock,
      bed.position.z-.79+.39*lean-.192*seat.lift);
    lens.rotation.set(.63+.14*seat.lift-.44*wake-.063*look+.098*lean+nod,
      -.39+.18*wake+.306*look+.177*lean+.015*rock+.273*seat.lift,
      motion*(-.32+.19*wake+.12*look-.09*Math.sin(t*.81)*(1-look))+.012*rock);
  }
  return Object.assign(draw,{seat,seated:()=>riding,ready:()=>ready,dispose:faces.dispose});
}
