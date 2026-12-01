import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' + HashRouter means it works on GitHub Pages at any path (e.g. user.github.io/tattoo-manager/)
export default defineConfig({ plugins: [react()], base: './' });
