import { siteConfig,type CaseStudy,type ExperienceItem,type Project } from "../lib/config.ts";

export type Hut={id:string;title:string;text:string;facts:[string,string][];points?:string[];stack?:string[];links:{text:string;href:string}[]};
const studies:Record<string,CaseStudy>=siteConfig.caseStudies,{home,projects,projectsPage}=siteConfig;
const study=(key?:string)=>key?[{text:"Read the case study",href:"/projects/"+key}]:[];

function built(p:Project):Hut{
  const s=p.caseStudy?studies[p.caseStudy]:undefined,source=p.githubUrl?[{text:"Source on GitHub",href:p.githubUrl}]:[];
  return {id:p.id,title:p.name,text:s?.summary??p.description,facts:s?.facts??[],stack:s?.stack,
    links:[...study(p.caseStudy),...s?.links??(p.url===p.githubUrl?source:[{text:"Visit the site",href:p.url},...source])]};
}
function worked(e:ExperienceItem):Hut{
  // The city has its own school, with its own opinions.
  if(e.id==="wkt")return {id:e.id,title:"Safe Enough",text:"The city's training school. Sort eight drums by their hazard labels, thread a car through the cones, or put a course together in the right order.",facts:[],links:[]};
  return {id:e.id,title:e.linkText,text:e.description??"",points:e.highlights,
    facts:[["Role",[e.prefix,e.linkText,e.suffix].join("").trim()],...e.dateRange?[["When",e.dateRange] as [string,string]]:[]],
    links:[...study(e.caseStudy),...e.url?[{text:"Visit the site",href:e.url}]:[]]};
}
// One hut on the boardwalk each, in this order.
export const rows=[
  {name:projectsPage.personalHeading as string,huts:projects.personal.map(built)},
  {name:projectsPage.hackathonHeading as string,huts:projects.hackathon.map(built)},
  {name:home.experienceHeading as string,huts:home.experience.map(worked)},
];
export const works=rows.flatMap(r=>r.huts.map(({id,title})=>({id,title})));
