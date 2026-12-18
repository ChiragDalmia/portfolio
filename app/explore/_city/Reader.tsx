import {useEffect,useState} from "react";
import StudyBody from "@/components/StudyBody";
import LikeButton from "@/components/LikeButton";
import type { Article,Work } from "../../../city/content";
import { payload } from "../../../city/transport";
import type { Runtime } from "./runtime";

export function Links({work:w,preview=false}:{work:Work;preview?:boolean}){
  return <div className="p-actions">
    {w.page&&<a href={w.page} target="_blank" rel="noopener noreferrer">Open article ↗</a>}
    {w.url&&w.url!==w.source&&<a href={w.url} target="_blank" rel="noopener noreferrer">Visit site ↗</a>}
    {w.source&&<a href={w.source} target="_blank" rel="noopener noreferrer">Source ↗</a>}
    {!preview&&w.likeKey&&<LikeButton slug={w.likeKey} label={w.title}/>}
  </div>;
}
export default function Reader({r,id}:{r:Runtime;id:string}){
  const [article,set]=useState<Article>(),[failed,error]=useState(false),[count,retry]=useState(0);
  const w=r.atlas.work.find(v=>v.id===id)!;
  useEffect(()=>{
    const abort=new AbortController();
    payload<Article>(r.stream.manifest.articles[id],abort.signal).then(data=>{
      if(data.id!==id)throw new Error("Article mismatch");
      if(!abort.signal.aborted)set(data);
    }).catch(()=>{if(!abort.signal.aborted)error(true)});
    return ()=>abort.abort();
  },[id,count,r]);
  return <article className="p-reader">
    <div className="p-byline"><span>{w.experience?"Experience":"Project"} · Chirag Dalmia</span>
      {article?.study&&<span>Published {article.study.published} · {article.labels.updatedLabel} {article.study.updated}</span>}</div>
    <Links work={w} preview={!!r.editor}/>
    {failed?<div role="alert"><p>{w.description}</p><p>Couldn’t open the full text. Your position is saved.</p><button onClick={()=>{error(false);retry(x=>x+1)}}>Retry</button></div>:
     !article?<p role="status">Opening the write-up…</p>:<>
       {article.dates&&<p><strong>{article.dates}</strong> · {article.role}</p>}
       {article.study?<StudyBody study={article.study} stackHeading={article.labels.stackHeading}/>:<p>{article.description}</p>}
       {article.highlights?.length?<ul>{article.highlights.map(h=><li key={h}>{h}</li>)}</ul>:null}
     </>}
    <div className="p-actions"><button className="p-main" onClick={()=>r.dismiss()}>Return to my spot</button><button onClick={()=>r.open("map",id)}>Find on map</button></div>
  </article>;
}
