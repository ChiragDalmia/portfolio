import * as T from "three";
import type { Town } from "../../../city/town";
import type { Caster } from "./daylight";
import type { Scene } from "./scene";

// What the film crew builds, as the camera sees it. Each set in city/sets.ts has its picture here, made once and shown while it stands.
export class Stage {
  scene:Scene;group=new T.Group();casters:Caster[]=[];
  constructor(scene:Scene){this.scene=scene;scene.scene.add(this.group)}
  update(...now:[town:Town,dt:number,time:number,calm:boolean]){void now}
  dispose(){this.group.removeFromParent()}
}
