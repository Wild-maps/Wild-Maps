import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AttenteRegion } from "@/components/map/AttenteRegion";
import { RegionVue } from "@/components/map/RegionVue";
import { chargerContenus, getContenu, getIndexRecherche } from "@/lib/regions";

export async function generateMetadata({ params }: PageProps<"/carte/[region]">): Promise<Metadata> {
  const contenu = await getContenu((await params).region);
  return {
    title: `${contenu?.nom ?? "Région"} — WildMap`,
    description: !contenu
      ? "Les animaux, les habitats et les associations d’une région de France."
      : contenu.bientot
        ? `La carte illustrée de la région ${contenu.nom}. Ses animaux arrivent bientôt.`
        : `Les animaux, les habitats et les associations de la région ${contenu.nom}.`,
  };
}

export async function generateStaticParams() {
  return (await chargerContenus()).map(({ slug }) => ({ region: slug }));
}

async function Region({ params }: { params: Promise<{ region: string }> }) {
  const { region } = await params;
  const [contenus, index] = await Promise.all([chargerContenus(), getIndexRecherche()]);
  if (!contenus.some((c) => c.slug === region)) notFound();
  return <RegionVue contenus={contenus} depart={region} index={index} />;
}

export default function RegionPage({ params }: PageProps<"/carte/[region]">) {
  return (
    <Suspense fallback={<AttenteRegion />}>
      <Region params={params} />
    </Suspense>
  );
}
