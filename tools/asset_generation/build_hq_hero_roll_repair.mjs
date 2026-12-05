/** Generate a single proposed review-only repair from actual candidate binaries. */
import {readFileSync,writeFileSync} from "node:fs";
import {resolve,join} from "node:path";
import {parseGlb} from "./build_hq_hero_candidates.mjs";
import {makeSkinProbe} from "./probe_hq_hero_skinning.mjs";
import {buildLiftProfile,liftAt} from "../../tests/fixtures/hqHeroRollRepair.mjs";
const root=resolve(import.meta.dirname,"../..");
const folder=resolve(process.argv[2]??"");
if(!process.argv[2])throw Error("Expected generated candidates directory");
const audit=JSON.parse(readFileSync(join(root,"assets/tripo/hq-heroes.audit.json"),"utf8"));
const clip="female-063",duration=audit.bodies.flatMap(b=>b.clips).find(c=>c.id===clip).duration;
const report={schema:1,sourceCommit:audit.sourceCommit,clip,duration,scope:"Review-only vertical correction; not an approved animation",bodies:{}};
const decode=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
for(const body of ["female","male"]){
  const g=parseGlb(readFileSync(join(folder,body+"-hq-candidates.glb")),decode);
  const probe=makeSkinProbe(g);
  const fractions=Array.from({length:121},(_,i)=>i/120);
  const sampled=probe.sample(clip,fractions).frames.map(f=>f.min[1]);
  // Derive only from even indices; odd indices independently check interpolation.
  const profile=buildLiftProfile(sampled.filter((_,i)=>i%2===0),duration);
  const corrected=sampled.map((y,i)=>y+liftAt(profile,fractions[i]));
  const interleavedMinimum=Math.min(...corrected.filter((_,i)=>i%2===1));
  const originalMinimum=Math.min(...sampled),correctedMinimum=Math.min(...corrected);
  if(!corrected.every(Number.isFinite)||correctedMinimum<=originalMinimum)throw Error("Repair does not improve "+body);
  report.bodies[body]={profile,originalMinimum,correctedMinimum,interleavedMinimum,maxLift:Math.max(...profile),endpointLift:[profile[0],profile.at(-1)],sampledMaxVerticalSpeed:Math.max(...profile.slice(1).map((v,i)=>Math.abs(v-profile[i])))*60/duration,meetsPreviewTolerance:correctedMinimum>=-.02,validatedSamples:121};
}
writeFileSync(join(folder,"roll-repair.json"),JSON.stringify(report,null,2)+"\n");
console.log("HQ proposed roll repair: "+JSON.stringify(Object.fromEntries(Object.entries(report.bodies).map(([body,{profile,...summary}])=>[body,summary]))));
