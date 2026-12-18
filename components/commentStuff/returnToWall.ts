// This tab can ask the branded Guestlog to return to precisely one screen.
// No callback URL, player position, credentials or user information travels.
const key="port510:return";
const lifetime=15*60*1000;
type Reference={until:number;id:string;flat:boolean};

export function rememberWall(flat:boolean){
  try{
    const id=crypto.randomUUID();
    sessionStorage.setItem(key,JSON.stringify({until:Date.now()+lifetime,id,flat}));
    return true;
  }catch{return false}
}
export function wallReference():Reference|undefined{
  try{
    const ref:Reference=JSON.parse(sessionStorage.getItem(key)??"null");
    const now=Date.now();
    if(ref&&Number.isSafeInteger(ref.until)&&ref.until>now&&ref.until<=now+lifetime&&
      typeof ref.flat==="boolean"&&typeof ref.id==="string"&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/.test(ref.id))return ref;
    sessionStorage.removeItem(key);
  }catch{}
}
export const backToWall=(id:string)=>"/explore#return/"+id;
export function returnToWall(){
  const ref=wallReference();
  if(!ref||backToWall(ref.id)!==location.pathname+location.hash)return;
  sessionStorage.removeItem(key);
  history.replaceState(history.state,"","/explore");
  return {flat:ref.flat,wall:true,resume:true};
}
