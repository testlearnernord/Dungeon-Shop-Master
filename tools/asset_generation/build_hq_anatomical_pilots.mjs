/** Reproduce the two vendored CC0 head and oral datasets from a local MakeHuman tree.
 * Usage: node tools/asset_generation/build_hq_anatomical_pilots.mjs /path/to/makehuman [--write]
 * Default verifies byte-for-byte; never downloads or changes the build. */
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {createHash} from "node:crypto";
const upstream=process.argv[2];
if(!upstream)throw Error("Supply a local MakeHuman checkout with the pinned blobs");
const root=resolve(import.meta.dirname,"../..");
const blob=buffer=>createHash("sha1").update("blob "+buffer.length+"\0").update(buffer).digest("hex");
function read(path,sha){
  const bytes=readFileSync(resolve(upstream,path));
  if(blob(bytes)!==sha)throw Error("Upstream blob mismatch: "+path);
  return bytes.toString("utf8");
}
const zero=[0,0,0],round=n=>Math.round(n*1e5)/1e5;
for(const portrait of [26,29]){
  const path=resolve(root,"public/assets/hq-head-pilot/portrait-"+portrait+".json");
  const original=readFileSync(path,"utf8"),asset=JSON.parse(original);
  const pts=[],groups={};let group="";
  for(const line of read("makehuman/data/3dobjs/base.obj",asset.source.meshBlob).split("\n")){
    const a=line.trim().split(/\s+/);
    if(a[0]==="v")pts.push(a.slice(1).map(Number));
    if(a[0]==="g")group=a[1];
    if(a[0]==="f")(groups[group]??=[]).push(a.slice(1).map(t=>Number(t.split("/")[0])-1));
  }
  const targets=asset.source.targets.map(t=>{
    const d=new Map();
    for(const line of read("makehuman/data/targets/"+t.path,t.sha).split("\n")){
      const a=line.trim().split(/\s+/);
      if(/^\d+$/.test(a[0])&&a.length>=4)d.set(+a[0],a.slice(1,4).map(Number));
    }
    return d;
  });
  const [macro,...rest]=targets,details=rest.slice(0,2),exp=rest.slice(2);
  const shape=pts.map((p,i)=>p.map((v,k)=>v+(macro.get(i)??zero)[k]*.85+
    details.reduce((s,t)=>s+(t.get(i)??zero)[k]*.35,0)));
  const cut=5.95,positions=[],blink=[],smile=[],open=[],indices=[],ids=new Map();
  const add=(a,b=a,t=0)=>{
    const key=a===b?"v"+a:"e"+Math.min(a,b)+":"+Math.max(a,b);
    if(ids.has(key))return ids.get(key);
    const id=positions.length/3;ids.set(key,id);
    for(let k=0;k<3;k++){
      const mix=(x,y)=>x*(1-t)+y*t,val=(tgt,i)=>(tgt.get(i)??zero)[k];
      positions.push(round(mix(shape[a][k],shape[b][k])));
      blink.push(round(mix(val(exp[0],a)+val(exp[1],a),val(exp[0],b)+val(exp[1],b))));
      smile.push(round(mix(val(exp[2],a),val(exp[2],b))));
      open.push(round(mix(val(exp[3],a),val(exp[3],b))));
    }
    return id;
  };
  for(const face of groups.body){
    const poly=[];
    for(let i=0;i<face.length;i++){
      const a=face[i],b=face[(i+1)%face.length],ya=pts[a][1],yb=pts[b][1];
      if(ya>=cut)poly.push(add(a));
      if((ya>=cut)!==(yb>=cut))poly.push(add(a,b,(cut-ya)/(yb-ya)));
    }
    for(let i=1;i+1<poly.length;i++)if(new Set([poly[0],poly[i],poly[i+1]]).size===3)indices.push(poly[0],poly[i],poly[i+1]);
  }
  const eyes=["helper-l-eye","helper-r-eye"].map(g=>{
    const vs=[...new Set(groups[g].flat())].map(i=>shape[i]);
    const min=[0,1,2].map(k=>Math.min(...vs.map(v=>v[k]))),max=[0,1,2].map(k=>Math.max(...vs.map(v=>v[k])));
    return {center:min.map((n,k)=>round((n+max[k])/2)),radius:round((max[0]-min[0]+max[1]-min[1]+max[2]-min[2])/6)};
  });
  const result=JSON.stringify({...asset,positions,indices,blink,smile,open,eyes});
  if(process.argv.includes("--write"))writeFileSync(path,result);
  else if(result!==original)throw Error("Derived head differs from vendored bytes: "+portrait);
  const parts={};
  for(const [part,g] of Object.entries({upper:"helper-upper-teeth",lower:"helper-lower-teeth",tongue:"helper-tongue"})){
    const ids=new Map(),positions=[],indices=[];
    const add=i=>{if(!ids.has(i)){ids.set(i,positions.length/3);positions.push(...shape[i].map(round));}return ids.get(i);};
    for(const f of groups[g]){
      const poly=f.map(add);
      for(let i=1;i+1<poly.length;i++)indices.push(poly[0],poly[i],poly[i+1]);
    }
    parts[part]={positions,indices};
  }
  const oralPath=resolve(root,"public/assets/hq-head-pilot/oral-"+portrait+".json");
  const oral=JSON.stringify({version:1,portrait,source:asset.source,parts});
  if(process.argv.includes("--write"))writeFileSync(oralPath,oral);
  else if(oral!==readFileSync(oralPath,"utf8"))throw Error("Derived oral anatomy differs from vendored bytes: "+portrait);
  console.log("Verified anatomical pilot "+portrait+": "+positions.length/3+" vertices, "+indices.length/3+" triangles and three oral meshes");
}
