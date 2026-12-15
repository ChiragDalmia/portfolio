"use client";

import { useEffect } from "react";
import Link from "next/link";
import { siteConfig } from "@/lib/config";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section role="alert" className="max-w-[70ch] mx-auto py-12 px-4">
      <h1 className="mt-0 text-3xl font-semibold">{siteConfig.errorPage.heading}</h1>
      <p>{siteConfig.errorPage.body}</p>
      <button type="button" className="px-4 py-2 mr-6" onClick={reset}>
        {siteConfig.errorPage.retryLabel}
      </button>
      <Link href="/">Back home</Link>
    </section>
  );
}
