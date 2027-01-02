import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import type {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {PBRMaterial} from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type {Scene} from "@babylonjs/core/scene";
import {HqRuntimeHeadAssets} from "./hqHeroRuntimeFace.ts";
import {createTettelVisual} from "./tettelVisual.ts";
import {seatedFigure} from "./escapePassenger.ts";
import {metal} from "./arenaDressing.ts";
import {ease} from "./escapeJourney.ts";

import {visionHead,morph,Ash} from "./visionHead.ts";

/** A local rest-pose crop of the employee GLB, using the original UVs.
 * Its grin deforms only this copy. The actual employee keeps working. */
function grinningHead(parent:TransformNode,change:()=>number){
  const scene=parent.getScene(),actor=createTettelVisual(scene,"road");
  const ready=actor.ready.then(ok=>{
    if(!ok||scene.isDisposed||actor.root.isDisposed()||actor.root.metadata.tripoStatus!=="ready")return;
    const source=actor.root.getChildMeshes().find(m=>m.getTotalVertices()>0);
    if(!(source instanceof Mesh))return;
    const data=VertexData.ExtractFromMesh(source,true,true);
    const points=data.positions!,indices=data.indices!,kept:number[]=[];
    // The Tripo rest pose faces +Z. Clip behind the ears and below the
    // neck, avoiding the hood and pauldrons of the standing figure.
    const aboveCollar=(i:number)=>{
      const x=points[i*3],y=points[i*3+1],z=points[i*3+2];
      return y>.763&&z>.058+Math.max(0,.902-y)*.51&&Math.abs(x-.036)<.131
        &&(y>.857||z>.113||x>-.042);
    };
    for(let i=0;i<indices.length;i+=3){
      if(aboveCollar(indices[i])&&aboveCollar(indices[i+1])&&aboveCollar(indices[i+2]))
        kept.push(indices[i],indices[i+1],indices[i+2]);
    }
    if(!kept.length)return;
    const head=new Mesh("tettel-grin",scene);
    const v=new VertexData();
    for(let i=0;i<points.length;i+=3){
      points[i]-=.038;points[i+1]-=.884;points[i+2]-=.113;
    }
    v.positions=points;v.indices=kept;v.normals=data.normals;v.uvs=data.uvs;
    v.applyToMesh(head);
    head.parent=parent;head.rotation.y=Math.PI-.239;
    head.scaling.setAll(1.19);
    head.isPickable=false;
    const mat=metal(scene,"apprentice","#fff2df",.075);
    mat.diffuseTexture=(source.material as PBRMaterial).albedoTexture;
    mat.diffuseColor.set(1.66,1.77,1.86);
    mat.backFaceCulling=false;
    new Ash(mat,change,true);head.material=mat;
    const smile=Float32Array.from(points);
    for(let i=0;i<points.length;i+=3){
      const x=points[i]-.014,y=points[i+1]+.884,z=points[i+2]+.113;
      const corner=Math.exp(-(((Math.abs(x)-.049)/.026)**2+((y-.821)/.026)**2))*ease(z,.135,.18);
      smile[i]+=Math.sign(x)*.006*corner;smile[i+1]+=.011*corner;
    }
    const grin=morph(head,"grin",smile);
    head.setEnabled(false);
    return (amount:number,lean:number)=>{
      head.setEnabled(amount>0);grin.influence=ease(lean,.72,1);
    };
  });
  return {ready,dispose:()=>actor.dispose()};
}

export function roadFaces(lead:TransformNode,other:TransformNode){
  const assets=new HqRuntimeHeadAssets(import.meta.env.BASE_URL);
  let progress=0;
  const change=()=>progress;
  // Only used on an interrupted asset request. Never show a headless cast.
  const standIn=(pivot:TransformNode,leadRole:boolean)=>{
    if(pivot.getScene().isDisposed)return;
    const figure=seatedFigure(pivot.getScene(),!leadRole);
    figure.head.parent=pivot;figure.head.position.set(0,-.022,0);
    figure.head.scaling.setAll(.49);figure.root.dispose();
    return (t:number,jaw:number,q:number)=>{
      figure.head.setEnabled(q<.5);
      figure.pose(t,jaw>.1);
    };
  };
  const employee=grinningHead(lead,change);
  const main=visionHead(assets,lead,"lead",change),second=visionHead(assets,other,"other",change);
  let pose:((t:number,jaw:number,q:number,lean:number)=>void)|undefined;
  const ready=Promise.all([main.catch(()=>standIn(lead,true)),second.catch(()=>standIn(other,false)),
    employee.ready.catch(()=>undefined)]).then(([a,b,grin])=>{
    pose=(t,jaw,q,lean)=>{
      progress=grin?q:0;
      a?.(t,jaw,progress);b?.(t,0,0);grin?.(progress,lean);
    };
  });
  return {ready,draw:(t:number,jaw:number,q:number,lean:number)=>pose?.(t,jaw,q,lean),
    dispose(){assets.dispose();employee.dispose();}};
}
