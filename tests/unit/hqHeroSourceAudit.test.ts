import test from "node:test";
import {execFileSync} from "node:child_process";
import {resolve} from "node:path";

// Explicit targeted contract; not added to the fixed PR core gate.
const root=resolve(import.meta.dirname,"../..");
for(const [script,args] of [
  ["audit_hq_heroes.mjs",[]],
  ["build_hq_hero_candidates.mjs",["--verify"]],
  ["probe_hq_hero_skinning.mjs",[]],
] as const){
  test("HQ hero offline contract: "+script,()=>{
    execFileSync(process.execPath,[resolve(root,"tools/asset_generation",script),...args],{cwd:root,stdio:"pipe",timeout:120_000});
  });
}
