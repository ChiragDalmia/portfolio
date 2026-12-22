import type {Beat} from "../audio";
import type {Runtime} from "../runtime";

// Cabinet sounds and stick rumble. Both stay quiet when the city is muted.
export function beat(r:Runtime,kind:Beat){
  const win=kind==="win",bad=kind==="bad";
  r.sound?.beat(kind);
  if(!r.setting.reduced&&(win||bad))r.input.rumble(bad?.35:.12,bad?.2:.6,bad?120:260);
}
