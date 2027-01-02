import {Color3} from "@babylonjs/core/Maths/math.color";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Scene} from "@babylonjs/core/scene";
import {aura,brazier,contact,inlay,masonry,metal,scenic,Stonework} from "./arenaDressing.ts";
import type {CombatStageBounds} from "./combatSpectatorStage.ts";

/** The burial court. The broken front stays open for the spectator camera.
 * Every structural piece lies outside the original padded actor bounds. */
export function buildCryptCombatArenaArt(scene:Scene,bounds:CombatStageBounds,enclosed=false){
  const {cx,cz,width,depth}=bounds;
  const halfW=width/2,halfD=depth/2;
  const {stone}=masonry(scene,false);
  const work=new Stonework(scene,"crypt");
  const floorMat=stone("chipped-paving","#ccced1",(width+9)/6.7,(depth+9)/6.7);
  const face=stone("masonry","#929d9e",(width+11)/5.5,1.56);
  const flank=stone("side-masonry","#77898f",(depth+8)/5.5,1.34);
  const trim=stone("bonded-limestone","#d5c9b5",.65,.29);
  const shafts=stone("fluted-piers","#b4b1a6",1.3,1.44);
  const slate=stone("grave-slate","#7b807b",.48,.65);
  const bronze=metal(scene,"burnished-bronze","#8d6236",.41);
  const iron=metal(scene,"old-iron","#302929",.13);
  const hollow=metal(scene,"vault-dark","#080e15",0);
  const crystal=metal(scene,"sealed-glass","#0b151a",.13);
  crystal.emissiveColor=Color3.FromHexString("#071e23");
  const glint=metal(scene,"witchlight","#398a88",0);
  glint.emissiveColor=Color3.FromHexString("#6ff8de");
  const lamps:ReturnType<typeof brazier>[]=[];
  const floor=scenic(MeshBuilder.CreateGround("live-fight-arena-floor",
    {width:width+9,height:depth+9},scene),floorMat);
  floor.position.set(cx,-.06,cz);
  inlay(scene,cx,-.052,cz,Math.min(width+1,depth+1,14),false);
  const rear=cz+halfD+3.1;

  // Layered course, voussoirs and imposts give the door a real silhouette
  // on side views. The eye is cut into a recessed bronze face.
  work.block(face,cx,3.83,rear+.54,width+10,7.8,1.3);
  work.block(slate,cx,7.92,rear+.54,width+10,.48,1.73);
  work.block(hollow,cx,1.84,rear-.16,5.08,3.86,.24);
  work.drum(hollow,cx,3.73,rear-.22,5.05,.25,5.05,40).rotation.x=Math.PI/2;
  for(let i=0;i<15;i++){
    const a=(i+.5)*Math.PI/15;
    work.block(i===7?bronze:trim,cx+2.86*Math.cos(a),3.7+2.86*Math.sin(a),rear-.53,
      i===7?1.12:.84,.579,i===7?1.36:1.04).rotation.z=a;
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      work.block(trim,cx+s*2.88,.35+i*.74,rear-.52,.81,.72,1.02);
    }
    work.block(slate,cx+s*2.89,3.53,rear-.5,1.31,.39,1.52);
    work.block(bronze,cx+s*2.89,3.4,rear-.6,1.36,.065,1.49);
  }
  const py=3.12,pz=rear-.56;
  work.drum(crystal,cx,py,pz,4.55,.29,4.55,56).rotation.x=Math.PI/2;
  for(const [d,t] of [[4.64,.18],[4.32,.08],[3.62,.12],[1.68,.11]])
    work.ring(bronze,cx,py,pz-.18,d,t);
  work.ring(glint,cx,py,pz-.205,3.46,.043);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,dx=Math.cos(a),dy=Math.sin(a);
    work.block(i%4?bronze:glint,cx+dx*1.98,py+dy*1.98,pz-.2,.22,.069,.094).rotation.z=a;
    if(i%4===0){
      const ray=work.drum(bronze,cx+dx*1.22,py+dy*1.22,pz-.23,.48,.9,.025,4);
      ray.rotation.z=a-Math.PI/2;
    }
  }
  for(const side of [-1,1])for(const dir of [-1,1]){
    work.block(glint,cx+.31*side,py+.233*dir,pz-.31,.82,.078,.09).rotation.z=-side*dir*.65;
  }
  work.drum(glint,cx,py,pz-.36,.36,.83,.36,4).scaling.z=.34;
  aura(scene,cx,py,pz-.58,"#46dfca",5.5,.23);
  work.block(slate,cx,.12,rear-.66,6.12,.33,1.8);
  work.block(trim,cx,.37,rear-.5,5.55,.18,1.23);
  work.block(bronze,cx,.42,rear-1.11,5.49,.07,.07);

  for(const s of [-1,1]){
    const x=cx+s*(halfW+3.35);
    const wall=scenic(MeshBuilder.CreateBox("crypt-aisle-"+s,
      {width:depth+8.5,height:6.65,depth:1.36},scene),flank);
    wall.position.set(x,3.26,cz);wall.rotation.y=Math.PI/2;
    for(const h of [.26,5.58,6.53]){
      work.block(trim,x-s*.4,h,cz,1.84,.32,depth+8.45);
    }
    // A row of inset reliquaries, capped piers, and collapsed grave stones.
    const count=Math.max(4,Math.round((depth+4)/3.7));
    const pitch=(depth+4)/count;
    for(let i=0;i<=count;i++){
      const z=cz-halfD-2+i*pitch;
      const column=scenic(MeshBuilder.CreateCylinder("crypt-aisle-column-"+s+"-"+i,
        {height:5.48,diameterTop:.75,diameterBottom:.95,tessellation:10},scene),shafts);
      column.position.set(x-s*.9,2.77,z);
      for(const h of [.29,.73,4.88,5.38]){
        work.drum(h===.73?bronze:trim,x-s*.9,h,z,h===.73?1.04:1.25,h===.73?.12:.35);
      }
      contact(scene,x-s*1.16,-.036,z,4.5,3.5);
      if(i===count)continue;
      const mid=z+.5*pitch;
      work.block(hollow,x-s*.77,2.55,mid,.28,3.8,2.35);
      for(const [row,h] of [.7,2.05,3.21].entries()){
        work.block(trim,x-s*1.03,h,mid,.89,.16,2.35);
        const variant=(i*3+row*2+s+7)%7;
        if(variant===0){
          // A broken recess. Keep the stones inside its shelf.
          for(let k=0;k<3;k++)work.block(slate,x-s*1.05,h+.16,mid-.32+k*.34,.45,.17,.31).rotation.x=.12*k;
        }else if(variant===1||variant===4){
          work.block(trim,x-s*1.05,h+.52,mid,.39,.86,1.13);
          work.block(iron,x-s*1.27,h+.54,mid,.08,.51,.51).rotation.x=Math.PI/4;
          work.block(bronze,x-s*1.315,h+.54,mid,.06,.33,.33).rotation.x=Math.PI/4;
        }else{
          const centre=mid+.11*(variant-4);
          const urn=work.drum(slate,x-s*1.05,h+.42,centre,.46,.66,.82,8);
          urn.rotation.z=.026*(i%3);
          work.drum(variant===3?iron:bronze,x-s*1.05,h+.8,centre,.87,.15,.4);
          work.drum(iron,x-s*1.05,h+.93,centre,.18,.17,.23);
        }
      }
      const slab=work.block(slate,x-s*1.91,.54,mid,.37,1.22,.84);
      slab.rotation.z=s*(.11+i%3*.13);slab.rotation.x=.15*(i%3-1);
      const lantern=scenic(MeshBuilder.CreateCylinder("crypt-votive-"+s+"-"+i,
        {diameter:.14,height:.35,tessellation:6},scene),glint);
      lantern.position.set(x-s*1.2,2.3,mid+.67);
      aura(scene,lantern.position.x,2.4,mid+.67,"#48cbb1",1.62,.5);
    }
    for(let i=0;i<2;i++){
      const px=cx+s*(3.98+i*(halfW-2.85));
      work.drum(shafts,px,3.55,rear-.76,1.14,7.2,.95);
      for(const h of [.28,.72,5.86,6.25,7.13])work.block(trim,px,h,rear-.77,1.48,.32,1.58);
      for(const h of [1,5.73,6.75])work.drum(bronze,px,h,rear-.76,1.24,.11);
      contact(scene,px,-.043,rear-1.13,4,3);
    }
    const px=cx+s*4.04;
    // The amber bowls and cold side candles are colour landmarks, not exits.
    work.drum(slate,px,.78,rear-2.17,1.01,1.6,.72,8);
    work.drum(bronze,px,.26,rear-2.17,1.16,.22,1.08,8);
    lamps.push(brazier(scene,work,iron,px,1.99,rear-2.17));
    const sx=cx+s*(halfW+1.23),sz=cz-halfD+1.2;
    work.drum(trim,sx,.68,sz,.93,1.45,.65);
    lamps.push(brazier(scene,work,iron,sx,1.78,sz,true));
    for(let i=0;i<16;i++){
      const z=cz-halfD+depth*((i*17)%31)/31;
      const piece=work.block(slate,cx+s*(halfW+1.1+.36*(i%3)),.06,z,.27+i%4*.11,.21,.4);
      piece.rotation.set(.16*i,i,.5);
    }
  }
  if(enclosed){
    // Close the spectator cutaway when the lens can turn inside the ring.
    const front=cz-halfD-3;
    work.block(face,cx,3.8,front,width+9,8,1.3);
    work.block(flank,cx,6.97,cz,width+10,.48,depth+10);
    for(let i=-2;i<=2;i++){
      const x=cx+i*(halfW+1)/2;
      work.block(shafts,x,3.25,front+.86,1.15,7,1);
      for(const y of [.35,5.65,6.24])work.block(trim,x,y,front+.82,1.42,.48,1.49);
      work.block(bronze,x,2.4,front+1.35,.7,1.12,.18).rotation.z=Math.PI/4;
      work.block(glint,x,2.4,front+1.49,.18,.64,.06).rotation.z=Math.PI/4;
      aura(scene,x,2.4,front+1.56,"#48cbb1",1.82,.38);
    }
    for(const z of [-halfD,0,halfD])work.block(trim,cx,6.6,cz+z,width+6,.45,.8);
  }
  work.finish();
  scene.fogMode=Scene.FOGMODE_EXP2;
  scene.fogDensity=.023;
  scene.fogColor=Color3.FromHexString("#172734");
  return (time:number)=>{for(const light of lamps)light(time);};
}
