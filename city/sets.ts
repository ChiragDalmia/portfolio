import type { Set3 } from "./story.ts";

// What the crew builds for a scene and takes away again. Only what stands in the way is here. The look of each one is in stage.ts.
export const sets:Record<string,Set3>={
  // The roller door of Nana's garage. It hangs in the mouth, and `t` is how far up it is.
  shutter:{x:-262,z:392.2,y:1.2,yaw:Math.PI,blocks:[{kind:"wall",x:0,z:0,w:24,d:.4,yaw:0,base:0,top:7.4,rise:0}]},
};
