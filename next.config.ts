import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  images: {
    // une image convertie reste en cache 31 jours au lieu de 4 h : moins de premières conversions lentes
    minimumCacheTTL: 2678400,
  },
  // les fichiers de public/figma partaient en « max-age=0 » : le navigateur les redemandait à chaque visite.
  // L'adresse change à chaque déploiement (paramètre dpl), donc une semaine de cache ne bloque pas une mise à jour.
  async headers() {
    return [
      {
        source: "/figma/:chemin*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
      },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
