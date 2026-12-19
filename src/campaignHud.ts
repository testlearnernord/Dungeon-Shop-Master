import {setIconButtonLabel} from "./uiIcons.ts";
import { CampaignOpenTimeout, CampaignStorage, createSave, parseSave } from "./game/campaignSave";
import { createGameState, type GameState } from "./game/gameState";
import { GameStore } from "./game/gameStore";
import {shouldQueueCampaignSave} from "./game/campaignSaveCadence.ts";
import {createLatestSaveQueue} from "./game/latestSaveQueue.ts";

export async function loadCampaign() {
  const storage = new CampaignStorage();
  try {
    // A cold browser can miss the first IndexedDB open deadline. Retry the
    // initial read once, before enabling any menu action or autosave.
    const state = await storage.loadGame().catch((error:unknown)=>{
      if(!(error instanceof CampaignOpenTimeout))throw error;
      return storage.loadGame();
    });
    return { storage, state: state ?? createGameState(), continued: state !== null, error: "" };
  } catch (error) {
    return { storage, state: createGameState(), continued: false, error: describe(error) };
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function setupCampaignHud(
  store: GameStore,
  campaign: Awaited<ReturnType<typeof loadCampaign>>,
  resetScene: () => void,
  restorePhysicalShop?:()=>void,
  onSynchronousSave?:(elapsedMs:number)=>void,
  pauseForMenu?:(paused:boolean)=>void,
): void {
  const status = document.querySelector<HTMLElement>("#save-status")!;
  const file = document.querySelector<HTMLInputElement>("#save-file")!;
  const recover = document.querySelector<HTMLButtonElement>("#recover-save")!;
  // Return before installing autosave, lifecycle flushes or import/export handlers.
  if(store.state.devMode){
    const panel=document.querySelector<HTMLDetailsElement>(".campaign-panel")!;
    panel.querySelector("summary")!.textContent="Dev Mode · Unsaved";
    const title=document.querySelector<HTMLElement>(".shop-title")!;
    title.replaceChildren(...title.children,"Dev Mode");
    status.textContent="Dev Mode · Temporary session";
    for(const id of ["export-save","import-save","recover-save"])document.getElementById(id)!.remove();
    const exit=document.querySelector<HTMLButtonElement>("#return-main-menu")!;
    setIconButtonLabel(exit,"Discard & Main Menu");
    exit.addEventListener("click",()=>{
      pauseForMenu?.(true);
      document.exitPointerLock();
      location.reload();
    });
    const refill=document.createElement("button");
    refill.type="button";refill.id="dev-refill";
    refill.textContent="Refill gold & materials";
    const info=document.createElement("p");
    info.setAttribute("role","status");
    info.textContent="Unlimited bag and mana. Reload to reset.";
    refill.addEventListener("click",()=>{
      store.refillDevResources();
      info.textContent="Restocked to at least 10,000 gold and 100 of each material.";
    });
    panel.insertBefore(info,exit);
    panel.insertBefore(refill,exit);
    return;
  }
  let enabled = !campaign.error;
  let revision = 0;
  let savedState: GameState | null = campaign.continued ? store.state : null;
  let pending: Promise<void> = Promise.resolve();
  let returningToMenu=false;

  const reportError = (message: string): void => {
    status.textContent = `Save error: ${message} Existing browser data is preserved. Play in memory, export to keep progress, or explicitly choose New Game / Import save.`;
  };
  const writes=createLatestSaveQueue<{state:GameState;revision:number}>(
    async({state})=>{
      const saveStarted=performance.now();
      const operation=campaign.storage.saveGame(state);
      onSynchronousSave?.(performance.now()-saveStarted);
      await operation;
    },
    ({state,revision:completed})=>{
      savedState=state;
      if(revision===completed)status.textContent=`Saved Day ${state.day}.`;
    },
    ({revision:completed},error)=>{
      if(revision===completed)reportError(describe(error));
    });
  const save = (): void => {
    if (!enabled) return;
    const state=store.state;
    const currentRevision=++revision;
    status.textContent=`Saving Day ${state.day}…`;
    pending=writes.request({state,revision:currentRevision});
  };
  let lastObserved=store.state;
  let lastQueuedTick=store.state.worldClock.tick;
  let saveMicrotaskQueued=false;
  store.subscribe(()=>{
    if(saveMicrotaskQueued)return;
    saveMicrotaskQueued=true;
    // A committed world tick and its physical movement checkpoint happen
    // synchronously in one JS turn. Never serialize the intermediate
    // world-time-only state before the customer AI has finished its step.
    queueMicrotask(()=>{
      saveMicrotaskQueued=false;
      const current=store.state;
      const queue=shouldQueueCampaignSave(lastObserved,current,lastQueuedTick);
      lastObserved=current;
      if(!queue)return;
      lastQueuedTick=current.worldClock.tick;
      save();
    });
  });
  if (campaign.error) {
    reportError(campaign.error);
    recover.hidden = false;
  } else if (campaign.continued) {
    status.textContent = `Continued saved Day ${store.state.day}.`;
  } else {
    save();
  }

  const releasePointer = (): void => {
    document.exitPointerLock();
  };
  const replace = (state: GameState): void => {
    enabled = true;
    recover.hidden = true;
    resetScene();
    store.restore(state);
    restorePhysicalShop?.();
    // Save the fully restored traffic, never an intermediate pre-hydration
    // snapshot. Keep the cadence baseline aligned after an explicit reset.
    lastObserved=store.state;
    lastQueuedTick=store.state.worldClock.tick;
    save();
    document.querySelector<HTMLCanvasElement>("#renderCanvas")!.focus();
  };
  const returnButton=document.querySelector<HTMLButtonElement>("#return-main-menu")!;
  returnButton.addEventListener("click",async()=>{
    if(returningToMenu)return;
    returningToMenu=true;
    releasePointer();
    pauseForMenu?.(true);
    const game=document.querySelector<HTMLElement>("#game")!;
    game.inert=true;
    await pending;
    if(enabled&&savedState!==store.state){save();await pending;}
    if(savedState!==store.state&&!window.confirm(
      "The campaign could not be saved. Return to the main menu without saving current progress?")){
      returningToMenu=false;game.inert=false;pauseForMenu?.(false);return;
    }
    const url=new URL(location.href);
    if(import.meta.env.VITE_E2E==="1")url.searchParams.set("e2e-main-menu","");
    if(url.href===location.href)location.reload();else location.assign(url.href);
  });
  document.querySelector("#export-save")!.addEventListener("click", () => {
    releasePointer();
    const blob = new Blob([JSON.stringify(createSave(store.state))], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dungeon-shop-day-${store.state.day}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  document.querySelector("#import-save")!.addEventListener("click", () => {
    releasePointer();
    file.click();
  });
  file.addEventListener("change", async () => {
    const selected = file.files?.[0];
    file.value = "";
    if (!selected) return;
    try {
      const state = parseSave(await selected.text());
      if (window.confirm(`Import saved Day ${state.day}? This replaces your current campaign. Export first to keep it.`)) {
        replace(state);
      }
    } catch (error) {
      status.textContent = `Import rejected: ${describe(error)} Your campaign is unchanged.`;
    }
  });
  recover.addEventListener("click", async () => {
    try {
      const state = await campaign.storage.loadBackup();
      if (!state) {
        status.textContent = "No valid previous save is available. Import an exported save or explicitly choose New Game.";
      } else if (window.confirm(`Recover previous saved Day ${state.day}? This replaces the current campaign.`)) {
        replace(state);
      }
    } catch (error) {
      reportError(describe(error));
    }
  });

  const flush = (): void => {
    // Commits are queued immediately; retry a failed last snapshot on lifecycle events.
    if(returningToMenu)return;
    void pending.then(() => {
      if (enabled && savedState !== store.state&&!returningToMenu) save();
    });
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("pagehide", flush);
}
