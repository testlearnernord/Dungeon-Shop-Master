import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {metal,painted,Stonework} from "./arenaDressing.ts";
import {shopFinish} from "./shopJoinery.ts";
import {createThresholdDoor} from "./thresholdDoor.ts";
import {flecks} from "./escapeFlecks.ts";
import {ease} from "./escapeJourney.ts";
import type {EscapeStage} from "./escapeStage.ts";

// Scenery on separate planes. From the gate the skyline recedes behind
// the stalls. From the balcony the whole painted town can fly out as one.
function skyline(c:CanvasRenderingContext2D){
  const sky=c.createLinearGradient(0,0,0,623);
  sky.addColorStop(0,"#3362a3");sky.addColorStop(.52,"#84c5ed");
  sky.addColorStop(.86,"#ffdfab");sky.addColorStop(1,"#e99666");
  c.fillStyle=sky;c.fillRect(0,0,2048,1024);
  const gold=c.createRadialGradient(860,394,31,860,394,249);
  gold.addColorStop(0,"#fffde8");gold.addColorStop(.018,"#ffe6a9");
  gold.addColorStop(1,"#ffcb8c00");c.fillStyle=gold;c.fillRect(0,0,2048,1024);
  for(let i=0;i<80;i++){
    c.fillStyle="#fff4e452";c.beginPath();
    c.ellipse(i*177%2048,180+(i*297)%204,19+(i*37)%85,4+i%8,-.028,0,Math.PI*2);c.fill();
  }
  function roof(x:number,y:number,w:number,h:number){
    c.beginPath();c.moveTo(x-w,y);c.lineTo(x,y-h);c.lineTo(x+w,y);c.fill();
  }
  for(let i=0;i<137;i++){
    const x=i*15,y=502+28*Math.sin(i*9)-17*Math.sin(i);
    c.fillStyle="#926d79";c.fillRect(x-9,y,18,238);roof(x,y,10,13+i*11%56);
  }
  for(let i=0;i<53;i++){
    const x=i*40,y=535+21*Math.sin(i*7),spire=i%6===1;
    const top=spire?y-99:y;
    c.fillStyle=spire?"#d4895e":"#bb775b";c.fillRect(x-19,top,41,300);
    c.fillStyle="#ffcf89";c.fillRect(x-19,top,18,300);
    c.fillStyle="#573955";roof(x,top,26,spire?85:31);
    c.fillStyle="#673c46";c.fillRect(x-22,top,44,5);
    for(let row=0;row<8;row++)for(const dx of [-13,-2,9]){
      c.fillStyle=row%2===1&&dx===9?"#ffdb72":"#563345";c.fillRect(x+dx,top+14+row*23,5,12);
    }
    if(spire){
      c.fillStyle="#523148";c.fillRect(x-1,top-117,2,34);
      c.fillStyle="#b22735";c.fillRect(x,top-117,26,14);
      c.fillStyle="#ffd769";c.fillRect(x+8,top-115,3,11);
    }
  }
  for(let i=0;i<34;i++){
    const x=i*64,y=584+39*Math.sin(i*7);
    c.fillStyle="#6a3943";c.fillRect(x-33,y,66,300);
    c.fillStyle=i%2?"#9f3642":"#834339";roof(x,y,37,42);
    c.fillStyle="#fdb469";c.fillRect(x-18,y+13,11,26);c.fillRect(x+7,y+13,11,26);
  }
}

function spectators(c:CanvasRenderingContext2D,row:number){
  const coats=["#84243b","#146777","#765590","#d49533","#345585"];
  const faces=["#ffbc78","#cc7649","#ffda9d","#a45c44"];
  function circle(x:number,y:number,r:number,colour:string){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=colour;c.fill();
  }
  for(let i=0;i<24;i++){
    if(row===0&&i===11)continue;
    const x=21+i*42,y=98+12*Math.sin(i*15+row*2),n=i+row*3;
    const face=faces[n%4],coat=coats[n%5],hair=n%3?"#512b35":"#c15b38";
    for(const s of [-1,1]){
      const up=18+(n+s*7+35)*19%47;
      circle(x+s*24,y+15-up,6,face);
      c.strokeStyle=coat;c.lineWidth=9;c.beginPath();c.moveTo(x+s*11,y+25);
      c.lineTo(x+s*23,y+23-up);c.stroke();
    }
    c.fillStyle=coat;c.fillRect(x-17,y+14,34,170);
    c.fillStyle="#ffd483";c.fillRect(x-14,y+16,28,5);
    c.fillStyle="#0003";c.fillRect(x+6,y+22,9,142);
    for(let j=0;j<4;j++)circle(x,y+27+j*7,1.4,"#ffeaae");
    circle(x,y-2,17,hair);circle(x,y+3,14,face);
    for(const s of [-1,1])circle(x+s*5,y+2,1.8,"#321b28");
    circle(x,y+10,3,"#572936");
    if(n%3===0){
      circle(x-5,y+7,4,hair);circle(x+5,y+7,4,hair);
    }
    if(n%4===0){
      c.fillStyle=hair;c.fillRect(x-15,y,4,19);c.fillRect(x+11,y,4,19);
    }
    if(n%2){
      c.fillStyle=coat;c.fillRect(x-19,y-14,38,5);
      c.fillStyle="#fbe27f";c.fillRect(x+8,y-22,4,12);
    }
  }
}

/** Fixed balcony, movable scenery and one particularly devoted fan. */
export function pageant({scene,lamp,surface}:EscapeStage){
  const gate=createThresholdDoor(scene,"triumphal-gate",0,2.7);
  gate.root.scaling.set(1.48,1.34,1);gate.root.position.y*=1.34;
  const {woodEdge,wood,gold,iron,bronze,floor}=shopFinish(scene);
  const scarlet=metal(scene,"royal-velvet","#9e132b"),stone=new Stonework(scene,"royal-box");
  surface(0,-.16,1.75,10,.31,9.7,floor);
  surface(0,5.91,1.75,10,.3,9.7);surface(0,3,-2.91,10,6,.36);
  surface(0,5.32,2.7,10,1.43,.57);
  stone.block(scarlet,0,.009,1.67,2.97,.012,9.1);
  for(const s of [-1,1]){
    surface(4.79*s,3,1.75,.39,6,9.7);
    surface(3.28*s,2.33,2.7,3.04,4.7,.58);
    stone.block(gold,s*1.39,.018,1.68,.041,.013,9.1);
    for(const z of [-1.4,2.28,6.26]){
      const x=s*(z>5?2.16:2.08);
      stone.drum(iron,x,2.88,z,.48,5.92,.47);
      for(const h of [.21,.49,4.41,5.21])stone.drum(bronze,x,h,z,.621,.13);
      for(let i=0;i<6;i++)stone.drum(scarlet,x+s*(.18+i*.149),2.95,z-.318,.221,3.53,.219);
      for(const y of [1.21,1.37,4.62])stone.block(gold,x+s*.55,y,z-.43,.99,.053,.04);
      stone.ring(gold,x+s*.55,2.75,z-.448,.54,.04);
      stone.block(gold,x+s*.55,2.75,z-.45,.21,.21,.025).rotation.z=.785;
    }
  }
  stone.block(woodEdge,0,.81,6.35,9.7,.098,.195);
  stone.block(gold,0,.756,6.35,9.7,.035,.16);
  for(let i=-13;i<=13;i++){
    stone.drum(bronze,i*.35,.39,6.35,.105,.78,.08);
    stone.drum(gold,i*.35,.54,6.35,.17,.11,.13);
  }
  for(const s of [-1,1]){
    const x=1.74*s;
    stone.drum(bronze,x,2.14,7.36,.06,4.27);
    stone.drum(gold,x,4.38,7.36,.18,.43,.005);
    stone.block(bronze,x,4.11,7.36,.96,.073,.082);
    stone.block(scarlet,x,2.93,7.32,.82,2.38,.053);
    for(const dir of [-1,1]){
      stone.block(gold,x+dir*.357,2.96,7.28,.032,2.32,.035);
      stone.block(gold,x,2.62,7.276,.14,.53,.04).rotation.z=dir*.75;
    }
    stone.ring(gold,x,2.62,7.241,.54,.037);
    stone.block(gold,x,1.83,7.28,.82,.078,.042);
    stone.block(gold,x,1.98,7.28,.82,.026,.042);
  }
  stone.finish();
  lamp(0,2.8,.93,"#ffc473",2.63,6);
  const sun=lamp(0,3.31,5.42,"#ffcd90",2.77,6);
  const flats=new TransformNode("painted-city",scene);
  function flat(name:string,size:number,width:number,x:number,y:number,z:number,draw:(c:CanvasRenderingContext2D)=>void,cut=false){
    const map=painted(scene,name,size,draw);
    const mat=metal(scene,name,"#ffffff",0);
    mat.disableLighting=true;mat.emissiveTexture=map;
    if(cut){map.hasAlpha=true;mat.diffuseTexture=map;}
    const plane=MeshBuilder.CreatePlane(name,{width,height:width},scene);
    plane.position.set(x,y,z);plane.material=mat;plane.parent=flats;
    return plane;
  }
  // A wide skyline behind three independent rows of cheering cutouts.
  const town=flat("capital",2048,12.4,0,2.21,8.65,c=>{c.scale(1,2);skyline(c);});
  town.scaling.y=.5;
  const rows=[0,1,2].map(i=>{
    const width=8.15-i*.87;
    const row=flat("grandstand-"+i,1024,width,0,1.01+i*.22-.404*width,7.88+i*.26,c=>spectators(c,i),true);
    return {row,y:row.position.y};
  });
  const fan=new TransformNode("painted-fan",scene);
  fan.parent=flats;fan.position.set(-.18,.686,7.6);fan.scaling.setAll(.81);
  const dummy=new Stonework(scene,"cutout"),skin=metal(scene,"ochre","#de8b54");
  dummy.block(wood,0,.63,.057,.37,1.26,.075);
  dummy.block(woodEdge,0,.56,.11,.106,1.23,.08);
  dummy.block(scarlet,0,.46,0,.44,.89,.053);
  dummy.block(gold,0,.78,-.04,.44,.05,.024);
  dummy.drum(skin,0,1.028,-.008,.41,.068,.41,14).rotation.x=Math.PI/2;
  for(const s of [-1,1]){
    dummy.block(iron,s*.077,1.05,-.049,.039,.043,.02);
    dummy.block(scarlet,s*.293,.86,.005,.112,.58,.051).rotation.z=-s*.56;
    dummy.block(skin,s*.454,1.14,0,.106,.144,.045);
  }
  dummy.block(iron,0,.954,-.049,.113,.053,.021);
  dummy.block(gold,0,.56,-.053,.14,.14,.022).rotation.z=.785;
  dummy.ring(gold,0,.56,-.051,.28,.021);
  dummy.block(woodEdge,0,.237,-.04,.45,.11,.027);
  dummy.block(gold,0,.237,-.06,.09,.089,.026);
  for(const s of [-1,1]){
    dummy.block(woodEdge,s*.077,.99,-.066,.15,.043,.033).rotation.z=s*.21;
    dummy.block(woodEdge,s*.156,1.075,-.056,.057,.168,.03);
    dummy.block(woodEdge,s*.076,1.088,-.049,.093,.017,.024).rotation.z=s*.2;
    dummy.block(gold,s*.366,.991,-.037,.117,.048,.03).rotation.z=-s*.56;
  }
  dummy.block(scarlet,0,1.239,-.009,.43,.142,.105);
  dummy.block(gold,0,1.194,-.068,.54,.046,.039);dummy.finish(fan);
  const scraps=flecks(scene,"paper-applause",147,["#ffdf8a","#d9284e","#ffac4e","#ffffd1"]);
  return {
    gate,
    pose(clock:number,t:number,lift:number,reduced:boolean){
      flats.position.y=8.94*lift;
      sun.intensity=2.77-2.36*lift;
      const cheer=clock<0||reduced?0:1-ease(t,2.65,3.4);
      for(const [i,{row,y}] of rows.entries())row.position.y=y+.062*Math.sin(clock*6+i*2)*cheer;
      fan.rotation.z=.072*Math.sin(clock*5)*cheer-.46*ease(t,2.52,3.43);
      fan.rotation.x=-1.68*ease(t,2.71,3.44)+(reduced?0:.18*(ease(t,3.44,3.53)-ease(t,3.53,3.71)));
      const raining=clock>=0&&t<2.8&&!reduced;
      scraps.mesh.setEnabled(raining);
      if(!raining)return;
      for(let i=0;i<147;i++){
        const age=(i*.618+clock*.32)%1;
        const y=5.3-age*5.25,size=.038*(1-ease(t,1.28,2.78));
        scraps.put(i,3.82*Math.sin(i*176)+.29*Math.sin(13*age+i),y,5.63+(i*17%29)*.065,
          size*.56,size*Math.sin(age*22+i),size*.62,size*Math.cos(age*9+i));
      }
      scraps.flush();
    },
  };
}
