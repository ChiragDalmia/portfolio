"use server";

import {auth} from "@/lib/auth";
import {getComments} from "@/lib/comment-actions";
import {siteConfig} from "@/lib/config";
import {commentView} from "@/lib/comment-view";

// Only the public list is cached. The action resolves the viewer for this
// request and never returns an auth token or a session to the city.
export async function readWall(){
  const [session,comments]=await Promise.all([
    auth().catch(()=>null),
    process.env.POSTGRES_URL?getComments().catch(()=>null):null,
  ]);
  const username=session?.user?.username;
  if(!comments)return null;
  return {
    signedIn:!!username,
    tiles:comments.slice(0,3).map(({id,name,username,content})=>({
      id,name:(name||username).slice(0,40),excerpt:Array.from(content).slice(0,65).join("")+(Array.from(content).length>65?"…":""),
    })),
    copy:siteConfig.guestbook,
    comments:commentView(comments,username),
  };
}
