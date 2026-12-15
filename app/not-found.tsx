import Link from "next/link";
import type { Metadata } from "next";
import { siteConfig } from "@/lib/config";

export const metadata: Metadata = {
  title: siteConfig.notFound.heading,
};

export default function NotFound() {
  return (
    <section className="max-w-[70ch] mx-auto py-12 px-4">
      <h1 className="mt-0 text-3xl font-semibold">{siteConfig.notFound.heading}</h1>
      <p>{siteConfig.notFound.body}</p>
      <div className="flex gap-6">
        <Link href="/">{siteConfig.notFound.backLabel}</Link>
        <Link href="/projects">Projects</Link>
      </div>
    </section>
  );
}
