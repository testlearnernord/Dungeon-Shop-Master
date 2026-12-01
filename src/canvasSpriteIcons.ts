import {goldIconUrl} from "./uiIcons.ts";
import type {ItemId} from "./game/economy.ts";
import type {RewardToken} from "./game/rewardTokens.ts";

/** Canvas/3D uses the very same authored SVG symbols as DOM <use>.
 * One fetch per sprite file and one decoded image per item; no parallel art. */
const atlases=new Map<string,Promise<Document|null>>();
const images=new Map<string,Promise<HTMLImageElement|null>>();
const ready=new Map<string,HTMLImageElement>();
const loadAtlas=(file:string)=>{
  let atlas=atlases.get(file);
  if(!atlas){
    atlas=fetch(import.meta.env.BASE_URL+"assets/"+file)
      .then(r=>r.ok?r.text():Promise.reject(Error("Sprite atlas unavailable")))
      .then(xml=>new DOMParser().parseFromString(xml,"image/svg+xml"))
      .catch(()=>null);
    atlases.set(file,atlas);
  }
  return atlas;
};
function decode(src:string):Promise<HTMLImageElement|null>{
  return new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=src;
  });
}
function load(key:string):Promise<HTMLImageElement|null>{
  let promise=images.get(key);if(promise)return promise;
  promise=(async()=>{
    if(key==="gold")return decode(goldIconUrl());
    const semanticIds:Readonly<Record<string,string>>={discovery:"book",xp:"spark",debt:"receipt",hp:"heart",level:"arrow-up",fish:"fish"};
    const semantic=Object.hasOwn(semanticIds,key);
    const file=semantic?"ui-interface-icons.svg":"ui-item-icons.svg";
    const symbolId=semanticIds[key]??key;
    const atlas=await loadAtlas(file);
    const symbol=atlas?.getElementById(symbolId);
    if(!symbol)return null;
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="'+
      (symbol.getAttribute("viewBox")??(semantic?"0 0 24 24":"0 0 48 48"))+
      '" fill="none" stroke-linecap="round" stroke-linejoin="round" color="#e5c785">'+
      symbol.innerHTML+'</svg>';
    return decode("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg));
  })().then(img=>{if(img)ready.set(key,img);return img;}).catch(()=>null);
  images.set(key,promise);return promise;
}
export const canvasItemIcon=(id:ItemId)=>load(id);
export const rewardIconKey=(token:RewardToken)=>token.kind==="item"?token.itemId:token.kind;
export const readyRewardIcon=(token:RewardToken)=>ready.get(rewardIconKey(token));
export const prepareRewardIcons=(tokens:readonly RewardToken[])=>Promise.all(tokens.map(t=>load(rewardIconKey(t))));
