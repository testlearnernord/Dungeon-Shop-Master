import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {Geometry} from "@babylonjs/core/Meshes/geometry";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Color3} from "@babylonjs/core/Maths/math.color";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import {buildHqIdentityHair,shapeHqIdentityHead,type HqIdentityProfile,type HqHairGeometry} from "./hqHeroIdentityProfile.ts";

export interface HqIdentityPreview{
  readonly report:{readonly hairStyle:string;readonly beardStyle:string;readonly hairVertices:number;readonly beardVertices:number;
    readonly shapeVertices:number;readonly shapeMaxDisplacement:number;readonly headJoint:number};
  dispose():void;
}
/** Lab-only private geometry and skinned appearance modules. The head
 * uses the original topology, UV, joint indices and weights. Hair and beard
 * use the same local source frame and rigid Head influences. Neither asset
 * container geometry nor canonical gameplay presentation is changed. */
export function createHqIdentityPreview(actor:HqHeroActor,profile:HqIdentityProfile):HqIdentityPreview{
  const source=actor.mesh;
  if(!(source instanceof Mesh)||!source.geometry)throw Error("Expected HQ source mesh geometry");
  const original=source.geometry,scene=source.getScene();
  const positions=source.getVerticesData(VertexBuffer.PositionKind),indices=source.getIndices();
  if(!positions||!indices)throw Error("Missing HQ identity source buffers");
  const joint=actor.skeleton.bones.find(b=>b.name==="mixamorig:Head");
  if(!joint||joint.getIndex()<0)throw Error("Missing HQ head skin influence");
  const shape=shapeHqIdentityHead(actor.body,positions,profile);
  const fitted=buildHqIdentityHair(actor.body,shape.positions,indices,profile);
  let privateGeometry:Geometry|null=null,closed=false;
  const modules:Mesh[]=[],materials:StandardMaterial[]=[];
  const dispose=()=>{
    if(closed)return;closed=true;
    for(const mesh of modules)mesh.dispose(false,false);
    for(const mat of materials)mat.dispose();
    if(privateGeometry){
      if(source.geometry===privateGeometry&&!source.isDisposed())original.applyToMesh(source);
      privateGeometry.dispose();privateGeometry=null;
    }
  };
  const make=(part:string,data:HqHairGeometry)=>{
    if(!data.indices.length)return;
    const mesh=source.clone(actor.name+":identity:"+part,source.parent,true);
    if(!mesh)throw Error("Could not instantiate identity module");
    modules.push(mesh);
    const count=data.positions.length/3,vertex=new VertexData(),normals:number[]=[];
    VertexData.ComputeNormals(data.positions,data.indices,normals);
    vertex.positions=data.positions;vertex.indices=data.indices;vertex.normals=normals;vertex.colors=data.colors;
    vertex.matricesIndices=new Array<number>(count*4).fill(0);
    vertex.matricesWeights=new Array<number>(count*4).fill(0);
    for(let i=0;i<count;i++){vertex.matricesIndices[i*4]=joint.getIndex();vertex.matricesWeights[i*4]=1;}
    // New geometry replaces the clone's shared source geometry; never apply
    // vertex data onto a geometry still shared with the actor/template.
    new Geometry(mesh.name+":geometry",scene,vertex,false,mesh);
    mesh.skeleton=actor.skeleton;mesh.numBoneInfluencers=4;mesh.isPickable=false;
    mesh.checkCollisions=false;mesh.alwaysSelectAsActiveMesh=true;mesh.useVertexColors=true;mesh.hasVertexAlpha=false;
    const mat=new StandardMaterial(mesh.name+":material",scene);materials.push(mat);
    mat.diffuseColor=Color3.White();mat.specularColor=new Color3(.07,.06,.05);
    mat.backFaceCulling=false;mat.twoSidedLighting=true;mesh.material=mat;mesh.setEnabled(true);
  };
  try{
    // Do not recalculate split-vertex normals: the small smooth shape offsets
    // preserve source authored normal continuity. Larger morphs require a
    // dedicated normal/tangent audit before production use.
    privateGeometry=original.copy(actor.name+":identity-shape");
    privateGeometry.applyToMesh(source);
    source.setVerticesData(VertexBuffer.PositionKind,shape.positions,false,3);
    make("hair",fitted.hair);make("beard",fitted.beard);
    return {report:{hairStyle:profile.hair,beardStyle:profile.beard,hairVertices:fitted.hair.positions.length/3,
      beardVertices:fitted.beard.positions.length/3,shapeVertices:shape.changedVertices,
      shapeMaxDisplacement:shape.maxDisplacement,headJoint:joint.getIndex()},dispose};
  }catch(error){dispose();throw error;}
}
