/**
 * Vite configuration for PDF Keyword Highlighter.
 * 
 * Configures the build tool with React plugin and sets the development server port.
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173, // Default Vite dev server port
  },
});

