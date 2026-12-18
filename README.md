# Vessel Games — proyecto nuevo (prototipo, sin desplegar)

Stack: **Vite + Svelte 5** (menor peso que React). Code splitting por sección:
cada sección es un chunk aparte que solo carga al entrar. Sin intervalos ni
guardias permanentes. Imágenes `loading="lazy"` a 320px.

## Correr
```bash
npm install
npm run dev      # desarrollo
npm run build    # producción en dist/
npm run preview  # probar el build
```

## Datos reales (misma base, sin inventar precios/portadas)
- Xbox One/Series (código): Supabase `vg_xbox_games`, paginado 24 en servidor.
- Xbox Cuentas: Supabase `vg_xbox_tr`, paginado 24 en servidor, sidebar
  abreviada (Todos / Xbox Clásico / Xbox 360 / Xbox One / Xbox Series) + precio,
  búsqueda, orden, ficha y carrito con mínimo $200 en cuenta nueva.
- COINS / Streaming / Software / Redes: Supabase `products` por categoría.
- Actas Gob: Supabase `vg_actas_precios` (127 trámites).
- Fortnite: fortnite-api.com tienda del día (precio = pavos × $0.12, verificar regla).
- Inicio: ofertas código ≤$300 + Xbox Cuentas, consultas limitadas a 12.

## Medición (build 2026-12-18)
- JS inicial: **61 KB (24 KB gzip)** + CSS 3.8 KB (1.5 KB gzip).
- Cada sección extra: 1–3 KB. Vesselito: 22 KB.
- Tienda actual: index.html de **4.8 MB** con cientos de scripts e intervalos.
- Primera carga nueva ≈ **50 KB gzip** contra ~4.8 MB: ~95× menos.

## Pendiente antes de producción (decisión de Miguel)
Login/panel/checkout/pagos, Game Pass editor, tokens, hero GTA/Office,
banners por sección con poses Vesselito, SEO/URLs limpias, dominio.
No subir a GitHub/Vercel sin su visto bueno.

Capturas: inicio-pc.png, cuentas-pc.png, streaming-pc.png, inicio-movil.png
(portadas externas no cargan en el navegador headless de este entorno;
en un navegador normal cargan de store-images.microsoft.com).
