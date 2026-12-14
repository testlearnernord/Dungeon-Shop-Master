import {itemIcon,uiIcon,setIconButton} from "./uiIcons.ts";
import type {GameStore} from "./game/gameStore.ts";
import {ECONOMY,ITEMS,MATERIAL_ITEMS} from "./game/economy.ts";
import {dungeonBuybackPrice} from "./game/dungeonBuyback.ts";
import {FORGE_OUTPUTS,FORGE_RECIPES,type ForgeOutput} from "./game/cellarForge.ts";

/** Physical interaction opens the forge; all decisions/consumption happen
 * in one existing GameStore. A visual DOM panel cannot grant inventory. */
export function setupCellarForgeHud(store:GameStore,onCrafted:(id:ForgeOutput)=>void=()=>{}){
  const dialog=document.createElement("dialog");
  dialog.id="cellar-forge-dialog";
  dialog.className="cellar-forge-dialog";
  dialog.setAttribute("aria-label","Galvik's cellar forge");
  const heading=document.createElement("h2");
  heading.textContent="Cellar forge";
  const stock=document.createElement("p");stock.className="forge-reserve";
  const rows=document.createElement("div");rows.className="forge-recipes";
  const detail=document.createElement("section");detail.className="forge-detail";
  const cost=document.createElement("div");cost.className="forge-needs";
  const message=document.createElement("p");
  message.className="forge-result";message.setAttribute("role","status");
  const close=document.createElement("button");close.type="button";close.textContent="Close (Esc)";
  setIconButton(close,"close",true);close.addEventListener("click",()=>dialog.close());
  let selected:ForgeOutput=FORGE_OUTPUTS[0];
  const choices=FORGE_OUTPUTS.map(id=>{
    const row=document.createElement("button");
    row.type="button";row.className="forge-recipe";row.dataset.itemId=id;
    row.append(itemIcon(id,"forge-item-icon"),ITEMS.find(i=>i.id===id)!.name);
    row.onclick=()=>{selected=id;message.textContent="";render();};
    rows.append(row);
    return {row,id};
  });
  const craft=document.createElement("button");craft.type="button";craft.className="merchant-primary";
  craft.onclick=()=>{
    if(craft.disabled)return;
    const before=store.state;
    message.textContent=store.craftAtForge(selected);
    if(before!==store.state)onCrafted(selected);
    render();
  };
  const title=document.createElement("h3");
  const value=document.createElement("small");value.className="forge-recipe-value";
  detail.append(title,cost,value,craft);
  dialog.append(heading,close,stock,rows,detail,message);
  document.body.append(dialog);
  let previous:typeof store.state.shopEconomy|undefined;
  function render(){
    const economy=previous=store.state.shopEconomy;
    const used=Object.values(economy.bag).reduce((total,n)=>total+n,0);
    const reserve=economy.materialStorage;
    stock.replaceChildren(...MATERIAL_ITEMS.map(mat=>{
      const part=document.createElement("span");
      part.append(itemIcon(mat.id),mat.name+" "+reserve[mat.id]);return part;
    }),uiIcon("bag"),used+"/"+ECONOMY.bagCapacity);
    for(const {row,id} of choices){
      row.setAttribute("aria-pressed",String(selected===id));
      row.dataset.ready=String(used<ECONOMY.bagCapacity&&MATERIAL_ITEMS.every(mat=>
        reserve[mat.id]>=FORGE_RECIPES[id][mat.id]));
    }
    const item=ITEMS.find(i=>i.id===selected)!;
    title.replaceChildren(itemIcon(selected),item.name);
    cost.replaceChildren();
    let price=0,missing=false;
    for(const mat of MATERIAL_ITEMS){
      const need=FORGE_RECIPES[selected][mat.id];
      if(!need)continue;
      price+=need*dungeonBuybackPrice(mat.id);
      const part=document.createElement("span");
      part.append(itemIcon(mat.id),reserve[mat.id]+"/"+need);
      part.title=mat.name;
      if(reserve[mat.id]<need){missing=true;part.className="missing";}
      cost.append(part);
    }
    value.textContent=price+"g materials · "+item.salePrice+"g sell · +"+(item.salePrice-price)+"g margin";
    craft.disabled=used>=ECONOMY.bagCapacity||missing;
    craft.textContent=used>=ECONOMY.bagCapacity?"Bag full":missing?"Missing materials":"Forge 1";
    craft.setAttribute("aria-label","Forge 1");
  }
  store.subscribe(()=>{if(dialog.open&&previous!==store.state.shopEconomy)render();});
  return {
    open():boolean{
      if(dialog.open)return true;
      if(document.querySelector("dialog[open]"))return false;
      if(document.pointerLockElement)document.exitPointerLock();
      message.textContent="";
      render();dialog.showModal();
      return true;
    },
    close():void{if(dialog.open)dialog.close();},
  };
}
