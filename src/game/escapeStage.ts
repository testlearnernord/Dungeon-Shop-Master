import type {UniversalCamera} from "@babylonjs/core/Cameras/universalCamera";
import type {Scene} from "@babylonjs/core/scene";
import type {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {PointLight} from "@babylonjs/core/Lights/pointLight";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import type {GameSfx,GameSfxCue} from "../gameSfx.ts";
import type {TettelVisual} from "./tettelVisual.ts";
import type {GameState} from "./gameState.ts";
import {Vector3} from "@babylonjs/core/Maths/math.vector";

export interface EscapeStage{
  scene:Scene;
  lens:UniversalCamera;
  surface:(x:number,y:number,z:number,w:number,h:number,d:number,mat?:StandardMaterial)=>Mesh;
  lamp:(x:number,y:number,z:number,colour:string,intensity:number,range:number)=>PointLight;
}
export interface EscapeContext{
  shop:Scene;
  state:GameState;
  sfx:GameSfx;
  employee:()=>TettelVisual;
}
export interface EscapeBeat{
  phase:string;
  caption:string;
  blackout:number;
  done:boolean;
  rendered?:boolean;
}
export interface EscapeStory{
  walk(dt:number,forward:number,right:number):number;
  finish(t:number,reduced:boolean):EscapeBeat;
  castReady?():boolean;
  dispose?():void;
}

/** One cue per crossed boundary, even if a slow frame spans two beats. */
export function scoreEffects(sfx:GameSfx,cues:readonly [number,GameSfxCue][]){
  let next=0;
  return (time:number)=>{
    while(next<cues.length&&cues[next][0]<=time)sfx.play(cues[next++][1]);
  };
}

export function aisle(lens:UniversalCamera,halfWidth:number,end:number){
  const start=new Vector3();
  return {
    start,
    walk(dt:number,forward:number,right:number){
      const p=lens.position,s=Math.sin(lens.rotation.y),c=Math.cos(lens.rotation.y);
      p.x=Math.max(-halfWidth,Math.min(halfWidth,p.x+dt*(forward*s+right*c)));
      p.z=Math.max(-2,Math.min(end,p.z+dt*(forward*c-right*s)));
      if(p.z<end)return -1;
      start.copyFrom(p);
      return 0;
    },
  };
}
