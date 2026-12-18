import {siteConfig} from "./config";
import type {Comment} from "./comment-actions";

// This bit controls the button only. The DELETE query enforces ownership.
export function commentView(rows:Comment[],viewer?:string|null){
  return rows.map(row=>({...row,canDelete:viewer===row.username||viewer===siteConfig.author.githubUsername}));
}
