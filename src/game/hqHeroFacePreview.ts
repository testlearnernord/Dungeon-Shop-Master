import {PBRMaterial} from "@babylonjs/core/Materials/PBR/pbrMaterial";
import {RawTexture} from "@babylonjs/core/Materials/Textures/rawTexture";
import {Texture} from "@babylonjs/core/Materials/Textures/texture";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import {bakeHqFacePixels,type HqFaceReference,type HqFaceFit,type HqFaceProjectionReport} from "./hqHeroFaceBake.ts";
import type {HqIdentityProfile,HqNeutralFaceMap,HqRgb} from "./hqHeroIdentityProfile.ts";
import {createHqIdentityPreview,type HqIdentityPreview} from "./hqHeroIdentityPreview.ts";

export interface HqFacePreview{
  readonly report:{readonly changedPixels:number;readonly candidatePixels:number;readonly protectedPixels:number;
    readonly skippedBorderPixels:number;readonly headTriangles:number;readonly width:number;readonly height:number;
    readonly projection:HqFaceProjectionReport;readonly featurePixels:readonly number[];
    readonly skinPixels:number;readonly skinBodyPixels:number;readonly sourceSkin:HqRgb|null;readonly neutralMapUsed:boolean;
    readonly identity:HqIdentityPreview["report"]|null};
  dispose():void;
}
/** Developer-only copy-on-write albedo. Original shared rig material,
 * geometry, skeleton, normal and metallic textures remain untouched.
 * The caller releases the patch before releasing/replacing its actor. */
export async function createHqFacePreview(actor:HqHeroActor,reference:HqFaceReference,fit:HqFaceFit,isCurrent:()=>boolean,
  options:{readonly harmonizeSkin?:boolean;readonly profile?:HqIdentityProfile;readonly neutralMap?:HqNeutralFaceMap}={}):Promise<HqFacePreview|null>{
  const mesh=actor.mesh,original=mesh.material;
  if(!(original instanceof PBRMaterial)||!original.albedoTexture)throw Error("Expected source PBR albedo");
  const source=original.albedoTexture,size=source.getSize(),matrix=source.getTextureMatrix().m;
  if(source.coordinatesIndex!==0||Math.abs(matrix[0]-1)>1e-6||Math.abs(matrix[5]-1)>1e-6||
    [1,4,8,9].some(i=>Math.abs(matrix[i])>1e-6))throw Error("Uncalibrated source albedo UV transform");
  if(size.width>4096||size.height>4096)throw Error("Source albedo exceeds preview budget");
  const pixels=await source.readPixels();
  if(!isCurrent())return null;
  if(!(pixels instanceof Uint8Array)||pixels.length!==size.width*size.height*4)throw Error("Unsupported source albedo readback");
  const get=(key:string)=>{const value=mesh.getVerticesData(key);if(!value)throw Error("Missing source buffer "+key);return value;};
  const indices=mesh.getIndices();if(!indices)throw Error("Missing source indices");
  const {pixels:baked,...report}=bakeHqFacePixels({body:actor.body,positions:get("position"),uv:get("uv"),indices,pixels,width:size.width,height:size.height,reference,fit,harmonizeSkin:options.harmonizeSkin,neutralMap:options.neutralMap});
  if(!isCurrent())return null;
  const originalTextures=new Set(original.getActiveTextures());
  const material=original.clone(actor.name+":face-preview");
  if(!material)throw Error("Could not clone source PBR material");
  const clonedTextures=material.getActiveTextures().filter(t=>!originalTextures.has(t));
  let raw:RawTexture|null=null,identity:HqIdentityPreview|null=null,disposed=false;
  const dispose=()=>{
    if(disposed)return;disposed=true;
    identity?.dispose();identity=null;
    if(mesh.material===material)mesh.material=original;
    material.dispose(false,false);
    raw?.dispose();for(const t of new Set(clonedTextures))t.dispose();
  };
  try{
    // GPU readback and raw upload use the same texel-row convention. No
    // image-space Y flip; the native UV and unchanged PBR slots do the work.
    raw=RawTexture.CreateRGBATexture(baked,size.width,size.height,mesh.getScene(),true,false,Texture.TRILINEAR_SAMPLINGMODE);
    raw.name=actor.name+":face-albedo";
    raw.gammaSpace=source.gammaSpace;raw.hasAlpha=source.hasAlpha;raw.level=source.level;
    raw.coordinatesIndex=source.coordinatesIndex;raw.wrapU=source.wrapU;raw.wrapV=source.wrapV;
    raw.anisotropicFilteringLevel=source.anisotropicFilteringLevel;
    material.albedoTexture=raw;
    mesh.material=material;
    if(options.profile){
      if(options.profile.portrait!==reference.portrait)throw Error("Mismatched identity profile");
      identity=createHqIdentityPreview(actor,options.profile);
    }
    return {report:{...report,width:size.width,height:size.height,identity:identity?.report??null},dispose};
  }catch(error){dispose();throw error;}
}
