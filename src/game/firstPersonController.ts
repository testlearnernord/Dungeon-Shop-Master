import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import "@babylonjs/core/Collisions/collisionCoordinator";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Scene } from "@babylonjs/core/scene";
import {installCellarStairTraversal} from "./cellarStairTraversal.ts";

export function createFirstPersonCamera(canvas: HTMLCanvasElement, scene: Scene): UniversalCamera {
  const camera = new UniversalCamera("player-camera", new Vector3(0, 1.7, -4.6), scene);
  camera.setTarget(new Vector3(0, 1.7, 0));
  // Keep the near clipping plane inside the camera collision ellipsoid.
  // The default near clip can expose the void when leaning into rock seams.
  camera.minZ = 0.04;
  camera.attachControl(canvas, true);
  const walkSpeed = 0.28;
  const sprintSpeed = 0.52;
  const shiftsHeld = new Set<string>();
  camera.speed = walkSpeed;
  window.addEventListener("keydown", event => {
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
      shiftsHeld.add(event.code);
      camera.speed = sprintSpeed;
    }
  });
  window.addEventListener("keyup", event => {
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
      shiftsHeld.delete(event.code);
      camera.speed = shiftsHeld.size ? sprintSpeed : walkSpeed;
    }
  });
  window.addEventListener("blur", () => {
    shiftsHeld.clear();
    camera.speed = walkSpeed;
  });
  camera.inertia = 0.72;
  camera.angularSensibility = 2700;
  camera.keysUp.push(87);
  camera.keysDown.push(83);
  camera.keysLeft.push(65);
  camera.keysRight.push(68);
  camera.checkCollisions = true;
  camera.applyGravity = true;
  camera.ellipsoid = new Vector3(0.35, 0.85, 0.35);
  scene.gravity = new Vector3(0, -0.22, 0);
  installCellarStairTraversal(camera,scene);
  return camera;
}

/** The shop scene is not rendered during a walk beyond the seal. Run its
 * attached controller once per frame, sending the step to the visible room.
 * That room owns its bounds. Keep the physical player parked at the door. */
export function walkThroughThreshold(player:UniversalCamera,view:UniversalCamera,translate=true,reverse=false){
  const {x,y,z}=player.position;
  const collisions=player.checkCollisions;
  try{
    player.checkCollisions=false;
    player.update();
    view.rotation.copyFrom(player.rotation);
    if(reverse)view.rotation.y+=Math.PI;
    if(!translate)return; // Combat movement belongs to the controlled actor.
    // A long shader warmup can produce a multi-metre first step. Keep
    // discrete doorway and pillar checks within one collision radius.
    const dx=player.position.x-x,dz=player.position.z-z;
    const scale=(reverse?-1:1)*player.ellipsoid.x/Math.max(player.ellipsoid.x,Math.hypot(dx,dz));
    view.position.x+=dx*scale;
    view.position.z+=dz*scale;
  }finally{
    player.position.set(x,y,z);
    player.checkCollisions=collisions;
  }
}
