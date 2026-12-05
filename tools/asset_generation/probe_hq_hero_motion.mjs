/** Full-library numerical triage. No automatic artistic verdicts or whitelist. */
import {readFileSync,writeFileSync,mkdtempSync} from "node:fs";
import {resolve,join} from "node:path";
import {tmpdir} from "node:os";
import {createHash} from "node:crypto";
import {parseGlb,makeCandidates} from "./build_hq_hero_candidates.mjs";
import {makeSkinProbe} from "./probe_hq_hero_skinning.mjs";

const root=resolve(import.meta.dirname,"../..");
const audit=JSON.parse(readFileSync(join(root,"assets/tripo/hq-heroes.audit.json"),"utf8"));
const semantics=JSON.parse(readFileSync(join(root,"assets/tripo/hq-heroes.semantics.json"),"utf8"));
const encode=s=>new TextEncoder().encode(s),decode=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
const glbs=Object.fromEntries(audit.bodies.map(b=>{
  const bytes=readFileSync(join(root,b.path));
  if(createHash("sha256").update(bytes).digest("hex")!==b.sha256)throw Error("Immutable source checksum mismatch: "+b.body);
  return [b.body,parseGlb(bytes,decode)];
}));
const bodies=Object.keys(glbs),clips=audit.bodies.flatMap(b=>b.clips);
const fractions=Array.from({length:13},(_,i)=>i/12);
const output=mkdtempSync(join(tmpdir(),"dsm-hq-motion-"));
const report={schema:1,sourceCommit:audit.sourceCommit,sourceHashes:Object.fromEntries(audit.bodies.map(b=>[b.body,b.sha256])),scope:"Sampled CPU deformation and landmark triage only; not visual curation",fractions,flags:{
  belowGround:"Mesh minimum below -0.02 in source units",
  deepBelowGround:"Mesh minimum below -0.08 in source units",
  largeSampledJointStep:"Local rotation difference above 75 degrees between adjacent normalized samples; may be intentional",
  loopSeam:"For tentative idle/walk/run/wait candidates only, endpoint joint difference above 25 degrees or landmark separation above 0.05; not a loop verdict",
  nearFloorToeTravel:"Toe landmark cumulative horizontal movement above 0.10 while consecutive samples are near rest toe height; not proof of foot sliding"
},bodies:[]};
const loops=new Set(semantics.actions.filter(a=>["hero.idle","hero.walk","hero.run","shop.wait","combat.idle"].includes(a.id)).flatMap(a=>a.candidates));
for(const body of bodies){
  const g=parseGlb(makeCandidates(body,bodies,glbs,audit,encode).bytes,decode),probe=makeSkinProbe(g);
  if(probe.rest.maxRestDisplacement>0.00005)throw Error("Rest mesh differs");
  const results=[];
  for(const [index,c] of clips.entries()){
    const m=probe.motion(c.id,fractions);
    const flags=[];
    if(m.minMeshY<-.02)flags.push("belowGround");
    if(m.minMeshY<-.08)flags.push("deepBelowGround");
    if(m.sampledJointStep.degrees>75)flags.push("largeSampledJointStep");
    if(loops.has(c.id)&&(m.endpointJointRotation.degrees>25||Math.max(...Object.values(m.endpointLandmarkDistance))>.05))flags.push("loopSeam");
    if(Math.max(...Object.values(m.nearFloorToeTravel))>.10)flags.push("nearFloorToeTravel");
    results.push({...m,flags});
    if((index+1)%15===0)console.log("HQ numerical review: "+body+" "+(index+1)+"/"+clips.length);
  }
  report.bodies.push({body,vertices:probe.vertices,rest:probe.rest,clips:results,
    poseCount:results.length*fractions.length,vertexPoseSamples:probe.vertices*results.length*fractions.length});
}
if(report.bodies.length!==2||report.bodies.some(b=>b.clips.length!==135))throw Error("Incomplete motion inventory");
const summary=clips.map(c=>{
  const evidence=report.bodies.map(b=>{
    const x=b.clips.find(x=>x.clip===c.id);
    return {body:b.body,mode:x.mode,minMeshY:x.minMeshY,flags:x.flags,sampledJointStep:x.sampledJointStep,endpointJointRotation:x.endpointJointRotation,nearFloorToeTravel:x.nearFloorToeTravel};
  });
  return {id:c.id,sourceName:c.name,actionCandidates:semantics.sourceDispositions.find(x=>x.id===c.id).actionCandidates,evidence,
    reviewPriority:evidence.some(x=>x.flags.includes("deepBelowGround"))?"HIGH":evidence.some(x=>x.flags.length)?"INSPECT":"NORMAL",status:"UNREVIEWED"};
});
writeFileSync(join(output,"motion-report.json"),JSON.stringify(report)+"\n");
writeFileSync(join(output,"motion-summary.json"),JSON.stringify({schema:1,sourceCommit:audit.sourceCommit,scope:report.scope,flags:report.flags,clips:summary},null,2)+"\n");
console.log("HQ motion review: "+report.bodies.reduce((n,b)=>n+b.poseCount,0)+" sampled poses; "+report.bodies.reduce((n,b)=>n+b.vertexPoseSamples,0)+" finite vertex/pose samples");
console.log("HQ motion review priorities: "+JSON.stringify(Object.fromEntries(["HIGH","INSPECT","NORMAL"].map(p=>[p,summary.filter(c=>c.reviewPriority===p).length]))));
console.log("HQ motion evidence: "+output);
