import type {HqHeroBody} from "./hqHeroSceneAssets.ts";
type V3=readonly [number,number,number];
export type HqBatchStyle="warrior-braids"|"short-swept"|"youthful-dark-curls"|"tied-dark-tendrils"|"bald-full-beard"|"rugged-tied-back"|"silver-veteran"|"copper-crown-braids"|"gray-coil-updo"|"ivory-hood-veteran"|"copper-side-braid"|"gray-curtain"|"golden-flow"|"brown-hood-elder"|"long-gold-banded-locks"|"rough-dark-wisps"|"golden-youth-curls"|"brown-scarf-braids"|"patterned-dark-side-locks"|"green-hood-veteran"|"dark-moustache-sweep"|"spring-copper-curls"|"purple-gold-wrap"|"blue-hood-white-beard"|"weathered-wide-hat"|"rugged-heavy-beard"|"red-scarf-curls"|"young-fringe-hood"|"swept-dark-marked-locks"|"green-hood-white-waves";
export type HqPortraitCover="hood"|"wrap"|"hat";
type Profile=Readonly<{family?:"wave"|"braid"|"updo"|"sweep"|"curl"|"sidecut";length?:number;side?:-1|1;age?:number;mouth?:number;cover?:HqPortraitCover;cloth?:V3;trim?:boolean;mark?:"light"|"dark"|"freckles";beardLength?:number;mustache?:number;body:HqHeroBody;skin:V3;iris:V3;hair:V3;brow:V3;style:HqBatchStyle;
  shape:readonly [number,number,number,number,number,number];browHeight:number;browArc:number;beard:"none"|"full"|"short";hoops:boolean;rest:readonly [number,number]}>;
/** Individual art direction from atlas cb6c851f. Shape coefficients are
 * cheek width, cheek projection, jaw width, chin projection, nose bridge
 * projection and nose width; not inferred from complexion or age. */
export const HQ_BATCH_ONE={
  27:{body:"female",skin:[181,119,83],iris:[100,72,48],hair:[65,37,26],brow:[49,29,23],style:"warrior-braids",shape:[.16,.045,.12,.038,.015,.06],browHeight:.19,browArc:.035,beard:"none",hoops:true,rest:[.12,.025]},
  33:{body:"female",skin:[222,170,135],iris:[99,91,67],hair:[100,64,43],brow:[67,43,30],style:"short-swept",shape:[.09,-.014,.21,.065,.028,-.05],browHeight:.17,browArc:.023,beard:"none",hoops:true,rest:[.18,.018]},
  43:{body:"male",skin:[193,139,99],iris:[89,61,39],hair:[35,24,21],brow:[31,23,20],style:"youthful-dark-curls",shape:[-.12,-.032,-.18,.016,.075,-.12],browHeight:.205,browArc:.072,beard:"none",hoops:false,rest:[.04,.032]},
  49:{body:"female",skin:[213,162,130],iris:[87,68,54],hair:[43,28,25],brow:[37,25,23],style:"tied-dark-tendrils",shape:[-.16,-.042,-.18,.054,.04,-.10],browHeight:.165,browArc:.042,beard:"none",hoops:false,rest:[.17,-.008]},
  52:{body:"male",skin:[112,74,54],iris:[74,45,33],hair:[31,21,19],brow:[30,20,18],style:"bald-full-beard",shape:[.18,.058,.24,.065,-.015,.15],browHeight:.155,browArc:.018,beard:"full",hoops:false,rest:[.22,.006]},
  57:{body:"male",skin:[180,122,89],iris:[89,65,41],hair:[68,40,28],brow:[52,32,24],style:"rugged-tied-back",shape:[-.075,.026,.13,.06,.045,-.06],browHeight:.17,browArc:.025,beard:"short",hoops:false,rest:[.17,-.012]},
} as const satisfies Readonly<Record<number,Profile>>;
/** Remaining 24 individually authored candidates. Each row is an art brief, not an accepted model. */
export const HQ_REMAINING_HUMANS={
  31:{"body":"female","skin":[222,178,151],"iris":[110,119,124],"hair":[193,191,185],"brow":[115,111,105],"style":"silver-veteran","shape":[-0.13,-0.028,-0.11,0.043,0.07,-0.09],"browHeight":0.183,"browArc":0.029,"beard":"none","hoops":false,"rest":[0.19,0.035],"family":"wave","length":1.04,"age":0.67,"mouth":-0.1},
  42:{"body":"female","skin":[224,163,125],"iris":[109,87,56],"hair":[164,64,28],"brow":[113,48,25],"style":"copper-crown-braids","shape":[0.19,0.046,0.09,0.056,0.025,0.02],"browHeight":0.21,"browArc":0.06,"beard":"none","hoops":true,"rest":[0.09,0.043],"family":"braid","length":1.25},
  45:{"body":"female","skin":[214,169,143],"iris":[99,96,81],"hair":[136,132,126],"brow":[99,90,82],"style":"gray-coil-updo","shape":[-0.07,0.052,0.065,0.028,0.045,-0.06],"browHeight":0.158,"browArc":0.02,"beard":"none","hoops":true,"rest":[0.22,0],"family":"updo","age":0.9,"mouth":-0.16},
  50:{"body":"male","skin":[186,126,87],"iris":[91,69,46],"hair":[67,48,35],"brow":[52,37,29],"style":"ivory-hood-veteran","shape":[0.045,0.012,0.105,0.061,0.084,0.015],"browHeight":0.18,"browArc":0.025,"beard":"short","hoops":false,"rest":[0.18,0.04],"family":"sweep","age":0.5,"cover":"hood","cloth":[179,160,119]},
  54:{"body":"female","skin":[224,162,128],"iris":[110,85,58],"hair":[164,59,25],"brow":[102,42,26],"style":"copper-side-braid","shape":[0.085,0.025,0.095,0.07,0.038,-0.045],"browHeight":0.18,"browArc":0.042,"beard":"none","hoops":true,"rest":[0.12,0.038],"family":"braid","length":1.05,"side":-1},
  55:{"body":"male","skin":[209,164,136],"iris":[100,99,93],"hair":[143,140,132],"brow":[112,105,95],"style":"gray-curtain","shape":[-0.19,-0.061,-0.14,0.026,0.1,-0.055],"browHeight":0.165,"browArc":0.025,"beard":"short","hoops":false,"rest":[0.26,-0.052],"family":"wave","length":1.2,"age":0.88,"mouth":-0.12},
  58:{"body":"female","skin":[230,179,143],"iris":[111,123,126],"hair":[193,149,67],"brow":[132,96,44],"style":"golden-flow","shape":[-0.035,0.035,0.025,0.085,0.046,-0.075],"browHeight":0.205,"browArc":0.052,"beard":"none","hoops":false,"rest":[0.11,0.065],"family":"wave","length":1.26},
  59:{"body":"male","skin":[190,148,121],"iris":[93,83,70],"hair":[114,109,99],"brow":[89,83,74],"style":"brown-hood-elder","shape":[-0.17,-0.05,-0.16,0.055,0.068,-0.035],"browHeight":0.16,"browArc":0.02,"beard":"full","hoops":false,"rest":[0.27,-0.052],"family":"sweep","age":0.88,"cover":"hood","cloth":[87,61,46],"mouth":-0.12},
  62:{"body":"female","skin":[127,79,56],"iris":[83,57,38],"hair":[37,25,22],"brow":[36,23,20],"style":"long-gold-banded-locks","shape":[0.105,0.056,-0.035,0.074,0.035,0.105],"browHeight":0.18,"browArc":0.033,"beard":"none","hoops":true,"rest":[0.14,0.055],"family":"braid","length":1.52},
  65:{"body":"female","skin":[217,165,134],"iris":[85,65,49],"hair":[48,32,28],"brow":[44,29,25],"style":"rough-dark-wisps","shape":[-0.15,-0.039,-0.105,0.064,0.054,-0.075],"browHeight":0.158,"browArc":0.035,"beard":"none","hoops":false,"rest":[0.2,-0.009],"family":"wave","length":0.54},
  67:{"body":"male","skin":[226,176,139],"iris":[118,126,123],"hair":[188,145,73],"brow":[125,91,47],"style":"golden-youth-curls","shape":[-0.08,0.015,0.045,0.052,0.038,-0.05],"browHeight":0.212,"browArc":0.065,"beard":"none","hoops":false,"rest":[0.06,0.04],"family":"curl","length":0.74},
  68:{"body":"female","skin":[190,142,111],"iris":[101,85,66],"hair":[146,141,132],"brow":[100,88,77],"style":"brown-scarf-braids","shape":[-0.1,-0.043,-0.1,0.035,0.102,0.02],"browHeight":0.155,"browArc":0.025,"beard":"none","hoops":false,"rest":[0.23,-0.01],"family":"braid","length":0.83,"age":0.95,"cover":"wrap","cloth":[105,64,50],"mouth":-0.16},
  70:{"body":"female","skin":[130,80,56],"iris":[83,53,35],"hair":[42,27,23],"brow":[37,24,21],"style":"patterned-dark-side-locks","shape":[0.07,0.047,-0.075,0.064,0.052,0.04],"browHeight":0.167,"browArc":0.026,"beard":"none","hoops":true,"rest":[0.18,0.034],"family":"sidecut","side":1,"length":1,"mark":"light"},
  71:{"body":"male","skin":[174,122,89],"iris":[88,69,52],"hair":[70,58,48],"brow":[55,43,35],"style":"green-hood-veteran","shape":[-0.095,-0.038,-0.09,0.049,0.091,0.028],"browHeight":0.16,"browArc":0.025,"beard":"short","hoops":false,"rest":[0.25,-0.043],"family":"sweep","age":0.76,"cover":"hood","cloth":[63,83,53]},
  73:{"body":"male","skin":[190,130,92],"iris":[87,59,40],"hair":[43,29,24],"brow":[37,24,20],"style":"dark-moustache-sweep","shape":[0.13,0.027,0.17,0.073,0.06,0.04],"browHeight":0.167,"browArc":0.021,"beard":"short","hoops":false,"rest":[0.17,0.032],"family":"wave","length":0.56,"mustache":1.45},
  74:{"body":"female","skin":[231,174,140],"iris":[106,123,91],"hair":[174,65,29],"brow":[115,47,26],"style":"spring-copper-curls","shape":[0.075,0.046,-0.045,0.052,0.022,-0.075],"browHeight":0.22,"browArc":0.072,"beard":"none","hoops":false,"rest":[0.05,0.043],"family":"curl","length":1.17,"mark":"freckles"},
  76:{"body":"female","skin":[173,110,77],"iris":[81,53,35],"hair":[43,28,23],"brow":[37,24,20],"style":"purple-gold-wrap","shape":[-0.07,0.048,0.045,0.06,0.04,0.055],"browHeight":0.17,"browArc":0.032,"beard":"none","hoops":true,"rest":[0.16,0.014],"family":"sweep","cover":"wrap","cloth":[91,47,114],"trim":true},
  77:{"body":"male","skin":[211,168,139],"iris":[106,116,122],"hair":[202,200,190],"brow":[155,150,138],"style":"blue-hood-white-beard","shape":[-0.025,-0.025,0.075,0.075,0.11,0.08],"browHeight":0.18,"browArc":0.036,"beard":"full","hoops":false,"rest":[0.16,0.045],"family":"sweep","age":0.93,"cover":"hood","cloth":[48,77,139],"trim":true,"beardLength":2.1,"mustache":1.18},
  80:{"body":"male","skin":[194,151,121],"iris":[100,87,69],"hair":[124,118,107],"brow":[88,79,69],"style":"weathered-wide-hat","shape":[-0.17,-0.055,-0.105,0.026,0.095,-0.065],"browHeight":0.158,"browArc":0.022,"beard":"none","hoops":false,"rest":[0.29,-0.019],"family":"wave","length":1.03,"age":0.93,"cover":"hat","cloth":[93,65,43],"mouth":-0.13},
  81:{"body":"male","skin":[182,126,91],"iris":[94,69,46],"hair":[78,49,32],"brow":[56,36,26],"style":"rugged-heavy-beard","shape":[0.165,0.049,0.195,0.065,0.065,0.03],"browHeight":0.16,"browArc":0.027,"beard":"full","hoops":false,"rest":[0.19,-0.005],"family":"wave","length":0.7,"age":0.46,"beardLength":1.17,"mustache":1.15},
  82:{"body":"female","skin":[227,171,134],"iris":[110,94,63],"hair":[150,97,53],"brow":[97,65,36],"style":"red-scarf-curls","shape":[0.14,0.047,-0.025,0.044,0.017,-0.055],"browHeight":0.212,"browArc":0.065,"beard":"none","hoops":false,"rest":[0.07,0.041],"family":"curl","length":1.04,"cover":"wrap","cloth":[151,49,39]},
  86:{"body":"male","skin":[215,166,135],"iris":[91,73,54],"hair":[55,35,27],"brow":[45,29,23],"style":"young-fringe-hood","shape":[-0.13,-0.025,-0.135,0.038,0.045,-0.09],"browHeight":0.174,"browArc":0.043,"beard":"none","hoops":false,"rest":[0.23,-0.045],"family":"wave","length":0.55,"cover":"hood","cloth":[107,74,52]},
  87:{"body":"female","skin":[124,77,53],"iris":[80,48,31],"hair":[39,25,21],"brow":[33,21,18],"style":"swept-dark-marked-locks","shape":[0.055,0.042,0.125,0.09,0.055,0.105],"browHeight":0.158,"browArc":0.025,"beard":"none","hoops":true,"rest":[0.19,0.055],"family":"sidecut","side":-1,"length":1.23,"mark":"dark"},
  88:{"body":"female","skin":[215,169,140],"iris":[101,113,100],"hair":[194,190,179],"brow":[135,126,111],"style":"green-hood-white-waves","shape":[0.13,0.037,0.035,0.041,0.067,0.025],"browHeight":0.2,"browArc":0.055,"beard":"none","hoops":false,"rest":[0.11,0.02],"family":"wave","length":0.85,"age":0.92,"cover":"hood","cloth":[75,91,65]},
} as const satisfies Readonly<Record<number,Profile>>;
export const HQ_HUMAN_PROFILES={...HQ_BATCH_ONE,...HQ_REMAINING_HUMANS} as const;
export type HqBatchOnePortrait=keyof typeof HQ_BATCH_ONE;
export type HqHumanPortrait=keyof typeof HQ_HUMAN_PROFILES;
export function hqBatchOneProfile(portrait:number):Profile|undefined{
  return (HQ_HUMAN_PROFILES as Readonly<Partial<Record<number,Profile>>>)[portrait];
}
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const band=(x:number,a:number,b:number,c:number,d:number)=>smooth(a,b,x)*(1-smooth(c,d,x));
/** Compact source-space fields below the eyelid envelope, away from
 * mouth seam and collar. The exact same map is applied to neutral,
 * inherited morphs, oral parts and facial anchors. */
export function hqBatchIdentityOffset(v:V3,eye:V3,profile:Profile):V3{
  const [x,y,z]=v,dy=y-eye[1],dz=z-eye[2],ax=Math.abs(x);
  const female=profile.body==="female",mouth=female?-.63:-.73;
  const cheek=band(dy,-.58,-.40,-.22,-.13)*band(ax,.23,.38,.55,.79)*smooth(-.1,.20,dz);
  const jaw=band(dy,mouth-.49,mouth-.30,mouth-.10,mouth+.15)*smooth(.28,.48,ax)*smooth(-.50,.06,dz);
  const chin=band(dy,mouth-.50,mouth-.37,mouth-.25,mouth-.14)*(1-smooth(.11,.35,ax))*smooth(-.1,.18,dz);
  const nose=band(dy,-.45,-.35,-.18,-.09)*(1-smooth(.12,.29,ax))*smooth(.08,.27,dz);
  const bridge=band(dy,-.34,-.24,-.14,-.07)*(1-smooth(.065,.19,ax))*smooth(.10,.30,dz);
  const collar=smooth(female?5.65:7.25,female?5.84:7.44,y);
  const [cw,cp,jw,cd,nb,nw]=profile.shape;
  const lip=band(dy,mouth-.14,mouth-.065,mouth+.045,mouth+.14)*(1-smooth(.16,.42,ax))*smooth(.12,.30,dz);
  return [collar*x*(cw*cheek+jw*jaw+nw*nose),collar*(profile.mouth??0)*(dy-mouth)*lip,collar*(cp*cheek+cd*chin+nb*bridge)];
}
