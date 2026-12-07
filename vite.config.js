import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],

  server: {
    allowedHosts: [
      "semi-venue-reed-herbs.trycloudflare.com",
    ],
  },

  preview: {
    allowedHosts: [
      "ncleu-170-0-153-212.run.pinggy-free.link",
      "ofqlw-170-0-153-212.free.pinggy.net",
    ],
  },
});