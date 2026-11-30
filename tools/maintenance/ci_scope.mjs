// Explicit, conservative impact policy. Unknown or shared inputs use the
// complete curated gate. This is not a proof of transitive import reachability.
import {execFileSync,spawnSync} from "node:child_process";
import {appendFileSync,existsSync,readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

const unit=name=>"tests/unit/"+name+".test.ts";
const browser=name=>"tests/"+name+".spec.ts";
const baseline=["worldClock","combatEncounter","shopCarts","campaignSaveCadence",
  "pagesDistGuard","runtimeMusicAssets","soundtrackPolicy"].map(unit);
const auditTests=["campaign-combat-exposure","dungeon-geometry-telemetry",
  "campaign-economy-telemetry"].map(name=>"tools/analysis/"+name+".test.mjs");
const groups=[
  {name:"audio",paths:["src/soundtrack.ts","src/soundtrackPolicy.ts","src/gameSfx.ts",
    "src/gameSfxSamples.ts","src/sfxCatalog.ts","src/gameSfxDebug.ts","src/cashierSfx.ts","src/game/groupCombatSfx.ts"],
    unit:["soundtrackPolicy","runtimeMusicAssets","gameSfx","gameSfxSamples","groupCombatSfx"],
    browser:["soundtrack","mainMenu","liveCombatArena","developerCombatLab","cashierReceipt"]},
  {name:"title",paths:["src/mainMenu.ts","src/mainMenu.css"],
    core:true, browser:["mainMenu","soundtrack","liveDungeonClock","shopTrafficReload"]},
  {name:"commerce",paths:["src/cashierHud.ts","src/cashierLive.css","src/beggarHud.ts","src/beggarHud.css",
    "src/debtBookHud.ts","src/debtBookHud.css","src/employeeHud.ts","src/employeeHud.css",
    "src/forgeHud.ts","src/forgeHud.css","src/heroBuybackHud.ts","src/heroBuybackHud.css",
    "src/game/shopCredit.ts","src/game/cashierChallenge.ts","src/game/cellarForge.ts","src/game/dungeonBuyback.ts"],
    core:true,unit:["cashierChallenge","creditLedgerClosing","roleAwareShopping","shopperIntents"],
    browser:["cashierReceipt","cellarForge","employees","heroBuyback","shopTrafficReload","liveDungeonClock","mainMenu"]},
  {name:"combat",paths:["src/game/combatProgress.ts","src/game/combatRetreat.ts","src/game/combatRecording.ts"],
    core:true,browser:["developerCombatLab","liveCombatArena","liveDungeonClock","monsterObservation","mainMenu"]},
  {name:"cashier-test-helper",paths:["tests/stampAtMarker.ts"],
    browser:["cashierReceipt","cellarForge"]},
];
const sorted=values=>[...new Set(values)].sort();
const safePath=p=>typeof p==="string"&&/^[A-Za-z0-9_./-]+$/.test(p)&&!p.split("/").includes("..");
const isDoc=p=>["README.md","AGENTS.md","CONTRIBUTING.md","LICENSE"].includes(p)||
  /^docs\/(?:[^/]+\/)*[^/]+\.md$/.test(p)||p.startsWith("docs/assets/");
const unitTest=p=>/^tests\/unit\/[\w.-]+\.test\.ts$/.test(p);
const browserTest=p=>/^tests\/[\w.-]+\.spec\.ts$/.test(p);
const analysisTest=p=>/^tools\/analysis\/[\w.-]+\.test\.mjs$/.test(p);

export function readInventory(pkg){
  const script=pkg.scripts?.["test:smoke"]??"";
  const coreScript=pkg.scripts?.["test:unit:core"]??"";
  if(!script.startsWith("playwright test ")||!script.endsWith(" --grep @ci-smoke")||
    !coreScript.startsWith("node --experimental-strip-types --test "))
    throw Error("CI script contract changed; update the scope policy");
  const smoke=script.slice("playwright test ".length,-" --grep @ci-smoke".length).split(" ");
  const core=coreScript.slice("node --experimental-strip-types --test ".length).split(" ");
  if(!smoke.length||!smoke.every(browserTest)||!core.length||!core.every(unitTest))
    throw Error("Invalid canonical CI test inventory");
  if(baseline.some(p=>!core.includes(p))||groups.some(g=>
    g.browser.some(n=>!smoke.includes(browser(n)))))
    throw Error("Impact policy references a noncanonical required test");
  return {smoke,core};
}

export function selectScope(paths,inventory,{forceFull=false,fileExists=()=>true}={}){
  const reasons=new Set(),smoke=new Set(),extraBrowser=new Set(),extraUnit=new Set(baseline);
  let full=forceFull,core=forceFull;
  if(forceFull)reasons.add("explicit full gate or unavailable diff");
  for(const p of paths){
    if(!safePath(p)){full=true;reasons.add("unrecognized path");continue;}
    if(isDoc(p)){reasons.add("documentation");continue;}
    if(p.startsWith("tools/analysis/")){
      reasons.add("offline analysis");
      for(const test of auditTests)if(fileExists(test))extraUnit.add(test);
      if(analysisTest(p)&&fileExists(p))extraUnit.add(p);
      continue;
    }
    if(unitTest(p)&&fileExists(p)){extraUnit.add(p);reasons.add("changed unit test");continue;}
    if(browserTest(p)&&fileExists(p)){
      // Run the changed file in full, including its non-smoke cases.
      extraBrowser.add(p);reasons.add("changed browser spec");continue;
    }
    const group=groups.find(g=>g.paths.includes(p));
    if(group&&fileExists(p)){
      reasons.add(group.name);
      core ||= !!group.core;
      for(const n of group.unit??[])extraUnit.add(unit(n));
      for(const n of group.browser)smoke.add(browser(n));
      continue;
    }
    // Shared GameState, simulation, main.ts, CSS, assets, dependencies,
    // workflows, test fixtures, deletions and unfamiliar modules: fail broad.
    full=true;reasons.add("shared or unclassified: "+p);
  }
  if(full){core=true;for(const p of inventory.smoke)smoke.add(p);}
  // Full changed specs already include their smoke cases; avoid a second run.
  for(const p of extraBrowser)smoke.delete(p);
  const unitFiles=sorted([...extraUnit].filter(p=>!core||!inventory.core.includes(p)));
  return {core,full,unitFiles,smokeFiles:sorted(smoke),extraBrowser:sorted(extraBrowser),
    reasons:sorted(reasons),browser:smoke.size+extraBrowser.size>0};
}

export function changedPaths(run=execFileSync){
  // pull_request checkout is the synthetic merge commit. Its first parent
  // is the exact base of the tested tree, including updates from main.
  // Never use a two-dot branch diff that loses merge-base changes.
  try{
    const parents=run("git",["rev-list","--parents","-n","1","HEAD"],{encoding:"utf8"}).trim().split(/\s+/);
    if(parents.length!==3)throw Error("Not a two-parent PR merge checkout");
    const result=run("git",["diff","--name-only","--no-renames","-z",parents[1],parents[0],"--"],{encoding:"utf8",maxBuffer:16*1024*1024});
    return {paths:result.split("\0").filter(Boolean),forceFull:false};
  }catch(error){console.warn("Cannot establish exact PR diff; running full gate:",String(error));return {paths:[],forceFull:true};}
}
const execute=(command,args)=>{
  const result=spawnSync(command,args,{stdio:"inherit"});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status??1);
};
function main(){
  const [action,raw]=process.argv.slice(2);
  if(action==="plan"){
    const inventory=readInventory(JSON.parse(readFileSync("package.json","utf8")));
    const diff=changedPaths();
    const plan=selectScope(diff.paths,inventory,{forceFull:diff.forceFull||process.env.CI_FORCE_FULL==="true",fileExists:existsSync});
    console.log("CI_SCOPE "+JSON.stringify(plan));
    if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,
      "plan="+JSON.stringify(plan)+"\nbrowser="+String(plan.browser)+"\n");
    return;
  }
  if(action!=="unit"&&action!=="browser")throw Error("Expected plan, unit or browser");
  const plan=JSON.parse(raw);
  if(action==="unit"){
    if(plan.core)execute("npm",["run","test:unit:core"]);
    if(plan.unitFiles.length)execute(process.execPath,["--experimental-strip-types","--test",...plan.unitFiles]);
    return;
  }
  if(plan.smokeFiles.length)execute("xvfb-run",["-a","npx","--no-install","playwright","test",...plan.smokeFiles,"--grep","@ci-smoke"]);
  if(plan.extraBrowser.length)execute("xvfb-run",["-a","npx","--no-install","playwright","test",...plan.extraBrowser]);
  if(!plan.browser)console.log("No browser-impacting paths; required check satisfied by scope policy.");
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main();
