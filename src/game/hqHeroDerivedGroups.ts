import {AnimationGroup} from "@babylonjs/core/Animations/animationGroup";
import type {HqHeroActor} from "./hqHeroSceneAssets.ts";
import {hqMotionRecipe,hqRecipeSourceFrame,hqMotionUpperTrack} from "./hqHeroDerivedMotion.ts";

/** Actor-local lazy construction. Only small key arrays are copied; original
 * GLB animation keys, shared templates and source clip IDs stay untouched.
 * Generate at fixed normalized phases, not from whatever last rendered. */
export function createHqDerivedGroup(actor:HqHeroActor,id:string):AnimationGroup|null{
  const recipe=hqMotionRecipe(id);if(!recipe)return null;
  const source=actor.groups.get(recipe.source),upper=recipe.upper?actor.groups.get(recipe.upper.source):undefined;
  if(!source||recipe.upper&&!upper)throw Error("Missing derived motion source "+id);
  const group=new AnimationGroup(actor.name+":"+id,actor.anchor.getScene());
  try{
    const upperTracks=new Map(upper?.targetedAnimations.map(t=>[t.target.name+"|"+t.animation.targetProperty,t])??[]);
    const fps=30,count=Math.ceil(recipe.seconds*fps);
    for(const t of source.targetedAnimations){
      const alternate=recipe.upper&&hqMotionUpperTrack(t.target.name)?upperTracks.get(t.target.name+"|"+t.animation.targetProperty):undefined;
      const selected=alternate??t,origin=alternate?upper!:source,frames=alternate?recipe.upper!.frames:recipe.frames;
      const anim=selected.animation.clone();
      anim.framePerSecond=fps;
      // Original audited tracks are linear. Babylon evaluates their actual
      // typed values (quaternion/vector/scalar) at source frame fractions.
      anim.setKeys(Array.from({length:count+1},(_,i)=>{
        const value=selected.animation.evaluate(origin.from+(origin.to-origin.from)*hqRecipeSourceFrame(frames,i/count));
        return {frame:i,value:value&&typeof value.clone==="function"?value.clone():value};
      }));
      group.addTargetedAnimation(anim,t.target);
    }
    if(!group.targetedAnimations.length||group.to<=group.from)throw Error("Empty derived group "+id);
    return group;
  }catch(error){group.dispose();throw error;}
}
