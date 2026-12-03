import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OceanView } from "@/components/ocean-view";
import { PageHeading } from "@/components/page-heading";
import { stationHeading } from "@/lib/page-copy";
import { pageMetadata, SITE_TITLE, stationDescription, stationTitle } from "@/lib/site";
import { DEFAULT_STATION, slug, STATIONS, stationBySlug, stationPath } from "@/lib/stations";

export const dynamicParams = false;

export function generateStaticParams() {
  // The default station is the home page; its name redirects there.
  return STATIONS.filter((s) => s !== DEFAULT_STATION).map((s) => ({ station: slug(s) }));
}

export async function generateMetadata({ params }: PageProps<"/[station]">): Promise<Metadata> {
  const station = stationBySlug((await params).station);
  if (!station) return { title: SITE_TITLE };
  return pageMetadata({
    title: stationTitle(station),
    description: stationDescription(station),
    path: stationPath(station),
  });
}

export default async function StationPage({ params }: PageProps<"/[station]">) {
  const station = stationBySlug((await params).station);
  if (!station || station === DEFAULT_STATION) notFound();
  return (
    <>
      <PageHeading heading={stationHeading(station)} />
      <OceanView station={station} />
    </>
  );
}
