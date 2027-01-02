import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {HemisphericLight} from "@babylonjs/core/Lights/hemisphericLight";
import {RenderTargetTexture} from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import {Color3,Color4} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Scene} from "@babylonjs/core/scene";
import {createGalvikBody} from "./galvikBody.ts";

/** Smithing is drawn in 2D. Photograph the actual posed hand once per
 * shop, then draw that frame in the hammer's existing coordinate system. */
export async function smithGrip(shop:Scene){
  const scene=new Scene(shop.getEngine(),{virtual:true});
  try{
    const body=createGalvikBody(scene,"galvik-smith");
    await body.ready;
    if(shop.isDisposed||!body.available)return;
    const hammer={wrist:new Vector3(.313,1.113,.321),forward:new Vector3(-.12,-1,.29),
      palm:new Vector3(-1,.11,0),curl:1.04};
    body.pose({hands:[{...hammer,wrist:new Vector3(-.27,1.09,.05)},hammer]});
    const grip=body.sockets[1].grip.position;
    const camera=new FreeCamera("smith-portrait",new Vector3(1,grip.y,grip.z),scene);
    camera.rotation.y=-Math.PI/2;
    camera.mode=FreeCamera.ORTHOGRAPHIC_CAMERA;
    camera.orthoLeft=-.34;camera.orthoRight=.14;
    camera.orthoTop=.23;camera.orthoBottom=-.09;
    camera.minZ=.03;camera.maxZ=.86;
    const light=new HemisphericLight("forge-coals",new Vector3(1,1,1),scene);
    light.diffuse=new Color3(1,.84,.69);light.groundColor=new Color3(.81,.29,.12);
    const width=720,height=480;
    const target=new RenderTargetTexture("smith-grip",{width,height},scene,false,true);
    target.activeCamera=camera;target.clearColor=new Color4(0,0,0,0);
    const skin=scene.getMeshByName("galvik-smith-skin")!;
    target.renderList=[skin];
    await skin.material!.forceCompilationAsync(skin);
    if(shop.isDisposed)return;
    scene.updateTransformMatrix(true);
    skin.skeleton!.prepare();
    target.render();
    const pixels=await target.readPixels();
    if(!pixels)return;
    const frame=document.createElement("canvas");
    frame.width=width;frame.height=height;
    frame.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(
      new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength)),width,height),0,0);
    return frame;
  }catch(error){
    if(!shop.isDisposed)console.warn("Smith grip unavailable",error);
  }finally{scene.dispose();}
}
