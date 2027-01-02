import {PATTERNS,beatPhase,mark,mustTurn,workHeat,type SmithWork} from "./game/smithing.ts";

const left=132,span=636,centre=214;
export const aimAt=(x:number)=>Math.max(0,Math.min(1,(x*900-left)/span));

/** Draw the stationary stone hearth and forged anvil once. The swinging
 * head, workpiece, reflected light and sparks are projected on top. */
export function smithScene(canvas:HTMLCanvasElement,portrait?:Promise<HTMLCanvasElement|undefined>){
  let grip:HTMLCanvasElement|undefined;
  void portrait?.then(frame=>{grip=frame;});
  const base=document.createElement("canvas");
  base.width=canvas.width=1350;base.height=canvas.height=570;
  let c=base.getContext("2d")!;
  c.scale(1.5,1.5);
  type Paint=string|CanvasGradient;
  const gradient=(x:number,y:number,u:number,v:number,...tones:string[])=>{
    const g=c.createLinearGradient(x,y,u,v);
    tones.forEach((s,i)=>g.addColorStop(i/(tones.length-1),s));return g;
  };
  const glow=(x:number,y:number,r:number,tone:string)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,tone);g.addColorStop(1,"transparent");
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  };
  function path(d:string,fill:Paint,edge?:Paint,width=1){
    const p=new Path2D(d);c.fillStyle=fill;c.fill(p);
    if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p);}
    return p;
  }
  function disk(x:number,y:number,r:number,fill:Paint,edge?:Paint,width=1){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  }
  let seed=67;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  c.fillStyle="#110f12";c.fillRect(0,0,900,380);
  for(let row=0;row<8;row++)for(let n=-1;n<9;n++){
    const x=n*124+row%2*62,y=row*46-9;
    c.fillStyle=gradient(x,y,x+10,y+43,"#302727","#211d20","#131317");
    c.fillRect(x,y,122,44);
  }
  path("M40 143V96 A144 142 0 0 1 328 96V143Z","#110808","#493328",12);
  for(let i=0;i<240;i++){
    const x=45+random()*273,y=82+random()*64;
    disk(x,y,random()*12,["#381713","#78210e","#df4d0d","#1d1011"][i%4],"#ff7b2066");
  }
  for(let i=0;i<32;i++){
    const x=72+random()*210;
    c.save();c.translate(x,114);c.scale(.38+random()*.7,.2+random());
    path("M-24 0Q-25 -37 14 -95Q-2 -41 22 -24L18 0Z",
      gradient(0,-95,0,0,"#dc380000","#fa510aad","#ffcd4e"));c.restore();
  }
  glow(180,103,230,"#ff6e1bbd");glow(180,110,100,"#ffce6580");
  path("M0 130L900 136V380H0Z",gradient(0,130,0,350,"#4c281d","#1d1415","#0e0e12"));
  for(let i=0;i<2200;i++){
    c.fillStyle=i%2?"#0002":"#ffb98215";c.fillRect(random()*900,132+random()*248,50*random(),random()*1.8);
  }
  path("M250 248H682L640 332L731 380H160L258 332Z",gradient(200,280,706,282,"#413430","#19191c","#07090c","#343336"));
  path("M38 207L137 190L820 204L846 276Q814 348 610 335L227 339Q177 297 124 290Z",
    gradient(104,225,812,353,"#634035","#37383e","#191a20","#292a31","#101218"),"#09090c",4);
  path("M130 271L845 266L845 284L166 291Z",gradient(130,271,842,280,"#a76d49","#4d4a47","#555253","#181920"));
  const face=path("M28 202Q113 183 177 140L775 137L844 242L843 269L168 277Q117 249 28 202Z",
    gradient(80,151,814,252,"#8d5840","#49454a","#72737a","#444246","#292e39","#55585f"),"#b89d79",2);
  c.save();c.clip(face);
  for(let i=0;i<3500;i++){
    c.fillStyle=i%2?"#fff1":"#0002";c.fillRect(random()*900,137+random()*145,random()*9,random()*1.6);
  }
  for(let i=0;i<180;i++){
    const x=random()*900,y=146+random()*135;
    c.strokeStyle=i%2?"#fff2":"#0002";c.lineWidth=random();c.beginPath();c.moveTo(x,y);
    c.lineTo(x+random()*65,y+random()*27-11);c.stroke();
  }
  c.restore();
  path("M388 297L455 292L518 296L455 300Z","#bda77977");
  path("M435 306L455 295L475 306L455 329Z M449 309L455 318L461 309L455 304Z","#ac8145","#e2bf78");
  for(let i=0;i<10000;i++){
    c.fillStyle=i%2?"#0002":"#ffcb9210";c.fillRect(random()*900,random()*380,random()*3,random()*2);
  }
  c=canvas.getContext("2d")!;c.scale(1.5,1.5);
  const blade=new Path2D("M120 -23L686 -26L779 0L686 26L120 23Z");
  const point=new Path2D("M120 -23L245 -15L298 -36L580 -43L782 0L580 43L298 36L245 15L120 23Z");
  const collar=new Path2D("M120 -14H217V-36H327V-14H395V-36H506V-14H564V-36H666V-14H777V14H666V36H564V14H506V36H395V14H327V36H217V14H120Z");
  const hide=new Path2D("M116 -43Q142 -30 192 -53L701 -47L774 -53L759 42L696 54L171 45L122 54Z");
  const pieces={"forged-sword-shield":blade,"forged-spear":point,"forged-staff":collar,"ghoul-leather-vest":hide};
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (work:SmithWork,time:number,aim:number,turnAt:number,lastX:number)=>{
    const leather=work.output==="ghoul-leather-vest";
    const phase=beatPhase(work,time);
    const x=left+mark(work)*span,dt=time-work.lastHit;
    const finished=work.hits.length===6;
    const quench=finished&&!leather?Math.max(0,Math.min(1,(dt-.13)*1.3)):0;
    const heat=workHeat(work,time)*(1-quench);
    c.drawImage(base,0,0,900,380);
    c.save();c.globalCompositeOperation="lighter";
    glow(175,97,135+Math.sin(time*8)*6,work.heating&&!leather?"#ff962acd":"#d764192e");
    if(!leather)glow(450,centre,303,"rgba(244,80,10,"+heat*.006+")");
    for(let i=0;i<26;i++){
      const p=(time*(.36+i%3*.15)+i*.381)%1;
      disk(91+(i*79)%196+Math.sin(p*4+i)*18,128-p*130,1.4*(1-p),"#ff9b4b");
    }
    c.restore();
    c.save();c.translate(0,centre);
    const flip=Math.max(0,Math.min(1,(time-turnAt)/.39));
    c.translate(0,-Math.sin(flip*Math.PI)*41);
    c.scale(1,work.turned?Math.cos(flip*Math.PI):1);
    const piece=pieces[work.output];
    c.shadowColor="#000b";c.shadowBlur=12;c.shadowOffsetY=12;c.fillStyle="#271513";c.fill(piece);
    c.shadowBlur=0;c.shadowOffsetY=0;
    const h=(heat-20)*.4;
    c.fillStyle=leather?gradient(0,-42,0,48,"#7f4826","#552f1d","#36201b","#694329"):
      gradient(0,-40,0,40,"#9f4b24",`hsl(${h},94%,${18+heat*.59}%)`,
      `hsl(${h+9},100%,${20+heat*.68}%)`,`hsl(${h},100%,${18+heat*.5}%)`,"#bb3d14");
    c.fill(piece);c.strokeStyle=leather?"#ab8252":"#ffa64c";c.lineWidth=2;c.stroke(piece);
    c.save();c.clip(piece);
    for(let i=0;i<110;i++){
      c.fillStyle=i%2?"#3818082b":"#fff2";c.fillRect(119+i*6,(i*109)%74-37,6+i%18,1.5);
    }
    if(!leather)path("M115 0L760 0L190 10Z","#fff2");
    else {
      c.setLineDash([6,6]);c.strokeStyle="#d6b780";c.strokeRect(151,-32,577,64);c.setLineDash([]);
      for(const u of [.19,.5,.81]){
        const v=left+u*span;
        disk(v,0,18,"#22160e","#ad7e3a",3);
        disk(v,0,12,gradient(v,-10,v,11,"#ffe2a1","#a77e40","#795225"));
      }
    }
    for(let i=work.turned?3:0;i<work.hits.length;i++){
      const struck=left+span*PATTERNS[work.output].marks[i];
      if(leather){
        disk(struck,0,15,"#422b15","#ffcc79",2);
        disk(struck,0,10,gradient(struck,-10,struck,9,"#fff4bf","#d49c49","#7f542a"));
        path("M"+struck+" -5l5 5l-5 5l-5 -5Z","#79512c");
      }else{
        c.save();c.translate(struck,0);c.scale(1.7,.45);
        disk(0,0,17,"#6e371a2b","#ffe7b44d");c.restore();
      }
    }
    if(quench)c.fillStyle=gradient(0,-25,0,27,"#4c5158","#c6c7c7","#8c9199","#343744","#98989c");
    if(quench){c.globalAlpha=quench;c.fill(piece);}
    c.restore();
    path("M-10 -58L101 -11L182 -16L189 -6L106 2L-10 -14Z M-10 55L100 10L181 19L187 8L106 -4L-10 17Z",
      gradient(32,-36,122,32,"#171315","#664e43","#252427","#766458"),"#171418",2);
    disk(85,0,12,"#4e473f","#a8845c",3);
    c.restore();
    if(!mustTurn(work)&&!finished){
      const onBeat=Math.min(phase,1-phase)<.12;
      const radius=23+48*(1-phase);
      disk(x,centre,23,"#230f1180","#ffe7a4",2.5);
      disk(x,centre,radius,"transparent",onBeat?"#fffbc9":"#ffe9c9b0",onBeat?6:2);
      disk(x,centre,5,"#fcf9e1");
      disk(left+span*aim,centre,10,"#21101c44","#fff",2);
    }
    const blow=!still&&dt<.27?Math.sin(Math.PI*Math.min(1,dt/.27)**.6):0;
    c.save();c.translate(left+span*(blow?lastX:aim),centre-119+blow*114);
    c.rotate(-.43+blow*.42);
    path("M3 -50L498 85L491 112L-12 -25Z",gradient(0,-47,-8,-15,"#5e341b","#aa6534","#49251b","#281511"),"#211613",3);
    path("M-39 0L-41 -17L-34 -33L-39 -83L-26 -97H27L42 -86L36 -28L44 -18L41 0Z",
      gradient(-39,-45,42,-40,"#252630","#95959b","#484c56","#272731","#65616a","#252733"),"#161622",3);
    path("M-41 -15H43L40 0H-39Z",gradient(0,-15,0,0,"#a49684","#65574d","#ffb65c"));
    if(grip){
      // The projection faces the back of the hand. Align the grip socket
      // with the shaft and flip WebGL's bottom-up pixel rows.
      c.save();c.translate(414,76);c.rotate(.82);c.scale(-1,-1);
      c.drawImage(grip,-374,-99,528,352);c.restore();
    }
    disk(0,-49,17,"#362b25","#c19057",3);disk(0,-49,9,"#8f6235","#231c17",2);
    c.restore();
    if(quench&&!still&&dt<1.6){
      c.save();c.globalCompositeOperation="screen";
      for(let i=0;i<22;i++){
        const age=Math.max(0,dt-.18-i%7*.042);
        c.globalAlpha=Math.max(0,Math.min(.4,age*2,1.3-age));
        glow(160+i*28+Math.sin(age*5+i)*23,centre-age*(82+i%4*27),24+age*62,"#e1dbccaf");
      }
      c.restore();
    }
    if(dt<.72&&!still){
      const age=Math.max(0,dt-.07);
      c.save();c.globalCompositeOperation="lighter";
      glow(left+span*lastX,centre,95,"rgba(255,172,54,"+Math.max(0,1-age*4)+")");
      for(let i=0;i<(leather?12:43);i++){
        const vx=Math.sin(i*31.7)*(68+i*10),vy=-60-(i*131)%500;
        const u=left+span*lastX+age*vx,v=centre+age*vy+600*age*age;
        c.globalAlpha=Math.max(0,1-age*1.65);c.strokeStyle=i%3?"#ff9a37":"#fff1a1";c.lineWidth=i%3+1;
        c.beginPath();c.moveTo(u,v);c.lineTo(u+vx*.031,v+(vy+1200*age)*.031);c.stroke();
      }
      c.restore();
    }
  };
}
