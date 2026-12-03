import { OceanView } from "@/components/ocean-view";
import { PageHeading } from "@/components/page-heading";
import { homeHeading, pageMetadata, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";
import { DEFAULT_STATION } from "@/lib/stations";

export const metadata = pageMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" });

export default function Home() {
  return (
    <>
      <PageHeading heading={homeHeading()} />
      <OceanView station={DEFAULT_STATION} />
    </>
  );
}
