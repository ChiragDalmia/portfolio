import type {Runtime} from "../runtime";

type Beat="tap"|"move"|"good"|"bad"|"win"|"lose";
const songs:Record<Beat,[number,number,OscillatorType][]>={
  tap:[[330,0,"square"]],move:[[196,0,"triangle"],[247,.05,"triangle"]],
  good:[[523,0,"triangle"],[784,.08,"triangle"]],bad:[[165,0,"sawtooth"],[117,.1,"sawtooth"]],
  win:[[523,0,"square"],[659,.1,"square"],[784,.2,"square"],[1047,.32,"square"]],
  lose:[[330,0,"triangle"],[262,.16,"triangle"],[196,.34,"triangle"]],
};
// Cabinet speaker and stick rumble. Both stay quiet when the city is muted.
export function beat(r:Runtime,kind:Beat){
  const win=kind==="win",bad=kind==="bad";
  if(r.active)for(const [hz,delay,type] of songs[kind])r.sound?.note(hz,win?.22:.1,type==="triangle"?.12:.045,"ui",type,delay);
  if(!r.setting.reduced&&(win||bad))r.input.rumble(bad?.35:.12,bad?.2:.6,bad?120:260);
}
