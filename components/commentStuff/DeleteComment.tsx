"use client";

import { useActionState } from "react";
import { deleteComment,type CommentActionState } from "@/lib/comment-actions";

export default function DeleteComment({ commentId }: { commentId: string }) {
  const [state, action, pending] = useActionState(async(previous:CommentActionState,data:FormData)=>{
    try{
      const result=await deleteComment(previous,data);
      if(result.success)window.dispatchEvent(new Event("guestlog:refresh"));
      return result;
    }catch{
      return {error:"Couldn’t confirm deletion. Refresh and check this message."};
    }
  }, {});
  return (
    <form
      action={action}
      className="relative"
      onSubmit={(event) => {
        if (!confirm("Delete this comment? This can't be undone.")) event.preventDefault();
      }}
    >
      <input type="hidden" name="commentId" value={commentId} />
      <button
        disabled={pending}
        className="text-red-700 dark:text-red-400 size-8 grid place-items-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 disabled:opacity-50 bg-transparent"
        aria-label={pending ? "Deleting comment" : "Delete comment"}
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6h18m-16 0v14q0 2 2 2h10q2 0 2-2V6m-11 0V4q0-2 2-2h4q2 0 2 2v2m-6 4v8m4-8v8" />
        </svg>
      </button>
      {state.error && <p role="alert" className="absolute right-0 w-48 z-10 bg-background p-2 text-sm">{state.error}</p>}
    </form>
  );
}
