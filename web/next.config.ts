import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Dashboard é 100% dinâmico/autenticado (dados pessoais por request) — sem
  // ganho do cache de componentes experimental do Next 16, só atrito.
  output: "standalone",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
