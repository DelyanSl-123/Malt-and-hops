import { notFound } from "next/navigation";
import { RESOURCES, isResourceKey } from "@/lib/admin/resources";
import { StaticResourceEdit } from "@/components/static/admin/pages";

/** One edit page per section; the record comes from ?id= (ids are not known at build time). */
export function generateStaticParams() {
  return Object.keys(RESOURCES).map((resource) => ({ resource }));
}

export default async function ResourceEditPage({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  if (!isResourceKey(resource)) notFound();
  return <StaticResourceEdit resource={resource} />;
}
