/** Independent sampled ground envelope for the selected compact library.
 * No per-frame CPU skinning or blanket floor snap in the game. */
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {parseGlb} from "./build_hq_hero_candidates.mjs";
import {makeSkinProbe} from "./probe_hq_hero_skinning.mjs";

export function measureHqPreviewGround(directory){
  const manifest=JSON.parse(readFileSync(join(directory,"hq-heroes.draft-manifest.json"),"utf8"));
  if(manifest.status!=="DRAFT_NOT_FOR_RUNTIME")throw Error("Expected draft ground evidence");
  const decode=bytes=>new TextDecoder("utf-8",{fatal:true}).decode(bytes);
  const fractions=Array.from({length:13},(_,i)=>i/12);
  const scale=1.80/(.9790716171264648-5.960464477539063e-8);
  const nominalGroundActions=new Set(["hero.idle","hero.walk","hero.run","shop.wait","shop.inspect","shop.checkout.wait","combat.idle"]);
  const bodies=[];
  for(const body of manifest.bodies){
    const bytes=readFileSync(join(directory,body.file));
    if(createHash("sha256").update(bytes).digest("hex")!==body.sha256)throw Error("Ground sample source mismatch");
    const probe=makeSkinProbe(parseGlb(bytes,decode));
    const clips=manifest.selected.map(({id,action})=>{
      const sample=probe.sample(id,fractions);
      const frames=sample.frames.map(f=>({fraction:f.fraction,minY:(f.min[1]-probe.rest.min[1])*scale,maxY:(f.max[1]-probe.rest.min[1])*scale}));
      const minY=Math.min(...frames.map(f=>f.minY)),maxFloorY=Math.max(...frames.map(f=>f.minY));
      return {id,action,nominalGroundContact:nominalGroundActions.has(action),minY,maxFloorY,
        deepPenetration:minY<-.04,frames};
    });
    bodies.push({body:body.body,sha256:body.sha256,vertices:probe.vertices,clips});
  }
  if(bodies.length!==2||bodies.some(b=>b.clips.length!==manifest.selected.length))throw Error("Incomplete HQ ground evidence");
  return {scope:"Sampled full skinned vertex envelope in nominal world units; not foot contact or correction approval",scale,fractions,bodies,
    totalPoses:bodies.reduce((sum,b)=>sum+b.clips.length*fractions.length,0)};
}
