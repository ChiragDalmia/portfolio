import { siteConfig } from "@/lib/config";

export default function Loading() {
  return (
    <section aria-busy="true" aria-label="Loading comments">
      <div className="flex items-center justify-between h-10 mb-6">
        <h1 className="m-0 text-2xl font-semibold">{siteConfig.guestlog.metaTitle}</h1>
        <div className="h-10 w-20 rounded-full bg-muted" />
      </div>
      <h2 className="text-lg mb-1">{siteConfig.guestbook.commentsHeading}</h2>
      <ul className="divide-y divide-border motion-safe:animate-pulse" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex items-center gap-3 ml-0 py-5">
            <div className="size-10 rounded-full bg-muted" />
            <div className="flex-1 space-y-3">
              <div className="h-3 w-32 rounded bg-muted" />
              <div className="h-3 w-3/4 rounded bg-muted" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
