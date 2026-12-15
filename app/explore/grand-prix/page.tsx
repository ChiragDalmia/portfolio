import { pageMetadata } from "@/lib/seo";
import GrandPrix from "./GrandPrix";

export const metadata = pageMetadata({
  title: "Grand Prix | Chirag Dalmia",
  description: "Race a cartoon open-wheeler through three fictional circuits. Qualify, battle five rivals and replay the finish.",
  path: "/explore/grand-prix",
});

export default function Page() {
  return <GrandPrix />;
}
