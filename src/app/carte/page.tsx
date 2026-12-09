import type { Metadata } from "next";
import { CarteFrance } from "@/components/map/CarteFrance";
import { chargerContenus, getIndexRecherche } from "@/lib/regions";

export const metadata: Metadata = {
  title: "Carte des régions — WildMap",
  description: "Choisissez une région de France pour découvrir ses animaux, ses habitats et ses associations.",
};

export default async function CartePage() {
  const [contenus, index] = await Promise.all([chargerContenus(), getIndexRecherche()]);
  // Cadre de chaque région (sa carte et ses épingles) : la France plonge pile sur la vue où la région s'ouvrira.
  const cadres = Object.fromEntries(contenus.map((c) => [c.slug, { carte: c.carte, points: c.epingles.map(({ x, y }) => ({ x, y })) }]));
  return <CarteFrance actives={contenus.map((c) => c.slug)} index={index} cadres={cadres} />;
}
