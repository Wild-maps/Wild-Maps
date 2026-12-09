import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Voisine } from "@/components/map/ChangerRegion";
import { RegionVue } from "@/components/map/RegionVue";
import type { RegionContenu } from "@/data/types";
import { chargerContenus, getContenu, getIndexRecherche } from "@/lib/regions";

export async function generateMetadata({ params }: PageProps<"/carte/[region]">): Promise<Metadata> {
  const contenu = await getContenu((await params).region);
  return {
    title: `${contenu?.nom ?? "Région"} — WildMap`,
    description: contenu
      ? `Les animaux, les habitats et les associations de la région ${contenu.nom}.`
      : "Les animaux, les habitats et les associations d’une région de France.",
  };
}

export async function generateStaticParams() {
  return (await chargerContenus()).map(({ slug }) => ({ region: slug }));
}

async function Region({ params }: { params: Promise<{ region: string }> }) {
  const { region } = await params;
  const [contenus, index] = await Promise.all([chargerContenus(), getIndexRecherche()]);
  const i = contenus.findIndex((c) => c.slug === region);
  if (i < 0) notFound();
  const contenu = contenus[i];
  const voisine = (c: RegionContenu): Voisine => ({ slug: c.slug, nom: c.nom, image: c.carte?.apercu ?? c.paysage.src });
  const voisines =
    contenus.length > 1
      ? { precedente: voisine(contenus[(i - 1 + contenus.length) % contenus.length]), suivante: voisine(contenus[(i + 1) % contenus.length]) }
      : undefined;
  return <RegionVue key={contenu.slug} contenu={contenu} index={index} voisines={voisines} />;
}

export default function RegionPage({ params }: PageProps<"/carte/[region]">) {
  return (
    <Suspense fallback={<div className="h-dvh bg-foret-950" />}>
      <Region params={params} />
    </Suspense>
  );
}
