import Link from "next/link";
import type { Project } from "@/lib/config";
import LikeButton from "@/components/LikeButton";

export default function ProjectList({ projects }: { projects: Project[] }) {
  if (!projects.length) return <p>No projects in this collection yet.</p>;
  return (
    <ul className="space-y-1">
      {projects.map((project) => (
        <ProjectEntry key={project.name} {...project} />
      ))}
    </ul>
  );
}

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

function ProjectEntry({ name, likeKey, url, githubUrl, description, caseStudy }: Project) {
  const showSource = githubUrl && githubUrl !== url;
  return (
    <li className="project">
      {/* With a case study the name links to it, and the live demo moves to
          its own small link; otherwise the name links straight to the demo. */}
      {caseStudy ? (
        <Link href={`/projects/${caseStudy}`} prefetch={false}>{name}</Link>
      ) : (
        <a href={url} {...external}>
          {name}
        </a>
      )}
      {description && <> - {description}</>}
      {caseStudy && url !== githubUrl && (
        <>
          {" "}
          <a href={url} {...external} className="source" aria-label={`Live demo of ${name}`}>
            (Live)
          </a>
        </>
      )}
      {(showSource || (caseStudy && githubUrl)) && (
        <>
          {" "}
          <a href={githubUrl} {...external} className="source" aria-label={`${name} on GitHub`}>
            (Github)
          </a>
        </>
      )}
      {/* Hidden until hover on pointer devices, but always visible once
          liked, when keyboard-focused, and on touch screens (no hover). */}
      <LikeButton slug={`project:${likeKey}`} label={name} />
    </li>
  );
}
