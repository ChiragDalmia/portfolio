import ReturnLink from "@/components/commentStuff/ReturnLink";
import { AuthStatus } from "@/components/authentication/AuthStatus";
import CommentSection from "@/components/commentStuff/CommentSection";
import { auth } from "@/lib/auth";
import { siteConfig } from "@/lib/config";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: `${siteConfig.guestlog.metaTitle} | ${siteConfig.author.name}`,
  description: siteConfig.guestlog.metaDescription,
  path: "/guestlog",
});

export default async function Guestlog({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [session, { error }] = await Promise.all([auth(), searchParams]);
  const { guestbook, guestlog } = siteConfig;
  return (
    <section>
      <div className="flex items-center justify-between gap-4 mb-6">
        <h1 className="m-0 text-2xl font-semibold">{guestlog.metaTitle}</h1>
        <AuthStatus
          signedIn={!!session?.user}
          label={session?.user ? guestbook.signOutLabel : guestbook.signInLabel}
        />
      </div>
      <ReturnLink/>
      {error && <p role="alert">{guestbook.signInError}</p>}
      <CommentSection username={session?.user?.username} />
    </section>
  );
}
