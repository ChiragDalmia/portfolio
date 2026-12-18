import {commentView} from "@/lib/comment-view";
import { getComments } from "@/lib/comment-actions";
import { siteConfig } from "@/lib/config";
import CommentForm from "./CommentForm";
import CommentList from "./CommentList";

export default async function CommentSection({ username }: { username?: string | null }) {
  const comments = await getComments().catch(() => null);
  if (!comments) {
    return (
      <div role="alert">
        <p>Comments couldn’t load. Please try again.</p>
        <form action="/guestlog"><button className="px-4 py-2">Reload Guestlog</button></form>
      </div>
    );
  }

  return (
    <>
      <CommentList comments={commentView(comments,username)} copy={siteConfig.guestbook} />
      {username && <CommentForm copy={siteConfig.guestbook} />}
    </>
  );
}
