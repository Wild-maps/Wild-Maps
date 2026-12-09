"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useEffectEvent, type MouseEvent } from "react";
import { classesPilule } from "@/components/ui/PillButton";
import type { Cote } from "@/data/voisinage";

export type Voisine = { slug: string; nom: string; image: string };

const dejaChargees = new Set<string>();
function precharger(src: string) {
  if (dejaChargees.has(src)) return;
  dejaChargees.add(src);
  new window.Image().src = src;
}

const touches: Record<string, Cote> = { ArrowLeft: "gauche", ArrowRight: "droite", ArrowUp: "haut", ArrowDown: "bas" };
const cardinal: Record<Cote, string> = { gauche: "à l’ouest", droite: "à l’est", haut: "au nord", bas: "au sud" };
const ordre: Cote[] = ["haut", "gauche", "droite", "bas"];

const place: Record<Cote, string> = {
  gauche: "top-[calc(50%-clamp(22px,1.3vw,25px))] left-[clamp(10px,1.4vw,28px)]",
  droite: "top-[calc(50%-clamp(22px,1.3vw,25px))] right-[clamp(10px,1.4vw,28px)] flex-row-reverse",
  // Sous l'aide « Glisse pour te déplacer », centrée sous la barre du haut.
  haut: "top-[calc(clamp(60px,4.479vw,86px)+72px)] left-1/2 -translate-x-1/2",
  // Une rangée au-dessus des commandes du bas (zoom, vue d'ensemble).
  bas: "bottom-[calc(clamp(14px,2.1vw,40px)+clamp(44px,2.6vw,50px)+14px)] left-1/2 -translate-x-1/2",
};
const rotation: Record<Cote, string> = { gauche: "", droite: "rotate-180", haut: "rotate-90", bas: "-rotate-90" };

type ChangerRegionProps = {
  voisines: Partial<Record<Cote, Voisine>>;
  actif: boolean;
  onAller: (slug: string) => void;
};

// Une flèche par voisine, posée du côté où elle se trouve sur la carte de France.
export function ChangerRegion({ voisines, actif, onAller }: ChangerRegionProps) {
  const surTouche = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || !actif) return;
    const cote = touches[e.key];
    const v = cote && voisines[cote];
    if (!v) return;
    if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable], dialog")) return;
    e.preventDefault();
    onAller(v.slug);
  });

  useEffect(() => {
    const touche = (e: KeyboardEvent) => surTouche(e);
    addEventListener("keydown", touche);
    return () => removeEventListener("keydown", touche);
  }, []);

  const images = ordre.map((c) => voisines[c]?.image ?? "").join(" ");
  useEffect(() => {
    const idle = window.setTimeout(() => images.split(" ").filter(Boolean).forEach(precharger), 1500);
    return () => clearTimeout(idle);
  }, [images]);

  function clic(e: MouseEvent<HTMLAnchorElement>, v: Voisine) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onAller(v.slug);
  }

  return (
    <nav aria-label="Régions voisines">
      {ordre.map((cote) => {
        const v = voisines[cote];
        if (!v) return null;
        return (
          <Link
            key={cote}
            href={`/carte/${v.slug}`}
            data-cote={cote}
            onPointerEnter={() => precharger(v.image)}
            onFocus={() => precharger(v.image)}
            onClick={(e) => clic(e, v)}
            aria-label={`${v.nom}, ${cardinal[cote]}`}
            className={classesPilule(
              "foret",
              `fixed z-20 h-[clamp(44px,2.6vw,50px)] cursor-pointer gap-2 px-[clamp(10px,0.8vw,16px)] text-[clamp(15px,0.94vw,18px)] transition-opacity ${place[cote]} ${actif ? "" : "invisible opacity-0"}`,
            )}
          >
            <Image src="/figma/map/icone-retour.svg" alt="" width={24} height={24} className={`size-[clamp(20px,1.3vw,24px)] ${rotation[cote]}`} />
            <span className="max-md:hidden">{v.nom}</span>
          </Link>
        );
      })}
    </nav>
  );
}
