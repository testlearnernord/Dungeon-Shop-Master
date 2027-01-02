import {Color3} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {DirectionalLight} from "@babylonjs/core/Lights/directionalLight";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {aura,contact,fireMaterial,metal,painted,Stonework} from "./arenaDressing.ts";
import {honeyDrop} from "./escapeKeepsakes.ts";
import {flecks} from "./escapeFlecks.ts";
import {ease} from "./escapeJourney.ts";
import {buildHighlands} from "./highlands.ts";
import type {EscapeStage} from "./escapeStage.ts";
import {shopFinish} from "./shopJoinery.ts";
import {buildCounter} from "./world.ts";

/** The other end of the valley. The only patch of shade belongs to Galvik. */
export function marketSquare({scene,surface,lamp}:EscapeStage){
  const sunlight=new DirectionalLight("May morning",new Vector3(.5,-1,.37),scene);
  sunlight.diffuse.set(1,.93,.75);sunlight.intensity=.96;
  const sky=scene.getLightByName("borrowed-sky")!;
  sky.intensity=1.03;sky.diffuse.set(1,.97,.92);
  scene.ambientColor.set(.11,.092,.08);
  // The valley starts beyond the cobbled square. Keep its hillside
  // and wildflowers outside the stall and the customer queue.
  const meadow=buildHighlands(scene,13,"market");
  const {wood,woodEdge,bronze,gold,floor,stone,stoneAccent}=shopFinish(scene);
  const stalls=new Stonework(scene,"market-square");
  const colour=(hex:string)=>metal(scene,"market-"+hex,hex,.05);
  const linen=colour("#e9cf9a"),butter=colour("#ffbf48"),sage=colour("#427c5c");
  const rose=colour("#cf3940"),lake=colour("#378399"),plum=colour("#83466e");
  const tiles=colour("#aa4c30"),window=colour("#284b5b");
  const petals=[rose,butter,linen,plum,lake];
  const sphere=(batch:Stonework,m:StandardMaterial,x:number,y:number,z:number,r:number)=>{
    return batch.add(MeshBuilder.CreateSphere("market-round",{diameter:r,segments:5},scene),m,x,y,z);
  };
  surface(0,-.12,2.4,8,.24,10,wood);
  surface(0,-.125,12.58,26,.2,19.94,floor);
  surface(0,-.26,1,29,.28,9,floor);
  // A timber-framed shop with glazed side windows, an open front and a striped valance.
  surface(0,1.9,-2.36,8,4,.2,linen);
  surface(0,4,.1,8,.21,5.6,wood);
  for(const s of [-1,1]){
    surface(3.71*s,.47,0,.24,.94,5,woodEdge);
    for(const z of [-2.18,-.34,2.24]){
      stalls.block(woodEdge,s*3.59,1.96,z,.25,4,.24);
      stalls.block(woodEdge,s*3.1,3.54,z,.15,1.44,.2).rotation.z=s*.85;
    }
    for(const z of [-1.25,.95]){
      stalls.block(wood,s*3.62,2.89,z,.17,.17,2.48);
      stalls.block(woodEdge,s*3.57,.96,z,.37,.11,2.48);
    }
    for(const y of [.72,1.35,1.98,2.61]){
      stalls.block(wood,s*1.82,y,-1.96,3.55,.09,.49);
      for(let j=0;j<9;j++){
        const x=s*(.38+j*.365),h=.27+.09*Math.sin(j+5*y);
        stalls.drum(petals[(j+Math.round(y*3))%5],x,y+.05+h/2,-1.92,.28,h,.22);
        stalls.drum(woodEdge,x,y+.07+h,-1.92,.25,.07);
        stalls.drum(linen,x,y+.07+h/2,-1.92,.267,.082);
      }
    }
    // Sunlit plaster, heavy beams and pitched roofs across the lane.
    for(let i=0;i<3;i++){
      const x=s*(4.56+i*1.2),z=8.6+5.4*i,h=3.36+(i%2)*1.5;
      const paint=[linen,butter,linen][i];
      stalls.block(paint,x,h/2,z,4.24,h,4.33);
      for(const a of [-1,1]){
        stalls.block(tiles,x+a*1.08,h+.83,z,3.06,.22,4.95).rotation.z=-a*.68;
        stalls.block(woodEdge,x+a*1.08,h+.83,z-2.51,3.11,.16,.18).rotation.z=-a*.68;
        for(const y of [.18,2.32,h]){
          stalls.block(woodEdge,x,y,z-2.18,4.46,.16,.18);
          stalls.block(woodEdge,x+2.1*a,y,z,.17,.16,4.49);
        }
        for(const u of [0,2.05])stalls.block(woodEdge,x+u*a,h/2,z-2.19,.16,h,.15);
        stalls.block(window,x+1.05*a,1.48,z-2.24,.96,1.21,.09);
        for(let j=-1;j<2;j++)stalls.block(sage,x+1.05*a+.46*j,1.48,z-2.31,j?.19:.05,1.26,.08);
        stalls.block(sage,x+1.05*a,1.48,z-2.33,1.11,.071,.07);
        stalls.block(wood,x+1.05*a,.81,z-2.41,1.16,.22,.33);
        for(let j=0;j<8;j++)sphere(stalls,petals[j%4],x+1.05*a-.44+j*.13,.99+.064*Math.sin(j),z-2.52,.17);
      }
      for(let j=0;j<12;j++)stalls.block(paint,x,h+.065+j*.145,z,4.3-j*.354,.15,4.3);
      stalls.block(woodEdge,x,h+.72,z-2.2,.15,1.75,.16);
      stalls.block(tiles,x+.99,h+1.24,z+.4,.49,2.1,.52);
    }
  }
  // The lightning finds the well between the two buyers' routes.
  for(let row=0;row<4;row++)for(let j=0;j<14;j++){
    const a=(j+row*.5)*Math.PI/7;
    stalls.block(row===3?stoneAccent:stone,.73*Math.sin(a),.095+.187*row,8.26+.73*Math.cos(a),
      .321,.181,row===3?.34:.24).rotation.y=a;
  }
  stalls.drum(lake,0,.59,8.26,1.42,.046);
  for(const s of [-1,1]){
    stalls.block(woodEdge,s*.72,1.24,8.26,.12,1.61,.12);
    stalls.drum(bronze,s*.72,2.06,8.26,.18,.11,.08);
  }
  stalls.drum(wood,0,1.77,8.26,.11,1.9).rotation.z=Math.PI/2;
  stalls.drum(bronze,0,1.77,8.26,.21,.38).rotation.z=Math.PI/2;
  stalls.drum(woodEdge,0,1.49,8.26,.024,.52);
  stalls.drum(wood,0,1.12,8.26,.25,.27,.34);
  const canopy=new TransformNode("striped-awning",scene);
  const clothwork=new Stonework(scene,"awning");
  for(let i=0;i<17;i++){
    const x=(i-8)*.46,cloth=i%2?rose:linen;
    clothwork.block(cloth,x,3.52,3.05,.465,.067,2.4).rotation.x=.29;
    clothwork.block(cloth,x,3.04,4.18,.459,.37,.055);
    clothwork.drum(cloth,x,2.86,4.18,.458,.053,.458,16).rotation.x=Math.PI/2;
  }
  for(let i=0;i<21;i++){
    const x=(i-10)*.46,y=3.75+x*x*.046;
    clothwork.block(woodEdge,x,y,8.35,.49,.032,.03).rotation.z=x*.092;
    clothwork.drum(petals[i%5],x,y-.27,8.34,.008,.52,.45,3).rotation.y=Math.PI/3;
  }
  clothwork.finish(canopy);
  // Two serving boards around the same register Galvik has always had.
  const counterStart=scene.meshes.length;
  buildCounter(scene,0,2.21);
  const counter=scene.meshes.slice(counterStart).filter(m=>!m.parent);
  const centre=new Stonework(scene,"serving-board");
  centre.block(woodEdge,0,.49,2.15,1.92,.93,.8);
  centre.block(wood,0,.939,2.15,1.85,.042,1.12);
  centre.finish(canopy);
  const pastry=colour("#bb5b22"),crust=colour("#fab253"),icing=colour("#ffe5a0");
  function pie(w:Stonework,x:number,y:number,z:number){
    w.drum(pastry,x,y+.07,z,.29,.137,.378,18);
    sphere(w,crust,x,y+.14,z,.369).scaling.y=.39;
    for(let k=0;k<16;k++){
      const a=k*Math.PI/8;
      sphere(w,crust,x+.178*Math.cos(a),y+.136,z+.178*Math.sin(a),.048);
    }
    for(const dx of [-.066,0,.066])w.block(pastry,x+dx,y+.209-.066*Math.abs(dx),z,.016,.009,.088).rotation.y=.52;
  }
  function sweets(w:Stonework,x:number,y:number,z:number){
    w.drum(linen,x,y+.047,z,.23,.093,.37);
    w.drum(gold,x,y+.094,z,.377,.016);
    for(let k=0;k<16;k++){
      const a=k*2.39,r=.036*Math.sqrt(k);
      sphere(w,petals[k%5],x+Math.sin(a)*r,y+.2-r*.64,z+Math.cos(a)*r,.102);
    }
  }
  for(const side of [-1,1]){
    const x=side*1.94;
    stalls.block(woodEdge,x,.52,2.21,2.18,1.04,1.17);
    stalls.block(wood,x,1.05,2.21,2.29,.1,1.3);
    stalls.block(icing,x,1.108,2.16,2.03,.016,1.06);
    for(let i=0;i<8;i++){
      const u=x-.71+i%4*.47,z=1.94+Math.floor(i/4)*.46;
      if(side<0)pie(stalls,u,1.12,z);
      else sweets(stalls,u,1.12,z);
    }
    for(let i=0;i<6;i++){
      const u=side*(.83+i*.393);
      stalls.drum(bronze,u,1.17,2.77,.28,.138,.37);
      for(let j=0;j<3;j++)sphere(stalls,petals[(i+j)%5],u+.09*Math.cos(j*2.1),1.31,2.77+.09*Math.sin(j*2.1),.19);
    }
  }
  stalls.finish();
  const parcel=[pie,sweets].map((draw,i)=>{
    const node=new TransformNode("order-"+i,scene);
    const tray=new Stonework(scene,"order");
    draw(tray,0,0,0);tray.finish(node);return node;
  });
  const coins=[0,1].map(i=>{
    const mesh=MeshBuilder.CreateCylinder("penny-"+i,{diameter:.115,height:.025,tessellation:12},scene);
    mesh.material=gold;return mesh;
  });
  for(const x of [-1.12,1.12])contact(scene,x,.01,2.19,3.24,2.34,.72);
  const morning=aura(scene,-2.3,3.45,7,"#ffdf82",6,.34);
  const bolt=new TransformNode("summer-storm",scene);
  bolt.position.set(0,.61,2.26);
  const lightning=colour("#cbf3ff");lightning.emissiveColor=Color3.White();
  {
    const width=.065;
    const stroke=new Stonework(scene,"lightning");
    let lastX=-.17;
    for(let j=0;j<17;j++){
      const x=.04*j+.22*Math.sin(13*j)+.22*Math.cos(j*7);
      if(j===3||j===5){
        const branch=j===3?1:-1;
        stroke.block(lightning,x+branch*.34,.54*j-.22,6,.026,1.04,.026).rotation.z=branch*.71;
      }
      const dx=x-lastX;
      stroke.block(lightning,(lastX+x)*.5,.27+j*.54,6,width,Math.hypot(dx,.54)+.03,width).rotation.z=-Math.atan2(dx,.54);
      lastX=x;
    }
    stroke.finish(bolt);
  }
  bolt.setEnabled(false);
  const ruined=new TransformNode("burned-stall",scene),wreck=new Stonework(scene,"charred-oak");
  const burnt=colour("#431e1b"),rag=colour("#903b32");
  for(const s of [-1,1]){
    wreck.block(burnt,2.93*s,2.79,3.54,.21,2.86,.24).rotation.z=-s*.62;
    for(let i=0;i<6;i++){
      const x=s*(1.34+.44*i);
      wreck.block(i%2?rag:burnt,x,3.35,3.26,.46,.069,2.24).rotation.x=.38+.25*Math.sin(i);
      wreck.block(burnt,s*(.63+i*.23),.16+i*.051,2.83,.18,.16,2.13).rotation.z=.62*s;
    }
  }
  for(const s of [-1,1]){
    wreck.block(woodEdge,s*.73,.43,2.24,.46,.86,.75).rotation.z=s*.37;
    wreck.block(wood,s*.77,.83,2.28,.82,.09,1.03).rotation.z=s*.31;
  }
  wreck.finish(ruined);
  const soot=colour("#502d35");
  soot.disableLighting=true;soot.emissiveColor.set(.19,.109,.13);
  soot.diffuseTexture=painted(scene,"chimney-soot",128,c=>{
    const tint=c.createRadialGradient(64,64,3,64,64,64);
    tint.addColorStop(0,"#ffffffdc");tint.addColorStop(1,"#ffffff00");
    c.fillStyle=tint;c.fillRect(0,0,128,128);
  });
  soot.diffuseTexture.hasAlpha=true;soot.useAlphaFromDiffuseTexture=true;soot.disableDepthWrite=true;
  const fire=fireMaterial(scene,false,true),flames:{blaze:Mesh,y:number}[]=[],smoke:Mesh[]=[];
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const x=(2.51+i*.51)*s,y=i%2?1.64:3.29;
      const blaze=MeshBuilder.CreatePlane("blaze",{width:1.88,height:2.75},scene);
      blaze.position.set(x,y,5.75-.13*(i%3));blaze.parent=ruined;
      blaze.visibility=.89;blaze.material=fire;blaze.billboardMode=Mesh.BILLBOARDMODE_Y;
      flames.push({blaze,y});
      const puff=MeshBuilder.CreatePlane("smoke",{size:5.25},scene);
      puff.position.set(x,y,6.11);puff.material=soot;puff.parent=ruined;
      puff.billboardMode=Mesh.BILLBOARDMODE_Y;
      smoke.push(puff);
    }
    aura(scene,s*3.4,2.34,5.42,"#ff521b",7,.88).parent=ruined;
  }
  const firelight=lamp(.13,2.4,2.09,"#ff844a",0,10);
  const embers=flecks(scene,"burning-cinders",116,["#feb641","#fe6432","#ffdb74"]);
  embers.mesh.parent=ruined;ruined.setEnabled(false);
  const gift=honeyDrop(scene,"gift");gift.setEnabled(false);
  const returned=new TransformNode("cold-pie",scene);
  const crusts=new Stonework(scene,"broken-crust");
  // A wedge is missing. Keep a jagged edge of pastry around the filling.
  for(let i=0;i<15;i++){
    const a=i*.34-.98;
    crusts.block(pastry,.085*Math.cos(a),.061,.085*Math.sin(a),.18,.117,.061).rotation.y=-a;
    sphere(crusts,crust,.093*Math.cos(a),.127,.093*Math.sin(a),.18).scaling.y=.47;
    sphere(crusts,icing,.177*Math.cos(a),.126,.177*Math.sin(a),.047);
  }
  crusts.finish(returned);returned.setEnabled(false);
  function storm(t:number,reduced:boolean){
    const dark=ease(t,0,.52),broken=t>=.21;
    if(ruined.isEnabled()!==broken){
      ruined.setEnabled(broken);canopy.setEnabled(!broken);
      for(const m of counter)m.setEnabled(!broken);
    }
    morning.visibility=.34*(1-dark);
    sky.intensity=1.03-.79*dark;
    sky.diffuse.set(1-.42*dark,.97-.44*dark,.92);
    scene.ambientColor.set(.11-.069*dark,.092-.07*dark,.08-.03*dark);
    window.emissiveColor.set(.97*dark,.235*dark,.048*dark);
    sunlight.intensity=(!reduced&&t<.21?3.3:.96)-.82*dark;
    bolt.setEnabled(t<.34);
    firelight.intensity=dark*(1.16+(reduced?0:.13*Math.sin(t*7)));
    for(const [i,{blaze:flame,y}] of flames.entries()){
      const sway=Math.sin(t*5+i*14);
      flame.scaling.y=1+.17*sway;
      flame.scaling.x=.93+.15*Math.cos(i*13+t*3.6);
      flame.position.y=y+.17*sway;
      const age=(i*.397+t*.31)%1;
      smoke[i].position.x=flame.position.x*.92-.87*age;
      smoke[i].position.y=1.5+age*5;
      smoke[i].visibility=.91*Math.sin(age*Math.PI);
    }
    for(let i=0;i<116;i++){
      const age=(t*.49+i*.487)%1;
      embers.put(i,(i%2?1:-1)*(.9+i%8*.6)+.6*Math.sin(i+t),age*4.6,2.65+i%5,.011,.043,0,.012);
    }
    embers.flush();
  }
  return {meadow,parcel,coins,storm,returned,gift};
}
