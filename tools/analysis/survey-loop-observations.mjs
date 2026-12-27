// Daily positions can identify candidates, never the intervening movement.
// The separate scheduler probe checks the actual mechanism.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {generateExpeditionLayout} from "../../src/game/dungeonLayout.ts";

export function summarizeSurveySites(report){
  const {seed,mode,progression,galleryIntervention}=report;
  const last=progression.daily.at(-1);
  const groups=new Map(),layouts=new Map();
  for(const {last:h} of last.heroes){
    const t=h?.plan?.surveyTarget,p=h?.position;
    if(!t||!p||h.status!=="exploring"||h.plan.floor!==h.floor)continue;
    if(!layouts.has(h.floor))layouts.set(h.floor,generateExpeditionLayout(seed,h.floor));
    const site=layouts.get(h.floor).features.find(f=>f.x===t.x&&f.z===t.z);
    const distance=Math.abs(p.x-t.x)+Math.abs(p.z-t.z);
    if(!site||distance>1)continue;
    const key=[h.floor,site.id,h.plan.goal].join("/");
    const group=groups.get(key)??{floor:h.floor,site:site.id,target:t,goal:h.plan.goal,on:0,adjacent:0};
    group[distance?"adjacent":"on"]++;
    groups.set(key,group);
  }
  return {seed,mode,treatment:galleryIntervention?.treatment??"unspecified",day:last.day,
    sites:[...groups.values()].sort((a,b)=>a.floor-b.floor||a.site.localeCompare(b.site))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const file of process.argv.slice(2)){
    const {reports,failures}=JSON.parse(readFileSync(file,"utf8"));
    if(failures?.length||!reports.length)throw Error("Incomplete audit: "+file);
    for(const report of reports)console.log(JSON.stringify(summarizeSurveySites(report)));
  }
}
