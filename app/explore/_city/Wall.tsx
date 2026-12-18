import CommentList from "@/components/commentStuff/CommentList";
import CommentForm from "@/components/commentStuff/CommentForm";
import {useRouter} from "next/navigation";
import {useEffect,useState} from "react";
import {readWall} from "../wall";
import {rememberWall} from "@/components/commentStuff/returnToWall";
import type {Runtime} from "./runtime";
type Feed=Awaited<ReturnType<typeof readWall>>;

function Mural({feed}:{feed?:Feed}){
  return <div className="p-mural">
    <svg aria-hidden="true" viewBox="0 0 520 114" fill="none">
      <circle cx="421" cy="64" r="48" fill="#ffe981"/>
      <path d="M0 84 97 40l54 22L265 8l137 61 118-46v91H0" fill="#3c5593"/>
      <path d="M0 106 130 77l94 14 106-53 130 50 60-26v52H0" fill="#233865"/>
      <path d="M0 103h520m-520 6h520" stroke="#c3e3ec" strokeWidth="2"/>
      <path d="M19 92V65q0-11 11-11h218q21 0 29 38Z" fill="#e73939"/>
      <path d="M30 61h222l11 15H30Z" fill="#ffe195"/>
      <path d="M19 84h254" stroke="#fff6db" strokeWidth="5"/>
      {[62,98,134,170,206,242].map(x=><path key={x} d={"M"+x+" 61v15"} stroke="#622f43" strokeWidth="6"/>)}
      {[58,235].map(x=><circle key={x} cx={x} cy="94" r="8" fill="#182542"/>)}
      <path d="M108 53l31-19 23 13-12 6m-150-19h520" stroke="#202c55" strokeWidth="3"/>
    </svg>
    {!!feed?.tiles.length&&<div>{feed.tiles.map(t=><blockquote key={t.id} dir="auto"><p>{t.excerpt}</p><cite>{t.name}</cite></blockquote>)}</div>}
  </div>;
}
export default function Wall({r}:{r:Runtime}){
  const router=useRouter();
  const [feed,set]=useState<Feed>();
  const [busy,wait]=useState(true);
  const [leaving,leave]=useState(false);
  const [offline,fail]=useState(false);
  const [fallback,manual]=useState(false);
  const [refresh,retry]=useState(0);
  useEffect(()=>{
    const again=()=>retry(n=>n+1);
    window.addEventListener("guestlog:refresh",again);
    let stale=false;
    const frame=requestAnimationFrame(()=>{
      wait(true);
      void readWall().catch(()=>null).then(result=>{
        if(stale)return;
        wait(false);fail(!result);
        if(result)set(result);
      });
    });
    return ()=>{stale=true;cancelAnimationFrame(frame);window.removeEventListener("guestlog:refresh",again)};
  },[refresh]);
  async function openSite(){
    leave(true);
    r.checkpoint();
    await r.store.chain;
    if(r.disposed||r.panel?.page!=="wall")return;
    if(!r.store.lease||r.store.state!=="saved"||!rememberWall(r.flat)){manual(true);leave(false);return}
    router.push("/guestlog");
  }
  return <div className="p-stack p-wall">
    <Mural feed={feed}/>
    <div className="p-actions">
      <button className="p-main" disabled={leaving} onClick={()=>void openSite()}>{leaving?"Saving your spot…":feed?.signedIn?"Open Guestlog":"Open Guestlog to sign in"}</button>
      <button disabled={busy||leaving} onClick={()=>retry(n=>n+1)}>{offline?"Retry":"Refresh wall"}</button>
    </div>
    {fallback&&<div role="status"><p>This tab can’t save a return trip. Keep it open while visiting the Guestlog.</p><a href="/guestlog" target="_blank" rel="noopener noreferrer">Guestlog in a new tab ↗</a></div>}
    {busy?<p role="status">Loading public messages…</p>:offline&&<p role="alert">The wall is offline. Try again later or keep exploring.</p>}
    {feed?.signedIn&&<CommentForm contained copy={feed.copy}/>}
    {feed&&<CommentList contained comments={feed.comments} copy={feed.copy}/>}
    <button onClick={()=>r.dismiss()}>Return to my spot</button>
  </div>;
}
