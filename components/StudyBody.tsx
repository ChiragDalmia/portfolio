import type { CaseStudy } from "@/lib/config";
import RichText from "./RichText";
import Section from "./Section";

// The canonical page and the on-demand city reader always show the same work.
export default function StudyBody({ study, stackHeading }: { study: CaseStudy; stackHeading: string }) {
  return (
    <>
      <p className="text-pretty text-lg">{study.summary}</p>

      <dl className="grid grid-cols-[fit-content(35%)_1fr] gap-x-5 gap-y-2 text-sm my-6">
        {study.facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="m-0">{value}</dd>
          </div>
        ))}
      </dl>

      <ul className="flex flex-wrap gap-x-5 gap-y-2 list-none p-0 text-sm font-medium">
        {study.links.map((link) => (
          <li key={link.href} className="m-0">
            <a href={link.href} target="_blank" rel="noopener noreferrer">
              {link.text}
            </a>
          </li>
        ))}
      </ul>

      {study.sections.map((section) => (
        <Section key={section.heading} title={section.heading}>
          {section.paragraphs?.map((paragraph, i) => (
            <p key={i}>
              <RichText content={paragraph} />
            </p>
          ))}
          {section.bullets && (
            <ul className="list-disc space-y-1">
              {section.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          )}
        </Section>
      ))}

      <Section title={stackHeading}>
        <p>{study.stack.join(" · ")}</p>
      </Section>
    </>
  );
}
