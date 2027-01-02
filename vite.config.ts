import { defineConfig } from "vite";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {hqPreviewAssetsPlugin,merchantAssetPlugin,readHqPreviewAssets,lazyHqPreviewAssetsPlugin} from "./tools/asset_generation/hq_hero_preview_assets.mjs";
import {hqBakedAssetsPlugin} from "./tools/asset_generation/hq_anatomical_release_assets.mjs";

// Keep generated model bytes external; the plugin captures the exact audited
// compact library before staging is removed. No generated HQ files in public/.
function withHqLibrary<T>(read:(stage:string)=>T){
  const stage=mkdtempSync(join(tmpdir(),"dsm-hq-release-"));
  try{
    execFileSync(process.execPath,[resolve("tools/asset_generation/build_hq_hero_library.mjs"),stage],{stdio:"pipe",timeout:120_000});
    return read(stage);
  }finally{rmSync(stage,{recursive:true,force:true});}
}

function releaseHqAssets(bake:boolean){
  return withHqLibrary(stage=>{
    const plugins=[hqPreviewAssetsPlugin(stage)];
    if(bake){
      const out=stage+"-anatomy";
      try{
        execFileSync(process.execPath,["--experimental-strip-types",resolve("tools/asset_generation/build_hq_anatomical_release.mjs"),stage,out],{stdio:"inherit",timeout:480_000});
        const bodyManifest=JSON.parse(readFileSync(join(stage,"hq-heroes.draft-manifest.json"),"utf8"));
        plugins.push(hqBakedAssetsPlugin(out,bodyManifest) as typeof plugins[number]);
      }finally{rmSync(out,{recursive:true,force:true});}
    }
    return plugins;
  });
}

export default defineConfig(({command})=>{
  // Ordinary game and Pages use HQ. Existing E2E-only legacy fixtures stay
  // deterministic; the dedicated HQ browser gate covers the new renderer.
  const hq=process.env.VITE_E2E!=="1"||(command==="serve"&&process.env.VITE_E2E_HQ==="1");
  return {
  base: "/Dungeon-Shop-Master/",
  define: {"import.meta.env.VITE_HQ_SHOP_PREVIEW": JSON.stringify(hq?"1":"0")},
  // Story actors such as Galvik’s companion need the HQ library even
  // when the dev server is testing the legacy campaign roster.
  plugins:[merchantAssetPlugin(),...(hq?releaseHqAssets(command==="build"&&process.env.HQ_ANATOMY_BAKE!=="off"):
    command==="serve"?[lazyHqPreviewAssetsPlugin(()=>withHqLibrary(readHqPreviewAssets))]:[])],
  // Playwright imports browser-side probes on demand. Scan their dependency
  // graph before the first page loads, rather than discovering Babylon
  // modules halfway through a forge transaction or combat presentation.
  // Normal development and the Pages build retain the default optimizer.
  ...(process.env.VITE_E2E === "1" ? {
    optimizeDeps: {
      entries: ["index.html", "tests/scene.ts", "tests/browserShelfFixture.ts"],
      include: [
        "@babylonjs/core/Engines/engine",
        "@babylonjs/core/Engines/engineStore",
        "@babylonjs/core/Maths/math.vector",
        "@babylonjs/core/Culling/ray",
        "@babylonjs/core/Materials/standardMaterial",
      ],
    },
  } : {}),
  };
});
