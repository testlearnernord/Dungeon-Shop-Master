/** Local-only animation curation server. Generated candidates never enter public/ or git. */
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,createReadStream,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve,join} from "node:path";
import {createServer} from "vite";

const root=resolve(import.meta.dirname,"../..");
const temp=mkdtempSync(join(tmpdir(),"dsm-hq-review-"));
const candidates=join(temp,"candidates");
let server,closing=false;
async function close(){
  if(closing)return;
  closing=true;
  try{await server?.close();}finally{rmSync(temp,{recursive:true,force:true});}
}
try{
  execFileSync(process.execPath,[join(root,"tools/asset_generation/build_hq_hero_candidates.mjs"),candidates],{cwd:root,stdio:"inherit",timeout:120_000});
  execFileSync(process.execPath,[join(root,"tools/asset_generation/build_hq_hero_roll_repair.mjs"),candidates],{cwd:root,stdio:"inherit",timeout:120_000});
  server=await createServer({
    root,configFile:false,base:"/",cacheDir:join(temp,"vite-cache"),
    server:{host:"127.0.0.1",port:5178,strictPort:true},
    optimizeDeps:{entries:["tests/fixtures/hqHeroCuration.html"]},
    plugins:[{name:"hq-review-local-assets",configureServer(s){
      s.middlewares.use((req,res,next)=>{
        const url=req.url?.split("?")[0];
        const names={"/__hq_candidates__/female-hq-candidates.glb":"female-hq-candidates.glb","/__hq_candidates__/male-hq-candidates.glb":"male-hq-candidates.glb","/__hq_candidates__/roll-repair.json":"roll-repair.json"};
        if(!Object.hasOwn(names,url))return next();
        const path=join(candidates,names[url]);
        res.setHeader("Content-Type",path.endsWith(".json")?"application/json":"model/gltf-binary");
        res.setHeader("Content-Length",statSync(path).size);
        res.setHeader("Cache-Control","no-store");
        if(req.method==="HEAD")return res.end();
        if(req.method!=="GET"){res.statusCode=405;return res.end();}
        const stream=createReadStream(path);
        stream.on("error",error=>res.destroy(error));res.on("close",()=>stream.destroy());stream.pipe(res);
      });
    }}],
  });
  await server.listen();
  console.log("HQ Hero Curation: http://127.0.0.1:5178/tests/fixtures/hqHeroCuration.html");
  for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>{close().catch(error=>{console.error(error);process.exitCode=1;});});
}catch(error){await close();throw error;}
