export type SoundtrackScene="menu"|"home"|"credits"|"cart"|"market"|"shop"|"dungeon"|"combat"|"boss";
export type MusicTrack={readonly title:string;readonly file:string};
export const SCENE_TRACKS:Readonly<Record<SoundtrackScene,readonly MusicTrack[]>>={
  home:[{title:"The Long Way Home",file:"the-long-way-home.mp3"}],
  credits:[{title:"A Hero at Last",file:"a-hero-at-last.mp3"}],
  cart:[{title:"A Road Through Snow",file:"a-road-through-snow.mp3"}],
  market:[{title:"A Penny for Tomorrow",file:"a-penny-for-tomorrow.mp3"}],
  menu:[{title:"The Things That Remain",file:"the-things-that-remain.mp3"}],
  shop:[{title:"A Place to Return – Reimagined",file:"a-place-to-return-reimagined.mp3"},
    {title:"Behind the Fifth Door – Quiet Hours",file:"behind-the-fifth-door-quiet-hours.mp3"},
    {title:"The Lean Season",file:"the-lean-season.mp3"}],
  dungeon:[{title:"A Place Beneath – Deep Below",file:"a-place-beneath-deep-below.mp3"},
    {title:"Beneath the Threshold V2",file:"beneath-the-threshold-v2.mp3"},
    {title:"Beneath the Surface",file:"beneath-the-surface.mp3"}],
  combat:[{title:"A Place to Die – Reimagined V10",file:"a-place-to-die-reimagined-v10.mp3"},
    {title:"Blood on Credit",file:"blood-on-credit.mp3"},
    {title:"No Safe Passage",file:"no-safe-passage.mp3"}],
  boss:[{title:"A Place to Die – Reimagined V10",file:"a-place-to-die-reimagined-v10.mp3"},
    {title:"Blood on Credit",file:"blood-on-credit.mp3"},
    {title:"Desperate Measures",file:"desperate-measures.mp3"}],
};
// The accepted V10 export has a quiet opening; its sustained louder section begins near 20 s.
// This is a LIVE spectator cue, not a change to the authored local cinematics.
export function liveCombatEntryCue(file:string,cinematicCue:number):number{
  return file==="a-place-to-die-reimagined-v10.mp3"?20:cinematicCue;
}
export const SCENE_FADE_MS=1100;
export const COMBAT_ENTRY_FADE_MS=450;
export const COMBAT_EXIT_FADE_MS=1400;
export const isFightScene=(scene:SoundtrackScene):scene is "combat"|"boss"=>
  scene==="combat"||scene==="boss";
export function sceneFadeMs(previous:SoundtrackScene|undefined,next:SoundtrackScene,synchronized:boolean):number{
  if(next==="cart")return 240;
  if(previous==="dungeon"&&isFightScene(next))return COMBAT_ENTRY_FADE_MS;
  if(previous&&isFightScene(previous)&&next==="dungeon")return COMBAT_EXIT_FADE_MS;
  return synchronized?AMBIENT_FADE_MS:SCENE_FADE_MS;
}
/** Old boolean preferences opted in to the original alternate; new choices use stable filenames. */
export function selectedTrackIndex(scene:SoundtrackScene,file:unknown,legacy:unknown):number{
  const tracks=SCENE_TRACKS[scene];
  if(typeof file==="string"){
    const index=tracks.findIndex(track=>track.file===file);
    if(index>=0)return index;
  }
  return legacy===true&&tracks.length>1?tracks.length-1:0;
}
export const AMBIENT_FADE_MS=2400;
// Both Reimagined ambient exports exhibit a roughly 97 BPM onset pulse, but
// beat phase varies. Retain elapsed-time alignment; no exact phase lock is claimed.
export const AMBIENT_OFFSETS={shop:0,dungeon:0} as const;
export type AmbientScene=keyof typeof AMBIENT_OFFSETS;
export const isAmbientScene=(scene:SoundtrackScene):scene is AmbientScene=>
  scene==="shop"||scene==="dungeon";
export function alignedAmbientTime(seconds:number,from:AmbientScene,to:AmbientScene,duration:number):number{
  const time=Math.max(0,Number.isFinite(seconds)?seconds:0)-AMBIENT_OFFSETS[from]+AMBIENT_OFFSETS[to];
  return Number.isFinite(duration)&&duration>0?((time%duration)+duration)%duration:Math.max(0,time);
}
/** Only the cellar level can hear the table. Hysteresis prevents oscillation
 * at the threshold; the saved furniture coordinates follow relocation. */
export function tableMusicNear(
  player:{x:number;y:number;z:number},table:{x:number;z:number},cellarY:number,wasNear:boolean,
):boolean{
  const height=player.y-cellarY;
  return height>=.25&&height<=3.0&&
    Math.hypot(player.x-table.x,player.z-table.z)<=(wasNear?4.2:3.2);
}
