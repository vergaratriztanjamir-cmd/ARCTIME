
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],

  base: "/ARCTIME/",

  server: {
    host: "0.0.0.0",
    port: 5173,
  },

  worker: {
    format: "es",
  },

  build: {
    outDir: "dist",
  },
});
