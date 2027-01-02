import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {brazier,inlay,metal,painted,Stonework} from "./arenaDressing.ts";
import {createRipplingWater} from "./cellarPondVisuals.ts";
import {HQ_COMBAT_WALK_DISTANCE} from "./hqCombatCue.ts";
import {hqHeroBodyForIdentity} from "./heroIdentity.ts";
import {tableChamber} from "./escapeTreasury.ts";
import {escapeCast} from "./escapeCast.ts";
import {createTettelVisual} from "./tettelVisual.ts";
import {shopFinish} from "./shopJoinery.ts";
import {dialogue} from "./escapeDialogue.ts";
import {glass} from "./escapeUnderworld.ts";
import {ease} from "./escapeJourney.ts";
import {scoreEffects,type EscapeStage,type EscapeContext,type EscapeStory} from "./escapeStage.ts";

const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle));

function vault({scene,surface,lamp}:EscapeStage,miniature=false){
  const {floor,iron,gold,woodEdge}=shopFinish(scene),w=new Stonework(scene,"crypt");
  const h=miniature?1.34:5.22;
  surface(0,-.17,4,13,.34,17,floor);
  inlay(scene,0,.009,4,4,false);
  const flames:Array<(time:number)=>void>=[];
  for(const s of [-1,1]){
    surface(6.46*s,h/2,4,.4,h,17);
    surface(0,h/2,4+s*8.46,13,h,.4);
    for(let i=0;i<5;i++){
      const z=4*i-4;
      w.drum(iron,s*6,h/2,z,.79,h,.72,8);
      for(const y of [.12,h-.12])w.drum(gold,s*6,y,z,.97,.18,.97,8);
    }
    flames.push(brazier(scene,w,iron,s*5.45,1.08,s*3+4,false));
    lamp(s*4.74,2.1,s*3+4,"#ff9748",4.4,9);
    if(miniature){
      w.block(woodEdge,s*8,-.4,4,3.8,.92,24);
      w.block(woodEdge,0,-.4,s*10+4,20,.92,3.8);
    }
  }
  if(!miniature){
    surface(0,h,4,14,.32,17);
    for(let i=-6;i<=6;i++)w.drum(iron,i*.37,2,12.13,.089,4);
    w.block(gold,0,3.94,12.11,4.93,.11,.14);
    for(let i=0;i<=12;i++){
      const a=i*Math.PI/12;
      w.block(iron,2.6*Math.cos(a),1.89+2.6*Math.sin(a),12.07,.75,.66,.42).rotation.z=a;
    }
  }
  w.finish();
  return (time:number)=>flames.forEach(f=>f(time));
}

function ghoulHands({scene,lens}:EscapeStage){
  const flesh=metal(scene,"gangrene","#757d54"),skin=metal(scene,"sinew","#544942");
  const claw=metal(scene,"nail","#d8c495"),cloth=metal(scene,"shroud","#3c2925");
  const hands=[-1,1].map(s=>{
    const hand=new TransformNode("claw",scene),w=new Stonework(scene,"rotting-hand");
    hand.parent=lens;
    w.drum(flesh,0,-.064,-.127,.103,.337,.062).rotation.x=1.09;
    w.drum(cloth,0,-.039,-.085,.106,.084,.093).rotation.x=1.09;
    w.add(MeshBuilder.CreateSphere("palm",{diameterX:.129,diameterY:.067,diameterZ:.165},scene),flesh,0,.014,.046);
    for(let i=0;i<5;i++){
      const thumb=i===0,x=s*(i-2.41)*.029,front=thumb?.024:.1;
      const len=thumb?.057:.091-.009*Math.abs(2-i);
      w.drum(skin,x,.04,front-.022,.022,.092,.008).rotation.x=1.33;
      w.drum(flesh,x,.052,front+.028,.027,len,.019).rotation.x=1.06;
      w.drum(flesh,x,.06,front+len,.021,.055,.014).rotation.x=2.06;
      w.drum(claw,x,.024,front+len+.039,.016,.063,0).rotation.x=2.67;
    }
    w.finish(hand);return {hand,s};
  });
  return (t:number,fall=0)=>hands.forEach(({hand,s})=>{
    hand.position.set(s*.23,-.187+.011*Math.sin(t*3+s)-.38*fall,.439+.014*Math.cos(t*2+s));
    hand.rotation.set(-.11+.062*Math.cos(t*2+s),-.47*s,s*(.38+.12*Math.sin(t*2)));
  });
}

export function createGhoul(stage:EscapeStage,{state,sfx}:EscapeContext):EscapeStory{
  const {scene,lens,lamp}=stage,flames=vault(stage),hands=ghoulHands(stage);
  const cold=lamp(0,1.96,2,"#aaffbb",.63,6.6);
  const voice=dialogue(sfx,["ghoul"]);
  // Snapshot identities only. A sale is remembered only if the corresponding
  // weapon and the hero's receipt are both still present in this campaign.
  const alive=state.adventurers.filter(h=>h.status!=="dead");
  const tanks=alive.filter(h=>h.role==="tank");
  const buyer=tanks.find(h=>h.equipment.weapon&&state.events.some(e=>
    e.type==="sale"&&e.adventurerId===h.id&&e.itemId===(h.equipment.weapon==="Iron Sword"?"iron-sword":"forged-sword-shield")));
  const first=buyer??tanks.find(h=>h.equipment.weapon)??tanks[0];
  const lead={id:first?.id??"vision",name:first?.name??"Alric",role:"tank" as const,
    equipment:{...first?.equipment,weapon:first?.equipment.weapon??"Iron Sword",armor:first?.equipment.armor??null}};
  const cast=escapeCast(scene,"hunters",[lead,...alive.filter(h=>h!==first&&hqHeroBodyForIdentity(h.id,h.name)).slice(0,2)],"scaled");
  const party=cast.roots;
  party.forEach((root,i)=>{
    root.position.set(i===1?-2:i===2?2:0,0,i===0?8.6:10);
    root.rotation.y=Math.PI;
  });
  const travel=party.map(()=>0);
  function animate(time:number,advance:number,swing=0,lunge=0){
    flames(time);cold.position.copyFrom(lens.position);cold.position.y+=.44;
    const p=lens.position;
    party.forEach((root,i)=>{
      const x=p.x-root.position.x,z=p.z-root.position.z;
      const gap=Math.hypot(x,z),attack=i===0&&swing>0;
      // The final step covers the remaining gap, even if the player ran
      // until the chase timed out. Stay clear of the first-person camera.
      const walk=Math.max(0,attack?(gap-.86)*lunge:Math.min(advance,gap-(i?2.54:1.04)));
      root.rotation.y=Math.atan2(x,z);
      root.position.x+=Math.sin(root.rotation.y)*walk;root.position.z+=Math.cos(root.rotation.y)*walk;
      travel[i]+=walk;
      const step=((walk?travel[i]/HQ_COMBAT_WALK_DISTANCE:time*.43)+i*.21)%1;
      const motion=attack?"combat.attack.sword_shield":walk?"hero.walk":"hero.idle";
      const actor=cast.pose(i,motion,attack?swing:step,{time});
      if(!actor)return;
      const stride=walk&&!attack?.5*Math.sin(travel[i]*4.3):0;
      actor.legs[0].rotation.x=stride;actor.legs[1].rotation.x=-stride;
      actor.arms[0].rotation.x=.85-stride;
      actor.arms[1].rotation.x=.91+stride+1.93*Math.sin(swing*4.1);
    });
  }
  const sounds=scoreEffects(sfx,[[.58,"ghoul-growl"],[2.62,"ghoul-aggro"],[3.29,"hero-step"],[3.7,"hero-step"]]);
  // The blade crosses the lens late in the baked downswing.
  const impact=1.22;
  const strike=scoreEffects(sfx,[[.88,"hero-attack"],[impact,"ghoul-hurt"],[impact+.34,"ghoul-death"]]);
  let stepIn=0;
  const heading=lens.rotation.clone();
  let time=0;
  return {
    castReady:cast.ready,
    walk(dt){
      time+=dt;sounds(time);hands(time);
      const p=lens.position;
      p.x=clamp(p.x,-4.76,4.76);p.z=clamp(p.z,-3,10.96);p.y=1.38+.022*Math.sin(time*3);
      for(const root of party){
        const dx=p.x-root.position.x,dz=p.z-root.position.z;
        const distance=Math.hypot(dx,dz);
        if(distance<.84){
          const angle=Math.atan2(dx,dz);
          p.x=root.position.x+.84*Math.sin(angle);p.z=root.position.z+.84*Math.cos(angle);
        }
      }
      animate(time,dt*(time<2.8?0:time>9?8:2.9));
      heading.copyFrom(lens.rotation);
      return time>3.32&&(Math.hypot(party[0].position.x-p.x,party[0].position.z-p.z)<1.46||time>15)?0:-1;
    },
    caption:()=>time<2.68?"What’s that smell?":buyer?"Wait. I sold you that sword!":lead.name+"? It’s me!",
    finish(t,reduced){
      const look=ease(t,0,.53),fall=ease(t,impact,2.06),hero=party[0].position;
      const yaw=Math.atan2(hero.x-lens.position.x,hero.z-lens.position.z);
      lens.rotation.set(heading.x*(1-look)-.13*look-.47*fall,heading.y+wrap(yaw-heading.y)*look,reduced?0:.93*fall);
      lens.position.y=1.38-1.19*fall;
      const reach=ease(t,.68,impact);
      animate(time+t,0,ease(t,.44,1.53),stepIn<1?(reach-stepIn)/(1-stepIn):0);
      stepIn=reach;hands(time+t,fall);strike(t);
      voice.update(t>1.92?"ghoul":undefined);
      return {phase:t<impact?"attack":"slain",caption:t>2.09?"Well. At least the bloody sword works.":"",
        flashColor:t<1.62?"#9e1912":"#070509",
        blackout:t<1.62?(reduced?.1:.64)*ease(t,impact-.05,impact+.04)*(1-ease(t,impact+.04,1.62)):ease(t,4.36,5.69),done:t>6};
    },dispose:voice.dispose,
  };
}

export function createGlass(stage:EscapeStage,{sfx}:EscapeContext):EscapeStory{
  const {scene,lens,lamp,surface}=stage,flames=vault(stage,true);
  const {gold,iron}=shopFinish(scene);
  tableChamber(stage);
  const giant=createTettelVisual(scene,"apprentice");let ready=false;
  giant.root.scaling.setAll(17);giant.root.position.set(0,-21,23);giant.root.rotation.y=Math.PI;
  void giant.ready.then(ok=>{ready=true;if(!scene.isDisposed)giant.root.setEnabled(ok);});
  lamp(3,10,9,"#ffce94",3.9,22);
  const walls=[-1,1,0].map((s,i)=>{
    const block=surface(4.41*s,-2,4+(s?0:6.4),s?1.25:7.4,2.48,s?11:1.26);
    const crown=surface(0,1.24,0,s?1.31:7.46,.096,s?11.2:1.31,iron);crown.parent=block;
    return {block,at:1.38+i*.74};
  });
  const water=MeshBuilder.CreateGround("flash-flood",{width:12.48,height:16.42},scene);
  const waves=createRipplingWater(scene,12.48,16.42);water.material=waves;water.position.z=4;
  const storm=lamp(0,2,4,"#acbdff",0,10);
  const spark=glass(scene,"#bdaaff");
  const bolt=MeshBuilder.CreateTube("fork",{path:Array.from({length:24},(_,i)=>
    new Vector3(.7*Math.sin(i*17),i*.65,.46*Math.sin(i*4))),radius:.061,tessellation:6},scene);
  bolt.material=spark;
  const jar=new TransformNode("tumbler",scene),rim=new Stonework(scene,"cut-glass");
  const clear=metal(scene,"crystal","#8fd6fd",.91);clear.alpha=.155;clear.backFaceCulling=false;
  const pane=MeshBuilder.CreateCylinder("glass",{height:4.8,diameterTop:3.58,diameterBottom:4.56,tessellation:48,cap:2},scene);
  pane.material=clear;pane.parent=jar;pane.position.y=2.4;
  const glint=glass(scene,"#a8e8f4");glint.alpha=.44;
  for(const h of [.09,.21,4.41,4.63])rim.ring(h===.21?gold:glint,0,h,0,4.56-.208*h,.054).rotation.x=0;
  for(let i=0;i<16;i++){
    const a=2*Math.PI*i/16;
    const edge=rim.drum(glint,2.04*Math.sin(a),2.4,2.04*Math.cos(a),.018,4.81);
    edge.rotation.set(-.103*Math.cos(a),0,.103*Math.sin(a));
  }
  rim.drum(gold,0,4.89,0,1.19,.25);
  rim.finish(jar);
  // The bill is a prop beneath the glass. Light it like parchment even
  // under the giant work lamp, which otherwise blows out the writing.
  const note=new TransformNode("scrap",scene);
  const paper=metal(scene,"receipt","#a57846",0);
  const stock=MeshBuilder.CreateBox("slip",{width:5.74,height:.042,depth:5.74},scene);
  stock.parent=note;stock.material=paper;
  const face=MeshBuilder.CreateGround("stock-note",{width:5.74,height:5.74},scene);
  face.parent=note;face.position.y=.022;
  const print=metal(scene,"stock-ink","#ffffff",0);
  print.disableLighting=true;
  const ink=painted(scene,"galviks-ledger",1536,c=>{
    const tint=c.createRadialGradient(782,560,130,768,768,840);
    tint.addColorStop(0,"#edd398");tint.addColorStop(.72,"#cfa465");tint.addColorStop(1,"#855132");
    c.fillStyle=tint;c.fillRect(0,0,1536,1536);
    c.fillStyle="rgba(88,39,12,.075)";
    for(let i=1;i<29000;i++)c.fillRect((i*937)%1536,(i*i*73+i*19)%1531,1+i%6,1);
    c.strokeStyle="#704225";c.lineWidth=3;
    c.strokeRect(54,56,1428,1424);c.strokeRect(62,64,1412,1408);
    c.fillStyle="rgba(88,39,12,.42)";
    for(const y of [373,379,507,513,619,876,883,980,1077,1174,1271,1368])c.fillRect(116,y,1304,3);
    c.fillStyle="#442312";c.textAlign="center";
    c.font="bold 54px Georgia, serif";c.fillText("GALVIK’S SHOP",768,462);
    c.font="bold 38px Georgia, serif";c.fillText("1   ×   SHOPKEEPER",768,580);
    c.font="italic 32px Georgia, serif";c.fillText("Condition: used",768,943);
  });
  print.emissiveTexture=ink;face.material=print;note.setEnabled(false);
  let stamped=false;
  function stamp(){
    const c=ink.getContext() as CanvasRenderingContext2D;
    c.save();c.translate(768,703);c.rotate(-.08);c.strokeStyle=c.fillStyle="#922b1e";
    c.lineWidth=7;c.strokeRect(-249,-50,498,100);
    c.lineWidth=2;c.strokeRect(-239,-40,478,80);
    c.font="bold 46px Georgia, serif";c.textAlign="center";c.fillText("RETURN TO STOCK",0,16,450);
    c.restore();ink.update();stamped=true;
  }
  const voice=dialogue(sfx,["glass"]);
  const spell=scoreEffects(sfx,[[1.38,"wall-raise"],[2.12,"wall-raise"],[2.86,"wall-raise"],[4.13,"water-rise"],[7,"relic-lightning"]]);
  const catchIt=scoreEffects(sfx,[[1.31,"portal-lock"],[2.18,"curse-drag"],[3.27,"cottage-knock"],[3.88,"light-kindled"]]);
  const pos=lens.position.clone(),heading=lens.rotation.clone();
  let time=0;
  function pose(t:number){
    flames(t);giant.animate("idle",t);
    for(const {block,at} of walls)block.position.y=-1.38+2.59*ease(t,at,at+.77)*(1-ease(t,8,9.43));
    waves.setFloat("time",t);water.position.y=-.07+.99*ease(t,4.1,6.14)-.99*ease(t,7.36,9.28);
    bolt.setEnabled(t>7&&t<7.41);
    storm.intensity=9*ease(t,6.72,7.05)*(1-ease(t,7.05,7.86));
  }
  return {
    castReady:()=>ready,
    walk(dt){
      time+=dt;
      const p=lens.position;
      p.x=clamp(p.x,-3.22,3.22);p.z=clamp(p.z,-2.36,9.23);
      if(time<6.68)bolt.position.set(p.x,0,p.z+2.24);
      storm.position.copyFrom(bolt.position);storm.position.y=1.48;
      pose(time);spell(time);
      jar.position.set(p.x,10,p.z);heading.copyFrom(lens.rotation);pos.copyFrom(p);
      return time>=9.54?0:-1;
    },
    caption:()=>time<3?"Tettel? Step away from the table.":time<6.6?"Where did you learn to do that?":"Careful with the—",
    finish(t,reduced){
      const catchGlass=ease(t,.21,1.41),tilt=ease(t,0,.74),read=ease(t,1.48,2.77),lift=ease(t,4.14,6.93);
      pose(time+t);catchIt(t);
      const y=3.12*lift,x=pos.x*(1-lift),z=pos.z+(10.7-pos.z)*lift;
      jar.position.set(x,10*(1-catchGlass)+.08+y,z);
      if(!stamped&&t>=3.27)stamp();
      note.setEnabled(t>1.71);note.position.set(x+6*(1-ease(t,1.71,2.96)),y+.033,z);
      lens.position.set(x,1.7+y,z);
      lens.rotation.set(heading.x*(1-tilt)+tilt*((reduced?-.23:-.69)*(1-read)+1.24*read*(1-lift)+.09*lift),
        wrap(heading.y)*(1-tilt),reduced?0:.09*lift*Math.sin(t*3));
      voice.update(t>=3.89?"glass":undefined);
      return {phase:t<1.45?"glass":t<4.14?"paper":"lift",caption:t>=4.1?"Put. The fucking glass. Down!":"",
        blackout:ease(t,7.53,8.52),done:t>=8.56};
    },dispose(){voice.dispose();giant.dispose();},
  };
}
