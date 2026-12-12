import type { AssetContainer } from "@babylonjs/core/assetContainer";
import type { Scene } from "@babylonjs/core/scene";
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { Skeleton } from "@babylonjs/core/Bones/skeleton";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import {loadHqRuntimeGlb} from "./hqHeroRuntimeGlb.ts";
import "@babylonjs/loaders/glTF/2.0";

export type HqHeroBody = "female" | "male";
export interface HqHeroAsset {
  readonly body: HqHeroBody;
  readonly url: string;
  readonly clipIds: readonly string[];
}
export interface HqHeroActor {
  readonly name: string;
  readonly body: HqHeroBody;
  readonly anchor: TransformNode;
  /** Optional physical presentation offset, independent of the committed anchor. */
  readonly placementRoot: TransformNode;
  /** Child transform for presentation scale and in-place root compensation. */
  readonly visualRoot: TransformNode;
  readonly skeleton: Skeleton;
  readonly mesh: AbstractMesh;
  readonly groups: ReadonlyMap<string, AnimationGroup>;
  dispose(): void;
}

function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function instantiate(scene: Scene, container: AssetContainer, asset: HqHeroAsset,
  name: string, onDispose: () => void): HqHeroActor {
  const instance = container.instantiateModelsToScene(n => name + ":" + n, false,
    { doNotInstantiate: true });
  const anchor = new TransformNode(name + ":anchor", scene);
  const placementRoot = new TransformNode(name + ":placement", scene);
  placementRoot.parent = anchor;
  const visualRoot = new TransformNode(name + ":visual", scene);
  visualRoot.parent = placementRoot;
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    instance.dispose();
    anchor.dispose();
    onDispose();
  };
  try {
    for (const node of instance.rootNodes) node.parent = visualRoot;
    invariant(instance.skeletons.length === 1 && instance.skeletons[0].bones.length === 65,
      name + ": unexpected skeleton");
    const skeleton = instance.skeletons[0];
    const meshes = anchor.getChildMeshes().filter(mesh => mesh.skeleton === skeleton);
    invariant(meshes.length === 1, name + ": missing independently skinned mesh");
    invariant(instance.animationGroups.length === asset.clipIds.length, name + ": animation count");
    const groups = new Map<string, AnimationGroup>();
    // Clone order is verified by immutable animation data and independent targets,
    // not by Babylon's generated display names.
    for (const [index, original] of container.animationGroups.entries()) {
      const clone = instance.animationGroups[index];
      invariant(/^(female|male)-\d{3}$/.test(original.name) && !groups.has(original.name),
        name + ": invalid source ID " + original.name);
      invariant(clone.targetedAnimations.length === original.targetedAnimations.length,
        name + ": clone track count mismatch " + original.name);
      for (const [i, track] of original.targetedAnimations.entries()) {
        const copied = clone.targetedAnimations[i];
        invariant(copied.animation === track.animation && copied.target !== track.target &&
          copied.target.name === name + ":" + track.target.name,
          name + ": invalid clone track provenance " + original.name + " at " + i);
      }
      clone.name = name + ":" + original.name;
      groups.set(original.name, clone);
    }
    for (const id of asset.clipIds) invariant(groups.has(id), name + ": missing canonical ID " + id);
    return {name, body: asset.body, anchor, placementRoot, visualRoot, skeleton, mesh: meshes[0], groups, dispose};
  } catch (error) {
    dispose();
    throw error;
  }
}

/** Explicit scene lifetime; one container per URL, separate bones and animation
 * groups per actor. No gameplay, default asset URL, or production cutover.
 * Callers own world positions and must not mutate shared animation key data. */
export class HqHeroSceneAssets {
  private readonly templates = new Map<string, Promise<AssetContainer>>();
  private readonly loaded = new Set<AssetContainer>();
  private readonly actors = new Map<string, HqHeroActor>();
  private readonly pending = new Set<string>();
  private closed = false;

  constructor(private readonly scene: Scene,private readonly reuseBytes=false) {
    scene.onDisposeObservable.addOnce(() => this.dispose());
  }

  private template(url: string): Promise<AssetContainer> {
    const existing = this.templates.get(url);
    if (existing) return existing;
    const task = loadHqRuntimeGlb(url, this.scene,this.reuseBytes).then(container => {
      if (this.closed) {
        container.dispose();
        throw new Error("HQ hero scene closed during asset load");
      }
      this.loaded.add(container);
      return container;
    }).catch(error => {
      this.templates.delete(url);
      throw error;
    });
    this.templates.set(url, task);
    return task;
  }

  async prepare(asset:HqHeroAsset):Promise<void>{
    invariant(!this.closed,"HQ hero scene closed");
    const container=await this.template(asset.url);
    invariant(!this.closed&&container.animationGroups.length===asset.clipIds.length,"HQ hero source clip inventory");
  }

  /** Reject on load, validation, cancellation or scene-close failure.
   * No partially constructed actor is published. Failed requests may retry. */
  async createActor(asset: HqHeroAsset, name: string, signal?: AbortSignal): Promise<HqHeroActor> {
    invariant(!this.closed && !signal?.aborted, "HQ hero creation cancelled");
    invariant(name.length > 0 && !this.actors.has(name) && !this.pending.has(name),
      "Duplicate HQ hero actor name: " + name);
    const clipIds = [...asset.clipIds];
    const spec = {...asset, clipIds};
    invariant(clipIds.length > 0 && new Set(clipIds).size === clipIds.length &&
      clipIds.every(id => /^(female|male)-\d{3}$/.test(id)), "Invalid HQ hero clip inventory");
    this.pending.add(name);
    try {
      const container = await this.template(spec.url);
      invariant(!this.closed && !signal?.aborted, "HQ hero creation cancelled");
      invariant(container.animationGroups.length === clipIds.length, "HQ hero source group count");
      const actor = instantiate(this.scene, container, spec, name, () => this.actors.delete(name));
      this.actors.set(name, actor);
      return actor;
    } finally {
      this.pending.delete(name);
    }
  }

  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    for (const actor of this.actors.values()) actor.dispose();
    this.actors.clear();
    for (const container of this.loaded) container.dispose();
    this.loaded.clear();
    this.templates.clear();
  }
}
