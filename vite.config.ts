import tailwindcss from '@tailwindcss/vite';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const appRoot = path.resolve(__dirname, 'Proyecto_Inventario_Vivo_Conaltura');
const distDir = path.resolve(__dirname, 'dist');

export default defineConfig(() => {
  return {
    root: appRoot,
    base: './',
    build: {
      outDir: distDir,
      emptyOutDir: true,
    },
    plugins: [
      tailwindcss(),
      {
        name: 'copy-static-app-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error || !fs.existsSync(distDir)) {
            return;
          }
          for (const folder of ['lib', 'data', 'js']) {
            const srcFolder = path.join(appRoot, folder);
            const destFolder = path.join(distDir, folder);
            if (fs.existsSync(srcFolder)) {
              fs.cpSync(srcFolder, destFolder, {recursive: true, force: true});
            }
          }
        },
      },
    ],
    server: {
      port: 3000,
      host: '0.0.0.0',
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
