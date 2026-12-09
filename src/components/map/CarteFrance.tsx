"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { rang } from "@/components/ui/rang";
import { regionsCarte, type RegionCarte, type Suggestion } from "@/data/regions";
import { Annonce, useAnnonce } from "./Annonce";
import { BarreCarte } from "./BarreCarte";
import { Camera, pieceCamera } from "./Camera";
import { carteFrance, carteFranceAdaptee } from "@/data/france";
import type { CarteRegion } from "@/data/types";
import type { MoteurCamera } from "./moteurCamera";
import { finirPassage, lirePassage, poserPassage } from "./passage";
import { vueArrivee } from "./Voyage";
import { effacerEncre } from "@/components/ui/encre";

const toutLeCadre = pieceCamera(carteFrance.region);
const { x: IX, y: IY, w: IW, h: IH } = carteFrance.image;

const ordre = [
  "hauts-de-france", "normandie", "ile-de-france", "grand-est", "bretagne", "pays-de-la-loire",
  "centre-val-de-loire", "bourgogne-franche-comte", "nouvelle-aquitaine", "auvergne-rhone-alpes",
  "occitanie", "paca", "corse",
];
const regions = [...regionsCarte].sort((a, b) => ordre.indexOf(a.slug) - ordre.indexOf(b.slug));

const classeTrace = "fill-transparent stroke-transparent stroke-[4] outline-none";

let carteDessinee = false;

const APRES_REGION = { classe: "scene-voyage", style: {}, fin: () => {} };

type Cadres = Record<string, { carte?: CarteRegion; points: { x: number; y: number }[] }>;

export function CarteFrance({ actives, index, cadres }: { actives: string[]; index: Suggestion[]; cadres: Cadres }) {
  const router = useRouter();
  // Retour depuis une région : on repart de la vue où elle était, la région encore éclairée, et on recule.
  // Next garde la page en mémoire et la réaffiche telle quelle : le passage est relu à chaque affichage.
  const [entree, setEntree] = useState(() => ({ n: 0, depuis: lirePassage("france") }));
  const depuis = entree.depuis;
  const dejaAffichee = useRef(false);
  const [survol, setSurvol] = useState<string | null>(depuis?.slug ?? null);
  const scene = useRef<HTMLDivElement>(null);
  const moteur = useRef<MoteurCamera | null>(null);
  const plongee = useRef(false);
  const { annonce, annoncer } = useAnnonce();
  const [intro, setIntro] = useState(() => !carteDessinee && !depuis);
  // L'image 8K sur grand écran, la 4K ailleurs : choisie au premier rendu client, l'aperçu servi est le même.
  const [carte] = useState(() => (typeof window === "undefined" ? carteFrance : carteFranceAdaptee()));

  const active = regions.find((r) => r.slug === survol);

  useLayoutEffect(() => {
    const p = lirePassage("france");
    if (dejaAffichee.current) {
      // Réaffichage : caméra neuve (partant de la région quittée s'il y en a une), sans fondu depuis le noir.
      setEntree((e) => ({ n: e.n + 1, depuis: p }));
      setSurvol(p?.slug ?? null);
    }
    dejaAffichee.current = true;
    finirPassage();
    return () => {
      plongee.current = false;
      setSurvol(null);
    };
  }, []);

  useEffect(() => {
    carteDessinee = true;
    effacerEncre();
    if (!intro) return;
    const minuterie = setTimeout(() => setIntro(false), 2600);
    return () => clearTimeout(minuterie);
  }, [intro]);

  // Pendant la plongée, la région visée reste éclairée quoi que fasse le pointeur.
  const survoler = (slug: string | null) => !plongee.current && setSurvol(slug);
  const evenements = (r: RegionCarte) => ({
    onPointerEnter: () => survoler(r.slug),
    onPointerLeave: () => !plongee.current && setSurvol((s) => (s === r.slug ? null : s)),
    onFocus: () => survoler(r.slug),
    onBlur: () => !plongee.current && setSurvol((s) => (s === r.slug ? null : s)),
  });

  // Clic sur une région : la caméra plonge jusqu'à la vue exacte où la région va s'ouvrir, puis on change de page.
  // La page région reprend cette image et la remplace en fondu : pas d'écran vide entre les deux.
  function suivreLien(e: MouseEvent<Element>, r: RegionCarte, href: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (plongee.current) return;
    const m = moteur.current;
    const cadre = cadres[r.slug];
    const vue = cadre && vueArrivee({ slug: r.slug, carte: cadre.carte, points: cadre.points }, window.innerWidth, window.innerHeight);
    if (!m || !vue || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      router.push(href);
      return;
    }
    plongee.current = true;
    setSurvol(r.slug);
    router.prefetch(href);
    poserPassage({ vers: "region", slug: r.slug, vue, src: carte.src });
    m.plonger(vue.x, vue.y, vue.z, () => router.push(href));
  }

  return (
    <>
      <BarreCarte index={index} retour={{ href: "/", label: "Retour à l’accueil" }} libelleSurvol={active?.libelle} onBientot={annoncer} />
      <main className="relative h-dvh overflow-hidden bg-foret-950">
        <h1 className="sr-only">Carte de France des régions</h1>
        <div ref={scene} className={`absolute inset-0 ${intro ? "carte-intro" : ""}`}>
          <Camera
            carte={carte}
            key={entree.n}
            moteurRef={moteur}
            depart={depuis?.vue}
            glisse={depuis || entree.n > 0 ? APRES_REGION : undefined}
            points={[]}
            actif
            assombri={false}
            decor={
              <div className="camera-piece" style={toutLeCadre}>
            <svg aria-hidden viewBox="0 0 1920 1000" className="pointer-events-none absolute inset-0 size-full overflow-visible">
              <defs>
                {intro &&
                  regions.map((r) => (
                    <clipPath key={r.slug} id={`france-${r.slug}`}>
                      <path d={r.d} transform={`translate(${r.x} ${r.y})`} />
                    </clipPath>
                  ))}
              </defs>
              {/* Voile sur toute la carte, avec la région survolée en trou (pair-impair) : un masque SVG agrandi par
                  la caméra coûte trop cher à Safari. Le trou s'ouvre en fondu grâce au calque qui s'efface par-dessus. */}
              {active ? (
                <>
                  <path
                    d={`M${IX - active.x} ${IY - active.y}h${IW}v${IH}h${-IW}z${active.d}`}
                    transform={`translate(${active.x} ${active.y})`}
                    fillRule="evenodd"
                    className="fill-[#151515]/40"
                  />
                  <path
                    key={active.slug}
                    d={active.d}
                    transform={`translate(${active.x} ${active.y})`}
                    className="fill-[#151515]/40 opacity-0 transition-opacity duration-200 ease-sortie starting:opacity-100 motion-reduce:transition-none"
                  />
                </>
              ) : (
                <rect x={IX} y={IY} width={IW} height={IH} className="fill-[#151515]/40" />
              )}
              {intro &&
                regions.map((r, i) => (
                  <g key={r.slug} clipPath={`url(#france-${r.slug})`}>
                    <image
                      href={carte.apercu}
                      x={IX}
                      y={IY}
                      width={IW}
                      height={IH}
                      style={{ ...rang(i), transformOrigin: `${r.x + r.calque.w / 2}px ${r.y + r.calque.h / 2}px` }}
                      className="calque-intro opacity-0"
                    />
                  </g>
                ))}
            </svg>

            {intro && (
              <svg aria-hidden viewBox="0 0 1920 1000" className="pointer-events-none absolute inset-0 size-full overflow-visible">
                {regions.map((r, i) => (
                  <path
                    key={r.slug}
                    d={r.d}
                    transform={`translate(${r.x} ${r.y})`}
                    pathLength={1}
                    style={rang(i)}
                    className="trait-intro fill-none stroke-creme/80 opacity-0 [stroke-dasharray:1] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2.4]"
                  />
                ))}
              </svg>
            )}

            <svg aria-hidden viewBox="0 0 1920 1000" className="pointer-events-none absolute inset-0 size-full overflow-visible">
              {regions.map((r) => (
                <path
                  key={r.slug}
                  d={r.d}
                  transform={`translate(${r.x} ${r.y})`}
                  pathLength={1}
                  className={`fill-none stroke-creme/70 transition-opacity ease-sortie [stroke-dasharray:1] [stroke-linejoin:round] [stroke-width:1.6] motion-reduce:transition-none ${
                    r.slug === survol ? "dessine opacity-100 duration-200" : "opacity-0 duration-300"
                  }`}
                />
              ))}
            </svg>

            <svg viewBox="0 0 1920 1000" className="pointer-events-auto absolute inset-0 size-full" role="group" aria-label="Régions de France">
              {regions.map((r) =>
                actives.includes(r.slug) ? (
                  <a
                    key={r.slug}
                    href={`/carte/${r.slug}`}
                    aria-label={r.nom}
                    className="group cursor-pointer outline-none"
                    onClick={(e) => suivreLien(e, r, `/carte/${r.slug}`)}
                    {...evenements(r)}
                    onPointerEnter={() => {
                      survoler(r.slug);
                      router.prefetch(`/carte/${r.slug}`);
                    }}
                    onFocus={() => {
                      survoler(r.slug);
                      router.prefetch(`/carte/${r.slug}`);
                    }}
                  >
                    <path d={r.d} transform={`translate(${r.x} ${r.y})`} className={`${classeTrace} group-focus-visible:stroke-ciel`} />
                  </a>
                ) : (
                  <path
                    key={r.slug}
                    d={r.d}
                    transform={`translate(${r.x} ${r.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${r.nom}, bientôt disponible`}
                    className={`${classeTrace} cursor-pointer focus-visible:stroke-ciel`}
                    onClick={() => annoncer(r.nom)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        annoncer(r.nom);
                      }
                    }}
                    {...evenements(r)}
                  />
                ),
              )}
            </svg>
              </div>
            }
          />
        </div>
        <Annonce annonce={annonce} />
      </main>
    </>
  );
}
