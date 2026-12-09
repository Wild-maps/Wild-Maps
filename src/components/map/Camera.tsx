"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { classesPilule } from "@/components/ui/PillButton";
import type { CarteRegion } from "@/data/types";
import { creerMoteur, type MoteurCamera, type PointCamera } from "./moteurCamera";

export const pieceCamera = (b: { x: number; y: number; w: number; h: number }) =>
  ({ "--px": b.x, "--py": b.y, "--pw": b.w, "--ph": b.h }) as CSSProperties;

const LARGEUR_MINI = 200;

const rond =
  "grid size-[clamp(44px,2.6vw,50px)] cursor-pointer place-items-center rounded-full border-[3.5px] border-foret-900 bg-foret-700 font-ui text-[26px] leading-none text-creme shadow-[2px_4px_4px_0px_rgba(0,0,0,0.25)] transition-[background-color,scale] duration-150 ease-sortie hover:bg-[#3d7666] motion-safe:active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ciel";

type CameraProps = {
  carte: CarteRegion;
  points: PointCamera[];
  actif: boolean;
  assombri: boolean;
  decor?: ReactNode;
  glisse?: Glisse;
  vol?: boolean;
  choisi?: string | null;
  onPoint?: (cle: string) => void;
  libelleVisite?: string;
  moteurRef?: RefObject<MoteurCamera | null>;
  depart?: { x: number; y: number; z: number };
  children?: ReactNode;
};

export type Glisse = { classe: string; style: CSSProperties; fin: () => void };

export function Camera({
  carte,
  points,
  actif,
  assombri,
  decor,
  glisse,
  vol = true,
  choisi = null,
  onPoint,
  libelleVisite = "Survoler la région",
  moteurRef,
  depart,
  children,
}: CameraProps) {
  const vue = useRef<HTMLDivElement>(null);
  const monde = useRef<HTMLDivElement>(null);
  const calque = useRef<HTMLDivElement>(null);
  const mini = useRef<HTMLDivElement>(null);
  const miniCadre = useRef<HTMLDivElement>(null);
  const moteur = useRef<MoteurCamera | null>(null);
  const actifRef = useRef(actif);
  // Partie d'une vue rapprochée (retour depuis une région), la caméra montre tout de suite l'image HD.
  const [source, setSource] = useState(depart ? carte.src : carte.apercu);
  const [vueDepart] = useState(depart);
  const [visite, setVisite] = useState(false);
  const [avecVol] = useState(vol);
  const [aide, setAide] = useState<"tactile" | "souris" | null>(null);
  const pointsRef = useRef(points);
  const onPointRef = useRef(onPoint);

  useEffect(() => {
    pointsRef.current = points;
    onPointRef.current = onPoint;
  });

  useEffect(() => {
    calque.current
      ?.querySelectorAll<HTMLElement>("[data-cle]")
      .forEach((el) => el.toggleAttribute("data-parle", el.dataset.cle === choisi));
    if (!choisi) moteur.current?.revenir();
  }, [choisi]);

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
    if (carte.src !== carte.apercu) image.src = carte.src;
    const decodee = carte.src !== carte.apercu ? image.decode().catch(() => undefined) : Promise.resolve();
    let vivant = true;
    let enHd = false;
    const passerEnHd = () => {
      if (enHd || carte.src === carte.apercu) return;
      enHd = true;
      decodee.then(() => {
        if (vivant) setSource(carte.src);
      });
    };
    const premiere = window.setTimeout(() => {
      if (vivant) setAide(matchMedia("(pointer: coarse)").matches ? "tactile" : "souris");
    }, 0);
    const masquerAide = window.setTimeout(() => {
      if (vivant) setAide(null);
    }, 6000);
    const surClic = (e: MouseEvent) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-cle]");
      const p = b && pointsRef.current.find((x) => x.cle === b.dataset.cle);
      if (!b || !p || !onPointRef.current) return;
      e.preventDefault();
      setAide(null);
      m.allerA(p.x, p.y, () => {
        if (vivant) onPointRef.current?.(p.cle);
      });
    };
    couche.addEventListener("click", surClic);

    const m = creerMoteur(
      { vue: els.vue, monde: els.monde, calque: els.calque, mini: els.mini, miniCadre: els.miniCadre },
      {
        region: carte.region,
        ajustement: carte.ajustement,
        zoom: carte.zoom,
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
        auPret: passerEnHd,
        auGeste: () => {
          passerEnHd();
          if (vivant) setAide(null);
        },
        vol: avecVol,
        points: pointsRef.current,
        depart: vueDepart,
      },
    );
    moteur.current = m;
    if (moteurRef) moteurRef.current = m;

    return () => {
      vivant = false;
      clearTimeout(premiere);
      clearTimeout(masquerAide);
      couche.removeEventListener("click", surClic);
      m.detruire();
      moteur.current = null;
      if (moteurRef?.current === m) moteurRef.current = null;
    };
  }, [carte, avecVol, moteurRef, vueDepart]);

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
  const cadrage = {
    "--rx": carte.region.x,
    "--ry": carte.region.y,
    "--rw": carte.region.w,
    "--rh": carte.region.h,
  } as CSSProperties;
  const piece = pieceCamera;

  return (
    <>
      <div
        ref={vue}
        tabIndex={0}
        aria-label="Carte : glisser pour se déplacer, molette ou pincement pour zoomer, flèches et touches plus et moins au clavier"
        className={`absolute inset-0 cursor-grab touch-none select-none overflow-clip outline-none data-[saisie]:cursor-grabbing focus-visible:shadow-[inset_0_0_0_3px_var(--color-ciel)] ${glisse?.classe ?? ""}`}
        style={{ backgroundColor: carte.fond, ...glisse?.style }}
        onAnimationEnd={(e) => e.target === e.currentTarget && glisse?.fin()}
      >
        <div className="camera-arrivee absolute inset-0">
          <div ref={monde} className="camera-monde" data-ajustement={carte.ajustement} data-vol={avecVol ? "" : undefined} style={cadrage}>
            <Image
              src={source}
              alt=""
              width={carte.image.w}
              height={carte.image.h}
              unoptimized
              priority
              draggable={false}
              className="camera-piece"
              style={piece(carte.image)}
            />
            {carte.voile && <div aria-hidden className="camera-piece bg-[#151515]/45" style={piece(carte.image)} />}
            {decor}
          </div>
        </div>
        <div aria-hidden className={`pointer-events-none absolute inset-0 bg-[#151515]/45 transition-opacity duration-300 motion-reduce:transition-none ${assombri ? "" : "opacity-0"}`} />
        <div ref={calque} className="camera-calque pointer-events-none absolute inset-0">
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
          backgroundSize: `${carte.image.w * m}px ${carte.image.h * m}px`,
          backgroundPosition: `${(carte.image.x - carte.region.x) * m}px ${(carte.image.y - carte.region.y) * m}px`,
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
        {points.length > 0 && (
          <button
            type="button"
            className={classesPilule("ciel", "h-[clamp(44px,2.6vw,50px)] cursor-pointer px-[clamp(14px,1vw,20px)] text-[clamp(15px,0.94vw,18px)]")}
            onClick={basculerVisite}
          >
            {visite ? "Arrêter le survol" : libelleVisite}
          </button>
        )}
      </nav>

      <p
        aria-hidden
        className={`pointer-events-none fixed left-1/2 top-[calc(clamp(60px,4.479vw,86px)+18px)] z-20 m-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-foret-950/80 px-[18px] py-[9px] font-ui text-[15px] text-creme transition-[opacity,translate] duration-500 ease-sortie motion-reduce:transition-none ${
          aide && actif ? "" : "-translate-y-2.5 opacity-0"
        }`}
      >
        {aide === "tactile" ? "Glisse pour te déplacer · pince pour zoomer" : "Glisse pour te déplacer · molette pour zoomer"}
      </p>
    </>
  );
}
