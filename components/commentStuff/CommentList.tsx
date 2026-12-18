import Image from "next/image";
import LikeButton from "@/components/LikeButton";
import type { Comment } from "@/lib/comment-actions";
import type { siteConfig } from "@/lib/config";
import DeleteComment from "./DeleteComment";
import TimeAgo from "./TimeAgo";

type Props = { comments: (Comment & {canDelete:boolean})[]; copy:typeof siteConfig.guestbook; contained?:boolean };

export default function CommentList({ comments,copy,contained=false }: Props) {
  return (
    <>
      {contained?<h3>{copy.commentsHeading}</h3>:<h2 className="text-lg mb-1">{copy.commentsHeading}</h2>}
      {!comments.length && <p className="text-sm">{copy.emptyState}</p>}
      <ul className="divide-y divide-border">
        {comments.map(({ id, username, name, avatar_url, content, created_at,canDelete }) => (
          <li key={id} className="flex items-start gap-3 group py-5 ml-0">
            <div className="size-10 rounded-full overflow-hidden shrink-0 bg-muted grid place-items-center" aria-hidden="true">
              {avatar_url && /^https:\/\/avatars\.githubusercontent\.com\//i.test(avatar_url) ? (
                <Image src={avatar_url} alt="" width={40} height={40} className="object-cover" />
              ) : (
                (name || username).charAt(0).toUpperCase()
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <a href={`https://github.com/${username}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold truncate">
                  {name || username}
                </a>
                <time dateTime={created_at} className="text-xs text-muted-foreground shrink-0" suppressHydrationWarning>
                  <TimeAgo timestamp={created_at} />
                </time>
                <LikeButton slug={`comment:${id}`} label={`${name || username}’s comment`} className="ml-auto" />
                {canDelete && (
                  <DeleteComment commentId={id} />
                )}
              </div>
              <p className="text-sm wrap-anywhere whitespace-pre-wrap mt-1 mb-0">{content}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
