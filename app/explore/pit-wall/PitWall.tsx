"use client";

import Image from "next/image";
import ExploreLink from "@/components/ExploreLink";
import { chunk } from "../chunk";
import { useProgress } from "../game";
import poster from "../art/pit-wall.webp";
import { validSeason, type Season } from "./strategy";
import "./pit-wall.css";

const fresh: Season = [[]];
const valid = (save: Season) => validSeason(save);
const Desk = chunk(() => import("./Desk"));

export default function PitWall() {
  const campaign = useProgress("pit-wall:1", fresh, valid);
  return (
    <main className="pit-wall">
      <div className="overture">
        <Image src={poster} alt="" fill placeholder="blur" sizes="(orientation: portrait) 100vh, 100vw" loading="eager" fetchPriority="high" />
        <h1>Pit Wall</h1>
        <ExploreLink href="/explore">Explore</ExploreLink>
      </div>
      {campaign.progress && <Desk campaign={{ ...campaign, progress: campaign.progress }} />}
    </main>
  );
}
