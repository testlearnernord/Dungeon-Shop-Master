import {Color3} from "@babylonjs/core/Maths/math.color";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Texture} from "@babylonjs/core/Materials/Textures/texture";
import {Scene} from "@babylonjs/core/scene";
import {aura,brazier,inlay,masonry,metal,scenic,Stonework} from "./arenaDressing.ts";
import {CAVE_LAVA_RADIUS} from "./groupCombat.ts";

/** The motor measures lava from the world origin, even for asymmetric
 * parties. Both the glowing lip and the rock use that same radius. */
export function buildCaveTrollArenaArt(scene:Scene){
  const {stone,heat}=masonry(scene,true);
  const work=new Stonework(scene,"foundry");
  const floor=scenic(MeshBuilder.CreateCylinder("live-fight-arena-floor",
    {diameter:CAVE_LAVA_RADIUS*2,height:.65,tessellation:96},scene),
    stone("group-troll-floor-mat","#b7adb2",3.9,3.9));
  floor.position.y=-.35;
  inlay(scene,0,-.017,0,17,true);
  // StandardMaterial adds the emissive map to the emissive colour. Modulate
  // a white unlit surface with the colour tile to keep the dark crust visible.
  const lava=metal(scene,"group-troll-lava-mat","#ffffff",0);
  lava.disableLighting=true;lava.emissiveColor=Color3.White();
  if(heat){
    heat.wrapU=heat.wrapV=Texture.WRAP_ADDRESSMODE;
    heat.uScale=6;heat.vScale=6;
    lava.diffuseTexture=heat;
  }
  const molten=scenic(MeshBuilder.CreateGround("group-troll-lethal-lava",
    {width:53,height:53},scene),lava);
  molten.position.y=-.29;
  const rock=stone("cavern-wall","#686276",1.3,1.58);
  const basalt=stone("basalt","#7d7575",1.06,1.23);
  const rubble=stone("shale","#9c8b7f",.37,.36);
  const iron=metal(scene,"hammered-iron","#211f23");
  const copper=metal(scene,"forge-bronze","#8d4a2d",.35);
  const soot=metal(scene,"shaft-shadow","#100d0e",0);
  const flag=metal(scene,"oxblood","#722421",.03);
  const gilt=metal(scene,"gold-leaf","#cc9453",.34);
  const ember=metal(scene,"furnace","#ed6f18",0);
  ember.emissiveColor=Color3.FromHexString("#fd510c");

  // Six-sided volcanic columns. Vary taper, break height, tilt and colour
  // with height. A single shared material covers each stratum.
  for(let i=0;i<48;i++){
    const a=2*Math.PI*i/48,dx=Math.sin(a),dz=Math.cos(a);
    const radius=22.2+Math.sin(i*17)*.72;
    const h=10.4+3.4*Math.cos(23*i)+2*Math.sin(i*7);
    const cliff=scenic(MeshBuilder.CreateCylinder("troll-cavern-wall-"+i,
      {height:h+4,diameterTop:3.85+.9*Math.sin(i*2),diameterBottom:5.7,
        subdivisions:5,tessellation:7},scene),i%3?rock:basalt);
    cliff.position.set(dx*radius,h/2-2,dz*radius);
    cliff.rotation.set(.11*Math.sin(i*13),a+i*.45,.09*Math.cos(i));
    const positions=cliff.getVerticesData(VertexBuffer.PositionKind)!;
    const colours=[];
    for(let k=0;k<positions.length;k+=3){
      const height=positions[k+1]+cliff.position.y;
      const fire=Math.max(0,1-height/5);
      const shade=.64+.18*Math.cos(2*i+height);
      colours.push(shade+1.65*fire,shade+.12*fire,shade+.04*fire,1);
    }
    cliff.setVerticesData(VertexBuffer.ColorKind,colours);
    cliff.freezeWorldMatrix();
    // Fractured ledges on the far bank leave the lava ring unobstructed.
    const plinth=work.drum(i%2?rock:basalt,dx*20.1,.46,dz*20.1,1.97,2.5+i%5*.42,1.58,6);
    plinth.rotation.set(dx*.23,i,dz*.15);
    if(i%4===0)aura(scene,17.98*dx,.3,17.98*dz,"#ff4c0c",6.4,.51);
    const b=work.drum(rubble,dx*18.81,-.31,dz*18.81,1.52,.62+i%4*.11,.58,5);
    b.rotation.set(.34,i,.7);
  }
  for(const [y,t] of [[-.12,.105],[-.23,.14]]){
    const lip=scenic(MeshBuilder.CreateTorus("troll-molten-lip",
      {diameter:CAVE_LAVA_RADIUS*2,thickness:t,tessellation:96},scene),ember);
    lip.position.y=y;
  }

  // The deep hoist gallery faces the initial camera, behind the actual rim.
  const yaw=-.73,s=Math.sin(yaw),c=Math.cos(yaw);
  const world=(x:number,z:number)=>({x:c*x+s*z,z:c*z-s*x});
  const beam=(m:typeof iron,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0)=>{
    const at=world(x,z);
    const piece=work.block(m,at.x,y,at.z,w,h,d);
    piece.rotation.set(0,yaw,tilt);
  };
  beam(soot,0,5.1,19.1,15,12,1.1);
  beam(iron,0,8.35,17.85,18.75,1,1.23);
  beam(copper,0,7.88,17.15,18.9,.13,.1);
  beam(copper,0,8.89,17.22,18.9,.12,.1);
  for(let i=-6;i<=6;i++){
    beam(iron,i,3.4,18.03,.22,8,.35);
    // Long, incandescent fissures behind the portcullis.
    beam(ember,i+.35,1.25,18.22,.11,3.9+.9*Math.cos(i*7),.09);
  }
  // Bright seams down the face of the spillway. Their lower ends meet
  // the lava plane, beyond the range of the combatants.
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const high=2.3+Math.sin(i*9.5+side)*.39;
      beam(ember,side*(3.25+.103*i),high/2-.31,17.67,.077,high,.115);
    }
  }
  const lamps:ReturnType<typeof brazier>[]=[];
  for(const side of [-1,1]){
    for(const x of [side*4.85,side*8.15]){
      beam(iron,x,4.14,17.6,.89,9.5,1.16);
      for(const h of [.65,2.4,6.65,7.68,9.15]){
        beam(copper,x,h,17.55,1.12,.23,1.38);
        for(const k of [-1,1])beam(gilt,x+k*.32,h,16.81,.1,.1,.12);
      }
    }
    beam(iron,side*3.59,6.33,17.58,.5,4.31,.76,-side*.8);
    const hanging=side*6.46;
    beam(flag,hanging,5.12,17.01,2.03,5.23,.12);
    for(const dir of [-1,1]){
      beam(gilt,hanging+dir*.94,5.12,16.9,.075,5.2,.06);
      beam(gilt,hanging,5.32,16.88,.113,2.03,.05,dir*.68);
      beam(gilt,hanging+dir*.41,6.17,16.88,.73,.11,.08,-dir*.62);
      beam(flag,hanging+dir*.52,2.44,17.01,.71,.71,.11,Math.PI/4);
    }
    // Suspended chain follows a single sagging curve into the rock.
    for(let i=0;i<31;i++){
      const u=i/30;
      const at=world(side*(5.1+11.5*u),16.6-6.7*u);
      const link=work.ring(iron,at.x,8.4-3.1*u-1.6*Math.sin(Math.PI*u),at.z,.57,.093);
      link.rotation.y=yaw+side*.51;
      link.rotation.x=i%2?0:Math.PI/2;
    }
    for(const [x,z] of [[side*11.54,13.37],[side*17.53,-2.61]]){
      const at=world(x,z);
      work.drum(basalt,at.x,.71,at.z,1.26,2.67,.75,8);
      for(const h of [.18,1.72,2.04])work.drum(copper,at.x,h,at.z,1.19,.16,1.22,8);
      lamps.push(brazier(scene,work,iron,at.x,2.5,at.z));

    }
    const hot=world(side*3.2,17.48);
    aura(scene,hot.x,1.16,hot.z,"#ff5216",9,.66);
  }
  work.finish();
  scene.fogMode=Scene.FOGMODE_EXP2;
  scene.fogDensity=.018;scene.fogColor=Color3.FromHexString("#321d22");
  return (time:number)=>{
    for(const flame of lamps)flame(time);
    if(heat)heat.uOffset=.009*Math.sin(time*.49);
  };
}
