import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { siteConfig } from "@/lib/config";
import { breadcrumbs, pageMetadata, personRef } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import StudyBody from "@/components/StudyBody";

const { caseStudies, caseStudyPage } = siteConfig;
type Slug = keyof typeof caseStudies;

// Only slugs in the config exist; anything else is a real 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(caseStudies).map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const study = caseStudies[slug as Slug];
  if (!study) return {};
  return pageMetadata({
    title: `${study.metaTitle} | ${siteConfig.author.name}`,
    description: study.metaDescription,
    path: `/projects/${slug}`,
    type: "article",
    modifiedTime: study.updated,
  });
}

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

export default async function CaseStudyPage({ params }: Props) {
  const { slug } = await params;
  const study = caseStudies[slug as Slug];
  if (!study) notFound();
  const path = `/projects/${slug}`;
  const url = new URL(path, siteConfig.site.url).href;

  return (
    <article aria-labelledby="case-study" className="border-none wrap-anywhere">
      <JsonLd
        graph={[
          {
            "@type": "Article",
            "@id": `${url}#article`,
            headline: study.metaTitle,
            description: study.metaDescription,
            url,
            mainEntityOfPage: url,
            image: new URL("/opengraph-image.jpg", siteConfig.site.url).href,
            datePublished: study.published,
            dateModified: study.updated,
            author: personRef,
          },
          breadcrumbs([
            { name: "Home", path: "/" },
            { name: "Projects", path: "/projects" },
            { name: study.name, path },
          ]),
        ]}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/projects" prefetch={false}>Projects</Link> / <span aria-current="page">{study.name}</span>
      </nav>
      <h1 id="case-study" className="mt-4 text-3xl font-semibold tracking-tight text-balance">
        {study.name}
      </h1>
      <StudyBody study={study} stackHeading={caseStudyPage.stackHeading} />

      <footer className="pt-6 text-sm border-t border-border flex flex-wrap justify-between gap-4">
        <Link href="/projects" prefetch={false}>{caseStudyPage.backLabel}</Link>
        <span className="text-muted-foreground">
          {caseStudyPage.updatedLabel}{" "}
          <time dateTime={study.updated}>{formatDate(study.updated)}</time>
        </span>
      </footer>
    </article>
  );
}
