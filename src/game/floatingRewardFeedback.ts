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
    for(const b of [...bubbles]){
      const age=(now-b.started)/LIFETIME;
      if(age>=1){retire(b);continue;}
      b.mesh.position.y=b.anchor.y+(reduced?0:age*.65);
      b.material.alpha=Math.min(1,(1-age)*4);
      // A distant dungeon overview must remain readable; a near shop
      // receipt should not become a screen-covering slab.
      const distance=scene.activeCamera?Vector3.Distance(scene.activeCamera.position,b.anchor):10;
      const scale=Math.max(1,Math.min(3.2,distance/22));
      b.mesh.scaling.setAll(scale);
    }
  });
  return {show(anchor:Vector3,label:string,tokens:readonly RewardToken[]){
    if(disposed||document.hidden||!tokens.length)return;
    while(bubbles.length>=MAX_BUBBLES)retire(bubbles[0]);
    const id="world-reward-"+(++serial);
    const columns=Math.min(4,tokens.length);
    const rows=Math.ceil(tokens.length/columns);
    const width=columns*220,height=65+rows*94;
    const texture=new DynamicTexture(id+"-texture",{width,height},scene,false);
    texture.hasAlpha=true;
    const mesh=MeshBuilder.CreatePlane(id,{width:Math.max(1.05,columns*.65),height:Math.max(1.05,columns*.65)*height/width},scene);
    mesh.position.copyFrom(anchor);mesh.billboardMode=Mesh.BILLBOARDMODE_ALL;
    mesh.isPickable=false;mesh.checkCollisions=false;
    mesh.metadata={kind:"world-reward",label,tokens};
    const material=new StandardMaterial(id+"-material",scene);
    material.diffuseTexture=texture;material.useAlphaFromDiffuseTexture=true;
    material.disableLighting=true;material.emissiveColor=Color3.White();
    material.specularColor=Color3.Black();material.backFaceCulling=false;mesh.material=material;
    const bubble:Bubble={mesh,material,texture,anchor:anchor.clone(),started:performance.now(),alive:true};
    bubbles.push(bubble);
    const paint=()=>{
      if(!bubble.alive)return;
      const ctx=texture.getContext() as unknown as CanvasRenderingContext2D;
      ctx.clearRect(0,0,width,height);
      ctx.fillStyle="#101b20e8";ctx.fillRect(2,2,width-4,height-4);
      ctx.strokeStyle="#b49b69";ctx.lineWidth=3;ctx.strokeRect(3,3,width-6,height-6);
      ctx.textAlign="center";ctx.font="bold 26px sans-serif";ctx.fillStyle="#ead4a6";
      ctx.fillText(label,width/2,40,width-18);
      tokens.forEach((token,index)=>{
        const x=(index%columns)*220,y=65+Math.floor(index/columns)*94;
        const icon=readyRewardIcon(token);
        ctx.textAlign="left";
        if(icon){
          ctx.drawImage(icon,x+10,y+8,68,68);
          ctx.font="bold 42px sans-serif";
          ctx.fillStyle=token.kind==="gold"?"#f1cb75":token.amount>0?"#c0e8bf":"#ecb8a1";
          ctx.fillText(rewardTokenAmount(token),x+84,y+55,128);
        }else{
          ctx.font="bold 26px sans-serif";ctx.fillStyle="#f1dfbd";
          ctx.fillText(rewardTokenAmount(token),x+12,y+30,196);
          ctx.font="22px sans-serif";ctx.fillText(rewardTokenName(token),x+12,y+63,196);
        }
      });
      texture.update();
    };
    paint();void prepareRewardIcons(tokens).then(paint);
  },clear(){for(const b of [...bubbles])retire(b);}};
}
