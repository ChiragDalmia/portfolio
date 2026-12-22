"use client";

import Image from "next/image";
import ExploreLink from "@/components/ExploreLink";
import { chunk } from "../chunk";
import { useProgress } from "../game";
import poster from "../art/pit-wall.webp";
import type { GameHost } from "../host";
import { rounds, validSeason, type Season } from "./strategy";
import "./pit-wall.css";

const fresh: Season = [[]];
const campaigns = (save: Season) => validSeason(save), stints = rounds.map((_, i) => (save: Season) => validSeason(save, i));
const Desk = chunk(() => import("./Desk"));

export default function PitWall({ host }: { host?: GameHost } = {}) {
  const practice = host?.practice !== undefined;
  const campaign = useProgress("pit-wall:1", fresh, practice ? stints[host.practice!] : campaigns, practice || host?.isolated);
  const Surface = host ? "section" : "main";
  return (
    <Surface className="pit-wall">
      {!host && <div className="overture">
        <Image src={poster} alt="" fill placeholder="blur" sizes="(orientation: portrait) 100vh, 100vw" loading="eager" fetchPriority="high" />
        <h1>Pit Wall</h1>
        <ExploreLink href="/explore">Explore</ExploreLink>
      </div>}
      {campaign.progress && <Desk host={host} campaign={{ ...campaign, progress: campaign.progress }} />}
    </Surface>
  );
}
