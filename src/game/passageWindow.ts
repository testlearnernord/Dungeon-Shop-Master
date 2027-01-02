import {FreeCamera} from "@babylonjs/core/Cameras/freeCamera";
import {RenderTargetTexture} from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import {Matrix,Vector3} from "@babylonjs/core/Maths/math.vector";
import {Frustum} from "@babylonjs/core/Maths/math.frustum";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import type {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {Skeleton} from "@babylonjs/core/Bones/skeleton";
import type {Scene} from "@babylonjs/core/scene";
import type {EscapeStage} from "./escapeStage.ts";
import {metal} from "./arenaDressing.ts";
import {localPoint,worldPoint,type Passage} from "./escapePassage.ts";

// Clip the aperture against the viewer's frustum, including the case where
// the viewer is at the jamb and no corner of the original door is on screen.
function aperture(frame:Passage,view:Matrix){
  let corners=[[-1.2,0],[1.2,0],[1.2,4],[-1.2,4]];
  for(const plane of Frustum.GetPlanes(view)){
    const distances=corners.map(([x,y])=>{
      const p=worldPoint(frame,x,0);
      return plane.normal.x*p.x+plane.normal.y*y+plane.normal.z*p.z+plane.d;
    });
    const clipped:number[][]=[];
    corners.forEach(([x,y],i)=>{
      const j=(i+1)%corners.length,a=distances[i],b=distances[j];
      if(a>=0)clipped.push([x,y]);
      if((a<0)!==(b<0)){
        const t=a/(a-b);
        clipped.push([x+t*(corners[j][0]-x),y+t*(corners[j][1]-y)]);
      }
    });
    if(!clipped.length)return null;
    corners=clipped;
  }
  const xs=corners.map(q=>q[0]),ys=corners.map(q=>q[1]);
  const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...ys),t=Math.max(...ys);
  if(r-l<.001||t-b<.001)return null;
  return {x:(l+r)/2,y:(t+b)/2,w:r-l,h:t-b};
}

const bucket=(pixels:number)=>pixels<144?128:pixels<288?256:pixels<570?512:pixels<860?768:1024;

/** A window into an existing scene, never a second scene tick. The near
 * clipping plane is the destination threshold. Anything between the virtual
 * eye and the threshold (walls, stock, other rooms) must be cut away. */
export function passageWindow({scene,lens}:EscapeStage,shop:Scene,
  name:string,parent:TransformNode,from:Passage,to:Passage,prepared:Set<Skeleton>){
  const screen=MeshBuilder.CreatePlane(name+"-view",{size:1},scene);
  screen.parent=parent;screen.isPickable=false;screen.setEnabled(false);
  const mat=metal(scene,name+"-glass","#000000",0);
  mat.disableLighting=true;mat.fogEnabled=false;screen.material=mat;
  const engine=scene.getEngine(),proj=Matrix.Identity();
  let eye:FreeCamera|undefined,target:RenderTargetTexture|undefined;
  scene.onDisposeObservable.addOnce(()=>{
    mat.emissiveTexture=null;
    target?.dispose();eye?.dispose();
  });
  return (open:boolean)=>{
    const at=localPoint(from,lens.position),d=-at.z;
    const rect=open&&d>.025&&aperture(from,lens.getTransformationMatrix());
    screen.setEnabled(!!rect);
    if(!rect)return;
    const {x,y,w,h}=rect;
    screen.position.set(x,y,0);
    screen.scaling.set(w,h,1);
    const scale=engine.getRenderHeight()/(2*d*Math.tan(lens.fov/2));
    const width=bucket(w*scale),height=bucket(h*scale);
    if(!target||!eye){
      const camera=eye=new FreeCamera(name+"-eye",Vector3.Zero(),shop);
      camera.rotation.y=to.yaw;
      target=new RenderTargetTexture(name+"-shop",{width,height},shop,false,true);
      target.activeCamera=camera;
      target.renderParticles=false;
      const player=shop.getTransformNodeByName("galvik-grounded-body");
      target.renderListPredicate=mesh=>{
        // The shop only animates during this pass. Its last first-person
        // pose would otherwise stand headless in the destination doorway.
        if(player&&mesh.isDescendantOf(player))return false;
        if(!mesh.isVisible||!mesh.isEnabled()||!mesh.visibility||!(mesh.layerMask&camera.layerMask))return false;
        mesh.computeWorldMatrix();
        if(!camera.isInFrustum(mesh))return false;
        // The shop skips its main render, so Babylon's usual active-skeleton
        // list is not reset. Upload each visible pose once across all windows.
        if(mesh.skeleton&&!prepared.has(mesh.skeleton)){
          mesh.skeleton.prepare();
          prepared.add(mesh.skeleton);
        }
        return true;
      };
      mat.emissiveTexture=target;
    }else if(target.getRenderWidth()!==width||target.getRenderHeight()!==height){
      target.resize({width,height});
    }
    const p=worldPoint(to,at.x,at.z);
    eye.position.set(p.x,lens.position.y,p.z);
    // Off-axis projection. The four edges stay fixed in the world as the
    // eye moves sideways or looks down. No screen-space zoom on approach.
    Matrix.PerspectiveFovLHToRef(2*Math.atan2(h/2,d),w/h,d,180,proj,true,engine.isNDCHalfZRange);
    proj.setRowFromFloats(2,2*(at.x-x)/w,2*(eye.position.y-y)/h,proj.m[10],1);
    eye.freezeProjectionMatrix(proj);
    shop.incrementRenderId();
    eye.getViewMatrix(true);
    target.render(false);
  };
}
