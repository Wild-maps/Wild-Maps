"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { classesPilule } from "@/components/ui/PillButton";
import type { CarteRegion } from "@/data/types";
import { creerMoteur, type MoteurCamera, type PointCamera } from "./moteurCamera";

const LARGEUR_MINI = 200;

const rond =
  "grid size-[clamp(44px,2.6vw,50px)] cursor-pointer place-items-center rounded-full border-[3.5px] border-foret-900 bg-foret-700 font-ui text-[26px] leading-none text-creme shadow-[2px_4px_4px_0px_rgba(0,0,0,0.25)] transition-[background-color,scale] duration-150 ease-sortie hover:bg-[#3d7666] motion-safe:active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ciel";

type CameraProps = {
  carte: CarteRegion;
  points: PointCamera[];
  actif: boolean;
  children: ReactNode;
};

export function Camera({ carte, points, actif, children }: CameraProps) {
  const vue = useRef<HTMLDivElement>(null);
  const monde = useRef<HTMLDivElement>(null);
  const calque = useRef<HTMLDivElement>(null);
  const mini = useRef<HTMLDivElement>(null);
  const miniCadre = useRef<HTMLDivElement>(null);
  const moteur = useRef<MoteurCamera | null>(null);
  const actifRef = useRef(actif);
  const [source, setSource] = useState(carte.apercu);
  const [visite, setVisite] = useState(false);

  useEffect(() => {
    actifRef.current = actif;
    if (!actif) moteur.current?.arreterVisite();
  }, [actif]);

  useEffect(() => {
    const els = { vue: vue.current, monde: monde.current, calque: calque.current, mini: mini.current, miniCadre: miniCadre.current };
    if (!els.vue || !els.monde || !els.calque || !els.mini || !els.miniCadre) return;
    const couche = els.calque;
    const reduit = matchMedia("(prefers-reduced-motion: reduce)");
    const image = new window.Image();
    image.src = carte.src;
    const decodee = image.decode().catch(() => undefined);
    let vivant = true;

    const m = creerMoteur(
      { vue: els.vue, monde: els.monde, calque: els.calque, mini: els.mini, miniCadre: els.miniCadre },
      {
        region: carte.region,
        marges: () => {
          const w = window.innerWidth;
          return { haut: Math.min(86, Math.max(60, w * 0.04479)) + 12, bas: w < 720 ? 96 : 104 };
        },
        reduit: () => reduit.matches,
        actif: () => actifRef.current,
        auPoint: (cle) =>
          couche.querySelectorAll<HTMLElement>("[data-cle]").forEach((el) => el.toggleAttribute("data-parle", el.dataset.cle === cle)),
        auFinVisite: () => {
          if (vivant) setVisite(false);
        },
        auPret: () => {
          decodee.then(() => {
            if (vivant) setSource(carte.src);
          });
        },
      },
    );
    moteur.current = m;
    const image0 = requestAnimationFrame(() => (els.monde!.dataset.visible = "true"));

    return () => {
      vivant = false;
      cancelAnimationFrame(image0);
      m.detruire();
      moteur.current = null;
    };
  }, [carte]);

  function basculerVisite() {
    const m = moteur.current;
    if (!m) return;
    if (m.enVisite()) {
      m.arreterVisite();
      return;
    }
    setVisite(true);
    m.lancerVisite([...points].sort((a, b) => a.x - b.x));
  }

  const m = LARGEUR_MINI / carte.region.w;

  return (
    <>
      <div
        ref={vue}
        tabIndex={0}
        aria-label="Carte de la région : glisser pour se déplacer, molette ou pincement pour zoomer, flèches et touches plus et moins au clavier"
        className="absolute inset-0 cursor-grab touch-none select-none overflow-clip outline-none data-[saisie]:cursor-grabbing focus-visible:shadow-[inset_0_0_0_3px_var(--color-ciel)]"
        style={{ backgroundColor: carte.fond }}
      >
        <div
          ref={monde}
          className="absolute left-0 top-0 origin-top-left opacity-0 transition-opacity duration-700 will-change-transform data-[visible=true]:opacity-100 motion-reduce:transition-none"
        >
          <Image
            src={source}
            alt=""
            width={carte.largeur}
            height={carte.hauteur}
            unoptimized
            priority
            draggable={false}
            className="block max-w-none"
            style={{ width: carte.largeur, height: carte.hauteur }}
          />
        </div>
        <div aria-hidden className={`absolute inset-0 bg-[#151515]/45 transition-opacity duration-300 motion-reduce:transition-none ${actif ? "opacity-0" : ""}`} />
        <div ref={calque} className="absolute inset-0">
          {children}
        </div>
      </div>

      <div
        ref={mini}
        aria-hidden
        data-visible="false"
        className={`fixed bottom-[calc(clamp(14px,2.1vw,40px)+clamp(44px,2.6vw,50px)+14px)] right-[clamp(14px,2.1vw,40px)] z-20 hidden touch-none cursor-pointer overflow-clip rounded-[10px] border-[3.5px] border-foret-900 bg-no-repeat shadow-[2px_4px_4px_0px_rgba(0,0,0,0.25)] transition-[opacity,translate] duration-300 ease-sortie data-[visible=false]:pointer-events-none data-[visible=false]:translate-y-2.5 data-[visible=false]:opacity-0 motion-reduce:transition-none md:block ${actif ? "" : "invisible"}`}
        style={{
          width: carte.region.w * m + 7,
          height: carte.region.h * m + 7,
          backgroundColor: carte.fond,
          backgroundImage: `url(${carte.mini})`,
          backgroundSize: `${carte.largeur * m}px ${carte.hauteur * m}px`,
          backgroundPosition: `${-carte.region.x * m}px ${-carte.region.y * m}px`,
        }}
      >
        <div ref={miniCadre} className="pointer-events-none absolute left-0 top-0 rounded-[3px] border-2 border-ciel bg-ciel/20" />
      </div>

      <nav
        aria-label="Commandes de la carte"
        className={`fixed bottom-[clamp(14px,2.1vw,40px)] right-[clamp(14px,2.1vw,40px)] z-20 flex items-center gap-[clamp(8px,0.6vw,12px)] transition-opacity duration-300 motion-reduce:transition-none max-md:left-[14px] max-md:justify-center ${actif ? "" : "invisible opacity-0"}`}
      >
        <button type="button" className={rond} aria-label="Dézoomer" onClick={() => moteur.current?.zoomer(1 / 1.6)}>
          −
        </button>
        <button type="button" className={rond} aria-label="Zoomer" onClick={() => moteur.current?.zoomer(1.6)}>
          +
        </button>
        <button
          type="button"
          className={classesPilule("foret", "h-[clamp(44px,2.6vw,50px)] cursor-pointer px-[clamp(14px,1vw,20px)] text-[clamp(15px,0.94vw,18px)] max-md:hidden")}
          onClick={() => moteur.current?.ensemble()}
        >
          Vue d’ensemble
        </button>
        <button
          type="button"
          className={classesPilule("ciel", "h-[clamp(44px,2.6vw,50px)] cursor-pointer px-[clamp(14px,1vw,20px)] text-[clamp(15px,0.94vw,18px)]")}
          onClick={basculerVisite}
        >
          {visite ? "Arrêter le survol" : "Survoler la région"}
        </button>
      </nav>
    </>
  );
}
