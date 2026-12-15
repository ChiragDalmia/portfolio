import { pageMetadata } from "@/lib/seo";
import PitWall from "./PitWall";

export const metadata = pageMetadata({
  title: "Pit Wall | Chirag Dalmia",
  description: "Play a three-round racing strategy campaign. Follow live timing, read the weather and decide when to pit.",
  path: "/explore/pit-wall",
});

export default function Page() {
  return <PitWall />;
}
