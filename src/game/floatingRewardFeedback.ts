import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {DynamicTexture} from "@babylonjs/core/Materials/Textures/dynamicTexture";
import type {Scene} from "@babylonjs/core/scene";
import {readyRewardIcon,prepareRewardIcons} from "../canvasSpriteIcons.ts";
import {rewardTokenAmount,rewardTokenName,type RewardToken} from "./rewardTokens.ts";

const LIFETIME=2800,MAX_BUBBLES=8;
interface Bubble{
  mesh:Mesh;material:StandardMaterial;texture:DynamicTexture;
  anchor:Vector3;started:number;alive:boolean;
  height:number;
}
/** Reusable world-space receipt/loot renderer. No simulation, picks, camera
 * control, save fields or timers. Only actual committed tokens are passed in. */
export function createFloatingRewardFeedback(scene:Scene){
  const bubbles:Bubble[]=[];
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let serial=0,disposed=false;
  const retire=(bubble:Bubble)=>{
    bubble.alive=false;bubble.mesh.dispose(false,true);
    const index=bubbles.indexOf(bubble);if(index>=0)bubbles.splice(index,1);
  };
  scene.onDisposeObservable.add(()=>{
    disposed=true;for(const b of bubbles)b.alive=false;bubbles.length=0;
  });
  scene.onBeforeRenderObservable.add(()=>{
    const now=performance.now();
    for(let i=bubbles.length-1;i>=0;i--){
      const b=bubbles[i];
      if(now-b.started>=LIFETIME)retire(b);
    }
    // Repack only the bounded active set, oldest first. Expired positions
    // are immediately reusable and the actual animated heights determine
    // separation, so differing receipt ages cannot eat the gap.
    for(let i=0;i<bubbles.length;i++){
      const b=bubbles[i];
      const age=Math.max(0,(now-b.started)/LIFETIME);
      b.material.alpha=Math.min(1,(1-age)*4);
      // A distant dungeon overview must remain readable; a near shop
      // receipt should not become a screen-covering slab.
      const distance=scene.activeCamera?Vector3.Distance(scene.activeCamera.position,b.anchor):10;
      const scale=Math.max(1,Math.min(3.2,distance/22));
      b.mesh.scaling.setAll(scale);
      let y=b.anchor.y+(reduced?0:age*.65);
      for(let j=0;j<i;j++){
        const other=bubbles[j];
        if(Vector3.DistanceSquared(other.anchor,b.anchor)>=.09)continue;
        const clearance=(other.height*other.mesh.scaling.y+b.height*scale)*.5+.09;
        y=Math.max(y,other.mesh.position.y+clearance);
      }
      b.mesh.position.y=y;
    }
  });
  return {show(anchor:Vector3,label:string,tokens:readonly RewardToken[]){
    if(disposed||document.hidden||!tokens.length)return;
    while(bubbles.length>=MAX_BUBBLES)retire(bubbles[0]);
    const id="world-reward-"+(++serial);
    const columns=Math.min(4,tokens.length);
    const rows=Math.ceil(tokens.length/columns);
    const cellWidth=170,rowHeight=70,header=43;
    const width=Math.max(270,columns*cellWidth+16),height=header+rows*rowHeight+8;
    const worldWidth=Math.max(1.05,columns*.56);
    const worldHeight=worldWidth*height/width;
    const texture=new DynamicTexture(id+"-texture",{width,height},scene,false);
    texture.hasAlpha=true;
    const mesh=MeshBuilder.CreatePlane(id,{width:worldWidth,height:worldHeight},scene);
    mesh.position.copyFrom(anchor);mesh.billboardMode=Mesh.BILLBOARDMODE_ALL;
    mesh.isPickable=false;mesh.checkCollisions=false;
    mesh.metadata={kind:"world-reward",label,tokens};
    const material=new StandardMaterial(id+"-material",scene);
    material.diffuseTexture=texture;material.useAlphaFromDiffuseTexture=true;
    material.disableLighting=true;material.emissiveColor=Color3.White();
    material.specularColor=Color3.Black();material.backFaceCulling=false;mesh.material=material;
    const bubble:Bubble={mesh,material,texture,anchor:anchor.clone(),started:performance.now(),
      alive:true,height:worldHeight};
    bubbles.push(bubble);
    const paint=()=>{
      if(!bubble.alive)return;
      const ctx=texture.getContext() as unknown as CanvasRenderingContext2D;
      ctx.clearRect(0,0,width,height);
      // No slab, border or per-token chip. Contrast travels with the ink.
      ctx.save();
      ctx.lineJoin="round";ctx.lineCap="round";
      const text=(value:string,x:number,y:number,maxWidth:number,font:string,color:string)=>{
        ctx.font=font;ctx.strokeStyle="#0a1012";ctx.lineWidth=4;
        ctx.shadowColor="#000";ctx.shadowBlur=5;
        ctx.strokeText(value,x,y,maxWidth);
        ctx.shadowBlur=0;ctx.fillStyle=color;
        ctx.fillText(value,x,y,maxWidth);
      };
      ctx.textAlign="center";
      text(label,width/2,31,width-20,"bold 25px sans-serif","#ead4a6");
      tokens.forEach((token,index)=>{
        const row=Math.floor(index/columns);
        const rowCount=Math.min(columns,tokens.length-row*columns);
        const x=(width-rowCount*cellWidth)/2+(index%columns)*cellWidth;
        const y=header+row*rowHeight;
        const icon=readyRewardIcon(token);
        const color=token.amount<0?"#ecb8a1":token.kind==="gold"?"#f1cb75":"#c0e8bf";
        ctx.textAlign="left";
        if(icon){
          ctx.shadowColor="#000";ctx.shadowBlur=6;
          ctx.shadowOffsetY=2;ctx.drawImage(icon,x+7,y+6,53,53);
          ctx.shadowOffsetY=0;ctx.shadowBlur=0;
          text(rewardTokenAmount(token),x+65,y+44,100,"bold 34px sans-serif",color);
        }else{
          text(rewardTokenAmount(token),x+9,y+27,cellWidth-18,"bold 26px sans-serif",color);
          text(rewardTokenName(token),x+9,y+54,cellWidth-18,"22px sans-serif","#f1dfbd");
        }
      });
      ctx.restore();
      texture.update();
    };
    paint();void prepareRewardIcons(tokens).then(paint);
  },clear(){for(const b of [...bubbles])retire(b);}};
}
