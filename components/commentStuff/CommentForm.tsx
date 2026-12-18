"use client";

import { useActionState, useState } from "react";
import { addComment, type CommentActionState } from "@/lib/comment-actions";
import type { siteConfig } from "@/lib/config";

export default function CommentForm({ copy,contained=false }: { copy: typeof siteConfig.guestbook;contained?:boolean }) {
  const [text, setText] = useState("");
  const [state, action, pending] = useActionState(
    async (previous: CommentActionState, data: FormData) => {
      try {
        const result = await addComment(previous, data);
        if (result.success) {
          setText("");
          if(contained)window.dispatchEvent(new Event("guestlog:refresh"));
        }
        return result;
      } catch {
        return {error:"Couldn’t confirm your post. Check the latest messages before trying again."};
      }
    },
    {}
  );

  return (
    <>
      {!contained&&<div className="h-32" aria-hidden="true" />}
      <form
        id="comment-form"
        action={action}
        className={contained?"p-compose":"fixed bottom-0 left-0 w-full bg-background/95 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]"}
      >
        <div role="status" className="text-sm mb-2 text-center">
          {state.error || (state.success && !text && "Comment posted.")}
        </div>
        <div className="relative w-full max-w-lg h-12 bg-muted rounded-full mx-auto">
          <input
            name="content"
            aria-label="Comment"
            className="w-full h-full rounded-full px-4 pr-28"
            placeholder={copy.inputPlaceholder}
            maxLength={500}
            value={text}
            onChange={(event) => setText(event.target.value)}
            readOnly={pending}
            autoComplete="off"
            required
          />
          <button className="absolute right-1 top-1 h-10 px-4 text-sm disabled:opacity-60" disabled={pending || !text.trim()}>
            {pending ? copy.postingLabel : copy.postLabel}
          </button>
        </div>
      </form>
    </>
  );
}
