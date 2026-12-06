import {VertexBuffer} from "@babylonjs/core/Buffers/buffer";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {VertexData} from "@babylonjs/core/Meshes/mesh.vertexData";
import type {Scene} from "@babylonjs/core/scene";
import type {AdventurerRole} from "./adventurers.ts";
import {gearFromName} from "./gearCatalog.ts";
import {HQ_APPEARANCE_ACCENTS,type HqAccent} from "./hqHeroAppearance.ts";
import type {HqHeroActor,HqHeroBody} from "./hqHeroSceneAssets.ts";
import {buildHqGarment,HQ_GARMENT_REGIONS,type HqGarmentRegion} from "./hqHeroGarmentGeometry.ts";

type Templates=ReadonlyMap<HqGarmentRegion,Mesh>;
/** Cache geometry and materials for the scene, not for individual actors.
 * Each garment instance retains the actor's independent skeleton. */
export class HqHeroGarmentAssets{
  private readonly templates=new Map<HqHeroBody,Templates>();
  private readonly materials=new Map<string,StandardMaterial>();
  private readonly instances=new Set<HqHeroGarments>();
  private closed=false;
  constructor(private readonly scene:Scene){
    scene.onDisposeObservable.addOnce(()=>this.dispose());
  }
  private templateFor(actor:HqHeroActor):Templates{
    const cached=this.templates.get(actor.body);if(cached)return cached;
    const source=actor.mesh;
    const read=(kind:string)=>{
      const data=source.getVerticesData(kind);
      if(!data)throw Error("Missing HQ garment source "+kind);
      return data;
    };
    const pos=read(VertexBuffer.PositionKind),normals=read(VertexBuffer.NormalKind),
      joints=read(VertexBuffer.MatricesIndicesKind),weights=read(VertexBuffer.MatricesWeightsKind);
    const indices=source.getIndices();
    if(!indices||source.numBoneInfluencers!==4)throw Error("Unsupported HQ garment source skinning");
    const result=new Map<HqGarmentRegion,Mesh>();
    try{
      for(const region of HQ_GARMENT_REGIONS){
        const data=buildHqGarment(actor.body,region,pos,normals,indices,joints,weights);
        const mesh=new Mesh("hq-garment-template:"+actor.body+":"+region,this.scene);
        result.set(region,mesh);
        const vertex=new VertexData();
        vertex.positions=data.positions;vertex.normals=data.normals;vertex.indices=data.indices;
        vertex.matricesIndices=data.matricesIndices;vertex.matricesWeights=data.matricesWeights;
        vertex.applyToMesh(mesh);
        mesh.isPickable=false;mesh.checkCollisions=false;mesh.setEnabled(false);
      }
    }catch(error){for(const mesh of result.values())mesh.dispose();throw error;}
    this.templates.set(actor.body,result);return result;
  }
  private material(region:HqGarmentRegion,role:AdventurerRole,accent:HqAccent|null):StandardMaterial{
    const key=region==="tunic"?region+":"+role+":"+(accent??"base"):region;
    let material=this.materials.get(key);
    if(!material){
      const color=region==="boots"?"#35291f":region==="trousers"?"#39312a":region==="vest-t1"?"#705039":region==="vest-t2"?"#52685b":
        role==="tank"?"#526375":role==="DPS"?"#785043":"#536956";
      material=new StandardMaterial("hq-garment:"+key,this.scene);
      material.diffuseColor=region==="tunic"&&accent?Color3.Lerp(Color3.FromHexString(color),Color3.FromHexString(HQ_APPEARANCE_ACCENTS[accent]),.38):Color3.FromHexString(color);material.specularColor=new Color3(.08,.07,.06);
      this.materials.set(key,material);
    }
    return material;
  }
  create(actor:HqHeroActor,accent:HqAccent|null=null):HqHeroGarments{
    if(this.closed)throw Error("HQ garments closed");
    const source=actor.mesh;
    if(!(source instanceof Mesh))throw Error("Unsupported HQ garment source mesh");
    const templates=this.templateFor(actor),meshes=new Map<HqGarmentRegion,Mesh>();
    try{
      for(const [region,template] of templates){
        // Clone the body transform, then share the separate compact surface.
        // Never dispose its source material or modify its vertex buffers.
        const mesh=source.clone(actor.name+":garment:"+region,source.parent,true);
        if(!mesh||!template.geometry)throw Error("Missing HQ garment geometry");
        meshes.set(region,mesh);template.geometry.applyToMesh(mesh);
        mesh.skeleton=actor.skeleton;mesh.numBoneInfluencers=source.numBoneInfluencers;
        mesh.material=this.material(region,"tank",accent);
        mesh.isPickable=false;mesh.checkCollisions=false;mesh.setEnabled(false);
      }
      const instance=new HqHeroGarments(meshes,(r,role)=>this.material(r,role,accent),()=>this.instances.delete(instance));
      this.instances.add(instance);
      actor.anchor.onDisposeObservable.addOnce(()=>instance.dispose());
      return instance;
    }catch(error){for(const mesh of meshes.values())mesh.dispose(false,false);throw error;}
  }
  dispose():void{
    if(this.closed)return;this.closed=true;
    for(const instance of this.instances)instance.dispose();
    for(const templates of this.templates.values())for(const mesh of templates.values())mesh.dispose();
    for(const material of this.materials.values())material.dispose();
    this.instances.clear();this.templates.clear();this.materials.clear();
  }
}

export class HqHeroGarments{
  private closed=false;
  constructor(private readonly meshes:ReadonlyMap<HqGarmentRegion,Mesh>,
    private readonly material:(region:HqGarmentRegion,role:AdventurerRole)=>StandardMaterial,
    private readonly release:()=>void){}
  setEquipment(role:AdventurerRole,armor:string|null):void{
    if(this.closed)throw Error("HQ garment instance closed");
    const gear=gearFromName(armor);
    const tier=gear?.slot==="armor"?gear.tier:null;
    for(const [region,mesh] of this.meshes){
      mesh.material=this.material(region,role);
      mesh.setEnabled(region==="tunic"||region==="trousers"||region==="boots"||(tier!==null&&region==="vest-t"+tier));
    }
  }
  snapshot(){
    return [...this.meshes].map(([region,mesh])=>({region,enabled:mesh.isEnabled(false),
      vertices:mesh.getTotalVertices(),indices:mesh.getTotalIndices(),geometry:mesh.geometry?.uniqueId,
      skeleton:mesh.skeleton?.uniqueId,material:mesh.material?.name}));
  }
  dispose():void{
    if(this.closed)return;this.closed=true;
    for(const mesh of this.meshes.values())mesh.dispose(false,false);
    this.release();
  }
}
