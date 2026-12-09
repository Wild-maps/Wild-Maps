"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useEffectEvent, type MouseEvent } from "react";
import { classesPilule } from "@/components/ui/PillButton";

export type Voisine = { slug: string; nom: string; image: string };

const dejaChargees = new Set<string>();
function precharger(src: string) {
  if (dejaChargees.has(src)) return;
  dejaChargees.add(src);
  new window.Image().src = src;
}

type ChangerRegionProps = {
  precedente: Voisine;
  suivante: Voisine;
  actif: boolean;
  onAller: (slug: string, sens: number) => void;
};

export function ChangerRegion({ precedente, suivante, actif, onAller }: ChangerRegionProps) {
  const surTouche = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || !actif) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable], dialog")) return;
    e.preventDefault();
    if (e.key === "ArrowLeft") onAller(precedente.slug, -1);
    else onAller(suivante.slug, 1);
  });

  useEffect(() => {
    const touche = (e: KeyboardEvent) => surTouche(e);
    addEventListener("keydown", touche);
    return () => removeEventListener("keydown", touche);
  }, []);

  useEffect(() => {
    const idle = window.setTimeout(() => {
      precharger(precedente.image);
      precharger(suivante.image);
    }, 1500);
    return () => clearTimeout(idle);
  }, [precedente.image, suivante.image]);

  function clic(e: MouseEvent<HTMLAnchorElement>, v: Voisine, sens: number) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onAller(v.slug, sens);
  }

  const bouton = (cote: string) =>
    classesPilule(
      "foret",
      `fixed top-[calc(50%-clamp(22px,1.3vw,25px))] z-20 h-[clamp(44px,2.6vw,50px)] cursor-pointer gap-2 px-[clamp(10px,0.8vw,16px)] text-[clamp(15px,0.94vw,18px)] transition-opacity ${cote} ${actif ? "" : "invisible opacity-0"}`,
    );

  return (
    <nav aria-label="Changer de région">
      <Link
        href={`/carte/${precedente.slug}`}
        onPointerEnter={() => precharger(precedente.image)}
        onFocus={() => precharger(precedente.image)}
        onClick={(e) => clic(e, precedente, -1)}
        aria-label={`Région précédente : ${precedente.nom}`}
        className={bouton("left-[clamp(10px,1.4vw,28px)]")}
      >
        <Image src="/figma/map/icone-retour.svg" alt="" width={24} height={24} className="size-[clamp(20px,1.3vw,24px)]" />
        <span className="max-md:hidden">{precedente.nom}</span>
      </Link>
      <Link
        href={`/carte/${suivante.slug}`}
        onPointerEnter={() => precharger(suivante.image)}
        onFocus={() => precharger(suivante.image)}
        onClick={(e) => clic(e, suivante, 1)}
        aria-label={`Région suivante : ${suivante.nom}`}
        className={bouton("right-[clamp(10px,1.4vw,28px)]")}
      >
        <span className="max-md:hidden">{suivante.nom}</span>
        <Image src="/figma/map/icone-retour.svg" alt="" width={24} height={24} className="size-[clamp(20px,1.3vw,24px)] rotate-180" />
      </Link>
    </nav>
  );
}
