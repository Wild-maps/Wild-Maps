"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { carteFranceAdaptee } from "@/data/france";
import type { Suggestion } from "@/data/regions";
import type { RegionContenu } from "@/data/types";
import { voisinesParCote, type Cote } from "@/data/voisinage";
import { Annonce, useAnnonce } from "./Annonce";
import { BarreCarte } from "./BarreCarte";
import { ChangerRegion, type Voisine } from "./ChangerRegion";
import { Carrousel } from "./Carrousel";
import { Fenetre } from "./Fenetre";
import { FicheAnimal } from "./FicheAnimal";
import { FicheAssociation } from "./FicheAssociation";
import { FicheBientot } from "./FicheBientot";
import { FicheHabitat } from "./FicheHabitat";
import type { MoteurCamera } from "./moteurCamera";
import { SceneRegion } from "./SceneRegion";
import { finirPassage, lirePassage, poserPassage } from "./passage";
import { Atterrissage, versFrance, Voyage } from "./Voyage";

type TypeFiche = "animal" | "habitat" | "association";
type Ouverte = { type: TypeFiche; slug: string };

const ID_CARROUSEL = "carrousel-animaux";
const APRES_VOYAGE = { classe: "scene-voyage", style: {}, fin: () => {} };

function lireAncre(ancre: string, contenu: RegionContenu): Ouverte | null {
  const m = /^#(animal|habitat|association)-(.+)$/.exec(ancre);
  if (!m) return null;
  const type = m[1] as TypeFiche;
  const slug = decodeURIComponent(m[2]);
  const liste = type === "animal" ? contenu.animaux : type === "habitat" ? contenu.habitats : contenu.associations;
  return liste.some((x) => x.slug === slug) ? { type, slug } : null;
}

type RegionVueProps = {
  contenus: RegionContenu[];
  depart: string;
  index: Suggestion[];
};

function slugDepuis(chemin: string) {
  return decodeURIComponent(/^\/carte\/([^/#?]+)/.exec(chemin)?.[1] ?? "");
}

function voisine(c: RegionContenu): Voisine {
  return { slug: c.slug, nom: c.nom, image: c.carte?.apercu ?? c.paysage.src };
}

function mouvementReduit() {
  return !window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
}

export function RegionVue({ contenus, depart, index }: RegionVueProps) {
  const [slug, setSlug] = useState(depart);
  const [voyage, setVoyage] = useState<{ de: string; vers: string; src: string } | null>(null);
  // Arrivée depuis la carte de France : la page s'ouvre sur l'image où la France s'est arrêtée.
  // Next garde la page en mémoire et la réaffiche telle quelle : le passage est relu à chaque affichage.
  const [entree, setEntree] = useState(() => ({ n: 0, arrivee: lirePassage("region", depart) }));
  const arrivee = entree.arrivee;
  const [atterrit, setAtterrit] = useState(arrivee !== null);
  const [parVoyage, setParVoyage] = useState(arrivee !== null);
  const dejaAffichee = useRef(false);
  const moteur = useRef<MoteurCamera | null>(null);
  const vueVoyage = useRef<{ x: number; y: number; z: number } | null>(null);
  const enVol = useRef(false);
  const ficheApres = useRef<Ouverte | null>(null);
  const [carrousel, setCarrousel] = useState(false);
  const [fiche, setFiche] = useState<Ouverte | null>(null);
  const { annonce, annoncer } = useAnnonce();
  const patte = useRef<HTMLButtonElement>(null);
  const courant = useRef(depart);
  const adresse = usePathname();
  const chemin = useRef(adresse);

  const i = Math.max(0, contenus.findIndex((c) => c.slug === slug));
  const contenu = contenus[i];

  const basculer = useCallback(
    (cible: string) => {
      const de = courant.current;
      if (cible === de || !contenus.some((c) => c.slug === cible)) return;
      courant.current = cible;
      ficheApres.current = null;
      setCarrousel(false);
      setFiche(null);
      // Mouvement réduit, ou un autre changement (retour arrière) pendant un voyage : on y va directement.
      if (mouvementReduit() || enVol.current) {
        enVol.current = false;
        setVoyage(null);
        setParVoyage(false);
        setSlug(cible);
        return;
      }
      enVol.current = true;
      setVoyage({ de, vers: cible, src: carteFranceAdaptee().src });
    },
    [contenus],
  );

  function aller(cible: string) {
    if (voyage || atterrit || cible === courant.current) return;
    window.history.pushState(null, "", `/carte/${cible}`);
    basculer(cible);
  }

  // La carte de France sert au voyage entre régions : on la charge et la décode dès que la page a fini d'arriver.
  useEffect(() => {
    const t = window.setTimeout(() => {
      const image = new window.Image();
      image.src = carteFranceAdaptee().src;
      image.decode().catch(() => undefined);
    }, 900);
    return () => clearTimeout(t);
  }, []);

  // Les flèches mènent aux régions qui touchent celle-ci, chacune du côté où elle se trouve sur la carte de France.
  const parCote = voisinesParCote(contenu.slug, contenus.map((c) => c.slug));
  const voisinesCotes: Partial<Record<Cote, Voisine>> = {};
  for (const [cote, s] of Object.entries(parCote) as [Cote, string][]) {
    const c = contenus.find((x) => x.slug === s);
    if (c) voisinesCotes[cote] = voisine(c);
  }
  // Leurs cartes sont décodées d'avance : sinon Firefox les décode en plein vol.
  const voisines = Object.values(parCote)
    .map((s) => contenus.find((c) => c.slug === s)?.carte?.src)
    .join(" ");
  useEffect(() => {
    if (voyage) return;
    const t = window.setTimeout(() => {
      for (const src of voisines.split(" ").filter(Boolean)) {
        const image = new window.Image();
        image.src = src;
        image.decode().catch(() => undefined);
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [voisines, voyage]);

  useLayoutEffect(() => {
    chemin.current = adresse;
  }, [adresse]);

  useLayoutEffect(() => {
    if (dejaAffichee.current) {
      // Réaffichage : Next rend la page telle qu'on l'a quittée, parfois sur une autre région (flèches) ou en plein voyage.
      // On repart de l'adresse affichée, sans voyage, caméra neuve posée sur l'image de la France si on en vient.
      const ici = slugDepuis(chemin.current);
      if (contenus.some((c) => c.slug === ici)) courant.current = ici;
      enVol.current = false;
      ficheApres.current = null;
      setVoyage(null);
      setSlug(courant.current);
      setCarrousel(false);
      setFiche(null);
      const p = lirePassage("region", courant.current);
      setEntree((e) => ({ n: e.n + 1, arrivee: p }));
      setAtterrit(p !== null);
      setParVoyage(true);
    }
    dejaAffichee.current = true;
    // Ne tourne qu'au montage et à chaque réaffichage de la page, pas quand la liste change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function finVoyage() {
    enVol.current = false;
    setVoyage(null);
    if (ficheApres.current) {
      setFiche(ficheApres.current);
      ficheApres.current = null;
    }
  }

  useEffect(() => {
    const surRetour = () => {
      const cible = slugDepuis(window.location.pathname);
      if (cible && contenus.some((c) => c.slug === cible)) basculer(cible);
    };
    addEventListener("popstate", surRetour);
    return () => removeEventListener("popstate", surRetour);
  }, [contenus, basculer]);

  useEffect(() => {
    document.title = `${contenu.nom} — WildMap`;
  }, [contenu.nom]);

  useEffect(() => {
    const cible = lireAncre(window.location.hash, contenus[Math.max(0, contenus.findIndex((c) => c.slug === courant.current))]);
    if (!cible) return;
    const image = requestAnimationFrame(() => setFiche(cible));
    return () => cancelAnimationFrame(image);
  }, [contenus]);

  const fermerCarrousel = useCallback(() => {
    setCarrousel(false);
    patte.current?.focus();
  }, []);

  function fermerFiche() {
    setFiche(null);
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
  }

  function ouvrirDepuisRecherche(s: Suggestion) {
    const m = s.href ? /^\/carte\/([^#]+)(#.+)?$/.exec(s.href) : null;
    const cibleRegion = m ? contenus.find((c) => c.slug === m[1]) : undefined;
    if (!m || !cibleRegion) return false;
    if (cibleRegion.slug !== courant.current) {
      if (voyage) return true;
      window.history.pushState(null, "", `/carte/${cibleRegion.slug}`);
      basculer(cibleRegion.slug);
    }
    const cible = m[2] ? lireAncre(m[2], cibleRegion) : null;
    if (cible && enVol.current) ficheApres.current = cible;
    else if (cible) {
      setCarrousel(false);
      setFiche(cible);
    }
    return true;
  }

  const etape = (s: string) => {
    const c = contenus.find((x) => x.slug === s);
    return { slug: s, carte: c?.carte, points: c?.epingles ?? [] };
  };
  const ouvreAnimal = (a: RegionContenu["animaux"][number]) => setFiche({ type: "animal", slug: a.slug });
  const decorVisible = !carrousel && !fiche;
  const enVoyage = voyage !== null || atterrit;

  // Retour à la France : elle repartira de la vue actuelle de la région, puis reculera.
  // En plein voyage, la caméra de la région ne correspond pas à l'image : on repart de la vue du voyage.
  function versLaFrance() {
    const v = moteur.current?.vue();
    const vue = enVol.current ? vueVoyage.current : v && versFrance(courant.current, v);
    if (vue) poserPassage({ vers: "france", slug: courant.current, vue, src: carteFranceAdaptee().src });
  }

  let corps: ReactNode = null;
  let etiquette = "";
  if (fiche?.type === "animal") {
    const a = contenu.animaux.find((x) => x.slug === fiche.slug);
    if (a) {
      etiquette = `Fiche : ${a.nom}`;
      corps = a.fiche ? (
        <FicheAnimal animal={a} fiche={a.fiche} onFermer={fermerFiche} />
      ) : (
        <FicheBientot
          animal={a}
          onFermer={fermerFiche}
          onVoirAnimaux={() => {
            fermerFiche();
            setCarrousel(true);
          }}
        />
      );
    }
  } else if (fiche?.type === "habitat") {
    const h = contenu.habitats.find((x) => x.slug === fiche.slug);
    if (h) {
      etiquette = `Fiche habitat : ${h.titre.replace("\n", " ")}`;
      corps = <FicheHabitat habitat={h} onFermer={fermerFiche} />;
    }
  } else if (fiche?.type === "association") {
    const a = contenu.associations.find((x) => x.slug === fiche.slug);
    if (a) {
      etiquette = `Fiche association : ${a.nom}`;
      corps = <FicheAssociation association={a} onFermer={fermerFiche} />;
    }
  }

  return (
    <>
      <BarreCarte
        index={index}
        retour={{ href: "/carte", label: "Retour à la carte de France", avant: versLaFrance }}
        libelleSurvol={`${contenu.nom}, France`}
        onSuggestion={ouvrirDepuisRecherche}
        onBientot={annoncer}
        patte={
          contenu.animaux.length > 0
            ? { actif: carrousel, onBasculer: () => (carrousel ? fermerCarrousel() : setCarrousel(true)), controle: ID_CARROUSEL }
            : undefined
        }
        patteRef={patte}
      />
      <main className="relative h-dvh overflow-hidden bg-foret-950">
        <h1 className="sr-only">{contenu.nom}</h1>
        <SceneRegion
          key={`${contenu.slug}-${entree.n}`}
          contenu={contenu}
          actif={decorVisible && !enVoyage}
          assombri={!decorVisible}
          onEpingle={(type, cible) => setFiche({ type, slug: cible })}
          choisi={fiche && fiche.type !== "animal" ? `${fiche.type}-${fiche.slug}` : null}
          glisse={parVoyage ? APRES_VOYAGE : undefined}
          moteurRef={moteur}
        />
        {atterrit && arrivee && (
          <Atterrissage
            key={entree.n}
            src={arrivee.src}
            vue={arrivee.vue}
            slug={arrivee.slug}
            pret={() => document.querySelector<HTMLImageElement>("main .camera-monde img")?.decode() ?? Promise.resolve()}
            onFin={() => {
              setAtterrit(false);
              finirPassage();
            }}
          />
        )}
        {voyage && (
          <Voyage
            key={`${voyage.de}>${voyage.vers}`}
            de={etape(voyage.de)}
            vers={etape(voyage.vers)}
            src={voyage.src}
            depart={() => moteur.current?.vue() ?? null}
            onCouvert={() => {
              setParVoyage(true);
              setSlug(voyage.vers);
            }}
            pret={() => document.querySelector<HTMLImageElement>("main .camera-monde img")?.decode() ?? Promise.resolve()}
            onFin={finVoyage}
            vueRef={vueVoyage}
          />
        )}
        <ChangerRegion voisines={voisinesCotes} actif={decorVisible && !enVoyage} onAller={aller} />

        {contenu.bientot && (
          <p
            className={`pointer-events-none fixed bottom-[clamp(14px,2.1vw,40px)] left-[clamp(14px,2.1vw,40px)] z-20 max-w-[min(420px,calc(100vw-28px))] rounded-[10px] border-[4.5px] border-ecorce bg-sable px-[clamp(14px,1.2vw,24px)] py-[clamp(8px,0.7vw,14px)] font-ui text-[clamp(15px,1.05vw,20px)] tracking-[0.02em] text-ecorce shadow-[2px_4px_4px_0px_rgba(0,0,0,0.25)] transition-opacity duration-300 motion-reduce:transition-none ${voisinesCotes.bas ? "max-md:bottom-[calc(14px+44px*2+26px)]" : "max-md:bottom-[calc(14px+clamp(44px,2.6vw,50px)+12px)]"} ${decorVisible && !enVoyage ? "" : "opacity-0"}`}
          >
            <span className="font-display text-[1.15em]">Bientôt</span>
            <span className="mx-2" aria-hidden>
              ·
            </span>
            On prépare les animaux de cette région.
          </p>
        )}

        {carrousel && (
          <Carrousel
            id={ID_CARROUSEL}
            titre={`Animaux de la région ${contenu.nom}`}
            animaux={contenu.animaux}
            masque={fiche !== null}
            onChoisir={ouvreAnimal}
            onFermer={fermerCarrousel}
          />
        )}

        <Fenetre ouverte={corps !== null} onFermer={fermerFiche} etiquette={etiquette}>
          {corps}
        </Fenetre>
        <Annonce annonce={annonce} />
      </main>
    </>
  );
}
