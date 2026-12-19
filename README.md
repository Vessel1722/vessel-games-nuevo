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
- Xbox One/Series (código): Supabase `vg_xbox_games`, paginado 50 en servidor.
- Xbox Cuentas: Supabase `vg_xbox_tr`, paginado 50 en servidor, sidebar
  abreviada (Todos / Xbox Clásico / Xbox 360 / Xbox One / Xbox Series) + precio,
  búsqueda, orden, ficha y carrito con mínimo $200 en cuenta nueva.
- COINS / Redes: Supabase `products` por categoría. Streaming 16 y Software 16
  agrupados como la tienda actual (variantes solo en la ficha; Nord VPN
  disponible, CCleaner $245).
- Actas Gob: Supabase `vg_actas_precios` (127 trámites).
- Fortnite: fortnite-api.com tienda del día (precio = pavos × $0.12, verificar regla).
- Inicio: ofertas código ≤$300 + Xbox Cuentas, consultas limitadas a 12.

## Medición (build 2026-12-18)
- JS inicial: **61 KB (24 KB gzip)** + CSS 3.8 KB (1.5 KB gzip).
- Cada sección extra: 1–3 KB. Vesselito: 22 KB.
- Tienda actual: index.html de **4.8 MB** con cientos de scripts e intervalos.
- Primera carga nueva ≈ **50 KB gzip** contra ~4.8 MB: ~95× menos.

## Pendiente antes de producción (decisión de Miguel)
Login/panel/checkout/pagos, tokens,
banners por sección con poses Vesselito, SEO/URLs limpias, dominio.
Repo independiente: github.com/Vessel1722/vessel-games-nuevo, desplegado en
vessel-games-nuevo.vercel.app (independiente de Prueba1 y producción).
Inicio ya incluye hero rotativo GTA VI $1,350 / Office $120 (precios de
producción verificados 2026-12-18; si la vigilancia sube GTA VI, actualizar
src/sections/Inicio.svelte), Game Pass Trial/Personal leyendo la misma
fuente del panel vía api/gamepass-precios.js, y fila Xbox Cuentas rotando
12 por día. Paridad visual con la tienda actual aplicada 2026-12-18:
sidebar desde arriba con banner a la derecha, paginador estilo Kinguin
[1] de N ›, tarjetas con Comprar morado y precio con MXN.

Capturas: inicio-pc.png, cuentas-pc.png, streaming-pc.png, inicio-movil.png
(portadas externas no cargan en el navegador headless de este entorno;
en un navegador normal cargan de store-images.microsoft.com).


Paridad fina 2026-12-18: Inicio en orden actual (hero PROMOCIÓN/Ver
promoción, recomendado mini COD/Halo/Robux/ML, Cuentas desde $20,
Todo Vessel 12, beneficios 3, ofertas de la semana, tokens, compra
fácil, estadísticas/reseñas, FAQ 7); Xbox filtros excluyentes
One/Series/One-Series con conteos vivos y géneros completos, ORDEN en
sidebar, Game Pass Código MX; Cuentas carruseles por plataforma con
Ver todos y rejilla de 50 al filtrar; Streaming/Software 7 columnas
compactas DESDE la variante mínima con Ver opciones; COINS con sidebar,
CTA por paquete y destacados COD 7,200 / Pavos 2,400 / Halo 2,200 /
Robux 3,000 / FC 12,000; Actas 127 trámites (src/actas-data.js) con
precios editables de vg_actas_precios encima.

## Cuenta, checkout, panel y soporte (2026-12-18)
- Login Google/correo con Supabase Auth de la misma base (`vg_sb_auth`),
  registro, recuperación, perfil en `vg_users`, favoritos/carrito locales +
  sincronizados en metadatos de la cuenta.
- Checkout profesional: datos, métodos reales de `vg_datos_pago`
  (BBVA / Spin by OXXO / Binance Pay cuando Miguel cargó sus datos),
  comprobante, orden por `vg_create_order_v10fixed` con respaldo insert en
  `orders`, chat de entrega y mínimo $200 solo en cuenta nueva.
- Mi cuenta: pedidos/chat, tokens/regalos (`vg_mi_wallet`,
  `vg_mis_recompensas`, `vg_canjear_recompensa`), favoritos, mensajes
  directos, soporte/cotización y datos.
- Panel admin solo si `is_admin()`: Mando, Bandeja con comprobante/chat/
  entrega/selector manual-Kinguin-SMMTurk, Secciones editables sobre las
  mismas tablas que lee la tienda, mensajes y analítica/mapa de visitas
  desde `vg_analytics_events`.
- Analítica ligera diferida: page_view por sección con ciudad/país en caché.

### Configuración que debe confirmar Miguel
1. Supabase Auth → URL Configuration: agregar
   `https://vessel-games-nuevo.vercel.app/**` (y localhost si prueba local)
   a Redirect URLs para Google/correo.
2. En `vg_datos_pago`, completar/activar BBVA, Spin by OXXO y Binance Pay;
   sin número cargado el checkout no deja cobrar por ese método.
3. Confirmar RLS de escritura admin en tablas editables y
   `vg_gamepass_precios`; si falta, el panel avisa y no finge guardado.
4. Decidir segundo admin y activar automáticas Kinguin/SMMTurk solo con
   saldo, prueba chica y confirmación de que Proceso = pago verificado.
