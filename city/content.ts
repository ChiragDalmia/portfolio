import { siteConfig, type CaseStudy, type ExperienceItem, type Project } from "../lib/config.ts";

export type Work = {
  id: string;
  title: string;
  description: string;
  role?: string;
  page?: string;
  source?: string;
  url?: string;
  likeKey?: string;
  technologies: string[];
  experience?: boolean;
};
export type Article = Work & {
  study?: CaseStudy;
  dates?: string;
  highlights?: string[];
  labels: typeof siteConfig.caseStudyPage;
};

const studies: Record<string, CaseStudy> = siteConfig.caseStudies;
const projects: Project[] = [...siteConfig.projects.personal, ...siteConfig.projects.hackathon];

// Imported by the compiler and Server Components only. Keep biographical data
// and long prose out of the renderer, the launch module and the world files.
export function entries(items: (Project | ExperienceItem)[] = [...projects, ...siteConfig.home.experience]) {
  return items.map((item): Work => {
    const study = item.caseStudy && studies[item.caseStudy];
    const common = {
      id: item.id,
      page: item.caseStudy ? "/projects/" + item.caseStudy : undefined,
      description: item.description ?? "",
      technologies: study ? study.stack : [],
      url: item.url,
    };
    if ("name" in item) return {
      ...common, title: item.name, source: item.githubUrl,
      likeKey: "project:" + item.likeKey,
      role: study ? study.facts.find(([key]) => key === "Role")?.[1] : undefined,
    };
    return {
      ...common, title: item.linkText, experience: true,
      role: [item.prefix, item.linkText, item.suffix].join("").trim(),
    };
  });
}

export function article(entry: Work): Article {
  const experience = siteConfig.home.experience.find(e => e.id === entry.id);
  return {
    ...entry, study: entry.page ? studies[entry.page.split("/").at(-1)!] : undefined,
    dates: experience?.dateRange, highlights: experience?.highlights, labels: siteConfig.caseStudyPage,
  };
}

export const profile = {
  author: { name: siteConfig.author.name, role: siteConfig.author.role, worksFor: siteConfig.author.worksFor },
  intro: siteConfig.home.intro, social: siteConfig.social,
  timeline: siteConfig.home.experience,
};
export type Profile = typeof profile;
