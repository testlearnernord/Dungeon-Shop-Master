import {premium,qualityBonus,type Quality} from "./game/gearQuality.ts";
import {itemIcon} from "./uiIcons.ts";
import {applySmithInput,beginWork,mark,mustTurn,workGrade,workHeat,workScore,type SmithInput} from "./game/smithing.ts";
import {ITEMS} from "./game/economy.ts";
import type {ForgeOutput} from "./game/cellarForge.ts";
import type {GameStore} from "./game/gameStore.ts";
import {smithScene,aimAt} from "./smithScene.ts";

/** Local input and drawing only. The game store validates the complete
 * sequence and the current order before committing any inventory change. */
export function mountSmithing(dialog:HTMLDialogElement,store:GameStore,
  onImpact:(output:ForgeOutput)=>void,onReturn:(message:string)=>void,
  grip:()=>Promise<HTMLCanvasElement|undefined>|undefined){
  const panel=document.createElement("section");panel.className="smith-work";panel.hidden=true;
  panel.innerHTML=`
    <header><div><small></small><h2></h2></div><strong></strong></header>
    <div class="smith-instruments">
      <label></label><div class="smith-track"><span></span></div><output></output>
    </div>
    <div class="smith-stage"><canvas tabindex="0" aria-label="Strike the marked spot as the ring closes. A and D aim, Space strikes."></canvas><div class="smith-reward" hidden></div></div>
    <div class="smith-score"><div></div><span></span></div>
    <p class="smith-cue" role="status"></p>
    <footer>
      <button type="button" class="smith-heat"></button>
      <button type="button" class="smith-strike">Space · Strike</button>
      <button type="button" class="smith-turn">R · Turn</button>
      <button type="button" class="smith-back">Back</button>
    </footer>
    <p class="smith-help"></p>`;
  dialog.append(panel);
  const el=<T extends HTMLElement=HTMLElement>(s:string)=>panel.querySelector<T>(s)!;
  const canvas=el<HTMLCanvasElement>("canvas");
  const back=el<HTMLButtonElement>(".smith-back"),heat=el<HTMLButtonElement>(".smith-heat");
  const turn=el<HTMLButtonElement>(".smith-turn"),strike=el<HTMLButtonElement>(".smith-strike");
  const needle=el(".smith-track span"),reading=el("output"),cue=el(".smith-cue");
  const help=el(".smith-help"),result=el("header strong"),rating=el(".smith-score span");
  const reward=el(".smith-reward");
  const pips=Array.from({length:6},()=>el(".smith-score div").appendChild(document.createElement("i")));
  let stop=()=>{};
  dialog.addEventListener("close",()=>stop());
  return (output:ForgeOutput,order?:{eventId:string;customer:string;minimum?:Quality})=>{
    if(!panel.hidden)return;
    const leather=output==="ghoul-leather-vest";
    const draw=smithScene(canvas,grip());
    const events:SmithInput[]=[];
    const controller=new AbortController(),signal=controller.signal;
    let work=beginWork(output),time=0,last=performance.now(),aim=.5,turnAt=-1,lastX=.5;
    let frame=0,feedback="",message="",settled=false;
    const title=ITEMS.find(i=>i.id===output)!.name;
    el("header small").textContent=order?"For "+order.customer+(order.minimum?" · "+order.minimum+"+":""):"Galvik’s forge";
    el("h2").textContent=title;
    el("label").textContent=leather?"Tension":"Heat";
    back.textContent="Back";
    heat.textContent=leather?"Hold W · Tighten":"Hold W · Bellows";
    help.textContent="Hold W in short bursts to stay in gold. Click the mark as the ring closes, or aim with A / D and strike with Space.";
    reward.hidden=true;reward.replaceChildren();
    panel.hidden=false;dialog.classList.add("smithing");dialog.scrollTop=0;canvas.focus({preventScroll:true});
    stop=()=>{
      if(signal.aborted)return;
      controller.abort();cancelAnimationFrame(frame);
      panel.hidden=true;dialog.classList.remove("smithing");
      onReturn(message);
    };
    back.onclick=()=>stop();
    dialog.addEventListener("cancel",e=>{e.preventDefault();stop();},{signal});
    function advance(){
      const now=performance.now();
      if(!document.hidden)time+=(now-last)/1000;
      last=now;
    }
    function send(event:SmithInput){
      if(settled||signal.aborted)return;
      const next=applySmithInput(work,event);
      if(next===work)return;
      events.push(event);
      if(event.type==="turn")turnAt=time;
      if(event.type==="strike"){
        lastX=event.x;
        const hit=next.hits[work.hits.length];
        feedback=hit===undefined?"Off the mark":hit>=90?"Perfect":hit>=72?"Clean":hit>=48?"Steady":"Glancing";
        onImpact(output);
      }
      work=next;
      if(work.hits.length===6){
        settled=true;
        const outcome=store.finishSmithing(output,events,order?.eventId);
        message=outcome.message;
        result.textContent=outcome.grade??"Unfinished";
        result.dataset.grade=outcome.grade??"";
        cue.textContent=outcome.grade?title+" · "+workScore(work)+" / 100":outcome.message;
        help.textContent=outcome.grade?message:"No materials spent.";
        if(outcome.grade){
          const bonus=qualityBonus(leather?"armor":"weapon",premium(outcome.grade));
          const gain=[bonus.damage?"+"+bonus.damage+" damage":"",bonus.armor?"+"+bonus.armor+" armor":""].filter(Boolean);
          reward.dataset.grade=outcome.grade;
          reward.append(itemIcon(output),gain.join("  ·  ")||"Standard stats");
          reward.hidden=false;
        }
        back.textContent="Done";
        back.focus({preventScroll:true});
      }
    }
    function pump(active:boolean){
      advance();
      if(work.heating!==active)send({at:time,type:active?"heat":"cool"});
    }
    function hit(){
      advance();
      if(time-turnAt>=.38)send({at:time,type:"strike",x:aim});
    }
    function flip(){advance();send({at:time,type:"turn"});}
    heat.onpointerdown=e=>{if(e.button===0){heat.setPointerCapture(e.pointerId);pump(true);}};
    heat.onlostpointercapture=()=>pump(false);
    heat.onpointerup=()=>pump(false);
    heat.onpointercancel=()=>pump(false);
    canvas.onpointermove=e=>{const r=canvas.getBoundingClientRect();aim=aimAt((e.clientX-r.left)/r.width);};
    canvas.onpointerdown=e=>{
      if(e.button!==0)return;
      const r=canvas.getBoundingClientRect();
      aim=aimAt((e.clientX-r.left)/r.width);
      if(Math.abs((e.clientY-r.top)/r.height-.563)<.2)hit();
    };
    turn.onclick=flip;strike.onclick=hit;
    window.addEventListener("blur",()=>pump(false),{signal});
    document.addEventListener("visibilitychange",()=>{last=performance.now();pump(false);},{signal});
    window.addEventListener("keydown",event=>{
      if(settled||!dialog.open||event.ctrlKey||event.metaKey||event.altKey||
        !["KeyW","KeyA","KeyD","KeyR","Space"].includes(event.code))return;
      event.preventDefault();event.stopImmediatePropagation();
      if(event.repeat&&event.code!=="KeyA"&&event.code!=="KeyD")return;
      if(event.code==="KeyW")pump(true);
      else if(event.code==="KeyR")flip();
      else if(event.code==="Space")hit();
      else aim=Math.max(0,Math.min(1,aim+(event.code==="KeyA"?-.05:.05)));
    },{signal,capture:true});
    window.addEventListener("keyup",event=>{if(event.code==="KeyW")pump(false);},{signal});
    function paint(){
      if(signal.aborted||!dialog.open)return;
      advance();
      const value=workHeat(work,time),turnNow=mustTurn(work);
      needle.style.left=value+"%";reading.textContent=Math.round(value)+"%";
      heat.setAttribute("aria-pressed",String(work.heating&&!settled));
      turn.disabled=settled||!turnNow;
      strike.disabled=turnNow||settled||value<30;
      heat.disabled=settled;
      const total=work.hits.length;
      const count=total+" / 6   ·   "+(work.turned?"Reverse":"Front");
      if(rating.textContent!==count)rating.textContent=count;
      pips.forEach((p,i)=>p.dataset.grade=i<total?workGrade(work.hits[i]):"");
      if(!settled){
        const grade=workGrade(workScore(work));
        if(result.textContent!==(total?grade:""))result.textContent=total?grade:"";
        result.dataset.grade=total?grade:"";
        const tip=turnNow?"Turn the piece · R":value<58?
          (leather?"Tighten into the gold band":"Heat into the gold band"):
          value>84?(leather?"Ease the tension":"Let it cool"):
          Math.abs(aim-mark(work))>.145?"Aim at the gold ring":"Strike as the rings meet";
        const text=(time-work.lastHit<.7&&feedback?feedback+"  ·  ":"")+tip;
        if(cue.textContent!==text)cue.textContent=text;
      }
      draw(work,time,aim,turnAt,lastX);
      if(!settled||time-work.lastHit<1.6)frame=requestAnimationFrame(paint);
    }
    paint();
  };
}
