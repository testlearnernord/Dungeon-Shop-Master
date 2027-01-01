import {createDevSession} from "./game/devSession.ts";
import {galvikSprite} from "./galvikPowerSprites.ts";
import {uiIcon} from "./uiIcons.ts";
import {createGameState} from "./game/gameState.ts";
import {parseSave} from "./game/campaignSave.ts";
import type {loadCampaign} from "./campaignHud.ts";

type Campaign=Awaited<ReturnType<typeof loadCampaign>> & {opening?:"new"|"preview"};

/** No GameStore, engine, clock or autosave exists until the player chooses. */
export function chooseCampaign(campaign:Campaign):Promise<Campaign>{
  const menu=document.querySelector<HTMLElement>("#main-menu")!;
  const status=document.querySelector<HTMLElement>("#menu-status")!;
  const load=document.querySelector<HTMLButtonElement>("#menu-load")!;
  const start=document.querySelector<HTMLButtonElement>("#new-game")!;
  const preview=document.querySelector<HTMLButtonElement>("#menu-prologue")!;
  preview.hidden=!campaign.continued;
  preview.prepend(galvikSprite("eye"));
  const importButton=document.querySelector<HTMLButtonElement>("#menu-import")!;
  const recover=document.querySelector<HTMLButtonElement>("#menu-recover")!;
  const file=document.querySelector<HTMLInputElement>("#menu-save-file")!;
  load.disabled=!campaign.continued;
  start.disabled=false;
  const dev=document.querySelector<HTMLButtonElement>("#menu-dev")!;
  dev.disabled=false;
  dev.prepend(uiIcon("settings"));
  const hint=document.querySelector<HTMLElement>("#dev-hint")!;
  const showDevHint=()=>{
    const active=dev.matches(":hover,:focus-visible");
    hint.hidden=!active;status.hidden=active;
  };
  for(const event of ["mouseenter","mouseleave","focus","blur"])dev.addEventListener(event,showDevHint);
  importButton.disabled=false;
  recover.hidden=!campaign.error;
  recover.disabled=false;
  load.textContent=campaign.continued?"Load Game · Day "+campaign.state.day:"Load Game";
  status.textContent=campaign.error?campaign.error+" Start a new game, import a valid save, or recover the backup.":
    campaign.continued?"Your shop awaits. Saved Day "+campaign.state.day+".":"No saved campaign. Begin a new story.";
  const dial=menu.querySelector<HTMLElement>(".menu-dial")!;
  dial.prepend(galvikSprite("eye"));
  // Ornament, independent of campaign time. The real shop clock exists
  // only after choosing a campaign.
  const scale=dial.querySelector(".menu-hours")!;
  for(const [index,numeral] of ["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"].entries()){
    const mark=document.createElement("span");
    mark.style.transform="rotate("+index*30+"deg)";
    mark.textContent=numeral;scale.append(mark);
  }
  load.prepend(uiIcon("book"));start.prepend(uiIcon("spark"));
  importButton.prepend(uiIcon("arrow-down"));recover.prepend(uiIcon("rotate"));
  const audio=menu.querySelector<HTMLButtonElement>("#menu-audio")!;
  audio.prepend(uiIcon("speaker"));
  const showAudio=(show:boolean)=>{
    document.body.classList.toggle("menu-audio-open",show);
    audio.setAttribute("aria-expanded",String(show));
  };
  const dismiss=(event:KeyboardEvent)=>{
    if(event.code==="Escape"&&audio.getAttribute("aria-expanded")==="true"){
      event.preventDefault();showAudio(false);audio.focus();
    }
  };
  audio.addEventListener("click",()=>showAudio(audio.getAttribute("aria-expanded")!=="true"));
  window.addEventListener("keydown",dismiss);
  return new Promise(resolve=>{
    let selected=false;
    const finish=(choice:Campaign)=>{
      if(selected)return;
      selected=true;
      window.removeEventListener("keydown",dismiss);
      showAudio(false);
      for(const button of [load,start,dev,importButton,recover,preview])button.disabled=true;
      if(choice.opening)document.body.classList.add("prologue-active");
      hideMainMenu();
      resolve(choice);
    };
    load.addEventListener("click",()=>{if(campaign.continued)finish(campaign);});
    dev.addEventListener("click",()=>{
      try{finish({...campaign,state:createDevSession(),continued:false,error:""});}
      catch(error){hint.textContent="Dev setup failed: "+String(error);}
    });
    preview.addEventListener("click",()=>{
      finish({...campaign,state:createGameState(),continued:false,error:"",opening:"preview"});
    });
    start.addEventListener("click",()=>{
      if((campaign.continued||campaign.error)&&!window.confirm(
        "Start a new campaign at Day 1? This replaces your current campaign. Export it from the shop first to keep it."))return;
      finish({...campaign,state:createGameState(),continued:false,error:"",opening:"new"});
    });
    importButton.addEventListener("click",()=>file.click());
    file.addEventListener("change",async()=>{
      const entry=file.files?.[0];file.value="";
      if(!entry||selected)return;
      try{
        const state=parseSave(await entry.text());
        if(selected)return;
        if((campaign.continued||campaign.error)&&!window.confirm(
          "Import saved Day "+state.day+"? This replaces the current campaign."))return;
        finish({...campaign,state,continued:false,error:""});
      }catch(error){
        if(!selected)status.textContent="Import rejected: "+String(error)+". Existing data is unchanged.";
      }
    });
    recover.addEventListener("click",async()=>{
      if(selected)return;
      recover.disabled=true;
      try{
        const state=await campaign.storage.loadBackup();
        if(selected)return;
        if(!state){status.textContent="No valid backup is available. Existing data is unchanged.";return;}
        if(window.confirm("Recover previous saved Day "+state.day+"? This replaces the current campaign."))
          finish({...campaign,state,continued:false,error:""});
      }catch(error){
        if(!selected)status.textContent="Recovery rejected: "+String(error);
      }finally{if(!selected)recover.disabled=false;}
    });
    (campaign.continued?load:start).focus({preventScroll:true});
  });
}

export function hideMainMenu():void{
  document.querySelector<HTMLElement>("#main-menu")!.hidden=true;
  document.body.classList.remove("main-menu-active");
}
