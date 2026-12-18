import {defineConfig} from 'vite';import {svelte} from '@sveltejs/vite-plugin-svelte';
export default defineConfig({plugins:[svelte()],preview:{proxy:{'/api':'https://prueba1-chi-six.vercel.app'}},server:{proxy:{'/api':'https://prueba1-chi-six.vercel.app'}},build:{target:'es2020'}});
