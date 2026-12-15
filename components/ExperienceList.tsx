import Link from "next/link";
import type { ExperienceItem } from "@/lib/config";

export default function ExperienceList({ items }: { items: ExperienceItem[] }) {
  return (
    <ul className="space-y-3">
      {items.map((experience) => (
        <ExperienceEntry key={experience.linkText} {...experience} />
      ))}
    </ul>
  );
}

function ExperienceEntry({
  dateRange,
  prefix,
  linkText,
  suffix,
  url,
  description,
  highlights,
  caseStudy,
}: ExperienceItem) {
  return (
    <li className="ml-0">
      <div className="flex items-baseline justify-between gap-4">
        <span>
          {prefix}
          {url ? <a href={url}>{linkText}</a> : linkText}
          {suffix}
          {caseStudy && (
            <>
              {" "}
              <Link
                href={`/projects/${caseStudy}`}
                prefetch={false}
                className="text-xs text-muted-foreground whitespace-nowrap"
              >
                (case study)
              </Link>
            </>
          )}
        </span>
        {dateRange && (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {dateRange}
          </span>
        )}
      </div>
      {description && <p className="mb-0">{description}</p>}
      {highlights && (
        <ul className="list-disc mt-1 mb-0 space-y-1">
          {highlights.map((highlight) => (
            <li key={highlight}>{highlight}</li>
          ))}
        </ul>
      )}
    </li>
  );
}
