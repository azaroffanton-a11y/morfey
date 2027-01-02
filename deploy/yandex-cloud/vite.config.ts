import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
export default defineConfig(({ mode }) => ({
  root,
  resolve: { alias: [
    { find: "@", replacement: `${root}src` },
    { find: "entities/lib/decode.js", replacement: `${root}node_modules/entities/lib/decode.js` },
    { find: "entities/lib/encode.js", replacement: `${root}node_modules/entities/lib/encode.js` },
    { find: /^entities$/, replacement: `${root}node_modules/entities` },
  ], dedupe: ["react", "react-dom"] },
  define: {
    ...Object.fromEntries(Object.entries(loadEnv(mode, root, "VITE_")).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
    // This build signs in against the service's own backend, never the preview's.
    "import.meta.env.VITE_ACCOUNT": JSON.stringify("own"),
  },
  plugins: [
    tanstackStart({ server: { entry: "server-node" } }),
    react(), tailwindcss(),
    nitro({ preset: "node-server", entry: `${root}deploy/yandex-cloud/node-entry.ts`,
      alias: { "@": `${root}src` },
      output: { dir: `${root}dist-node`, serverDir: `${root}dist-node/server`, publicDir: `${root}dist-node/public` },
    }),
  ],
}));
