"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, type CSSProperties, type MouseEvent, type RefObject } from "react";
import { classesPilule } from "@/components/ui/PillButton";

export type Voisine = { slug: string; nom: string; image: string };

let arrivee = { slug: "", sens: 0, t: 0 };

export function sensArrivee(slug: string) {
  if (typeof window === "undefined") return 0;
  return arrivee.slug === slug && performance.now() - arrivee.t < 4000 ? arrivee.sens : 0;
}

export function styleArrivee(sens: number) {
  return sens ? ({ "--glisse": `${sens * 7}vw`, "--depuis": 1 } as CSSProperties) : undefined;
}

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
  scene: RefObject<HTMLElement | null>;
};

export function ChangerRegion({ precedente, suivante, actif, scene }: ChangerRegionProps) {
  const router = useRouter();
  const enCours = useRef(false);

  function aller(v: Voisine, sens: number) {
    if (enCours.current) return;
    enCours.current = true;
    arrivee = { slug: v.slug, sens, t: performance.now() };
    const el = scene.current;
    const href = `/carte/${v.slug}`;
    if (!el || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      router.push(href);
      return;
    }
    const a = el.animate([{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: `${-sens * 7}vw 0` }], {
      duration: 260,
      easing: "cubic-bezier(0.4, 0, 1, 1)",
      fill: "forwards",
    });
    a.onfinish = () => router.push(href);
  }

  const surTouche = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || !actif) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable], dialog")) return;
    e.preventDefault();
    if (e.key === "ArrowLeft") aller(precedente, -1);
    else aller(suivante, 1);
  });

  useEffect(() => {
    enCours.current = false;
    scene.current?.getAnimations().forEach((a) => a.cancel());
    const touche = (e: KeyboardEvent) => surTouche(e);
    addEventListener("keydown", touche);
    const idle = window.setTimeout(() => {
      for (const src of [precedente.image, suivante.image]) if (src.endsWith(".webp")) precharger(src);
    }, 2500);
    return () => {
      removeEventListener("keydown", touche);
      clearTimeout(idle);
    };
  }, [precedente.image, suivante.image, scene]);

  function clic(e: MouseEvent<HTMLAnchorElement>, v: Voisine, sens: number) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    aller(v, sens);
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
