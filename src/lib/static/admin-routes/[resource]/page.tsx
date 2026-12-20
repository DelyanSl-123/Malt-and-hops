import { notFound } from "next/navigation";
import { RESOURCES, isResourceKey } from "@/lib/admin/resources";
import { StaticResourceList } from "@/components/static/admin/pages";

/** One page per section (beers, events, …), written at build time. */
export function generateStaticParams() {
  return Object.keys(RESOURCES).map((resource) => ({ resource }));
}

export default async function ResourceListPage({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  if (!isResourceKey(resource)) notFound();
  return <StaticResourceList resource={resource} />;
}
