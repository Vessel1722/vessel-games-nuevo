<script>
/* Mapa híbrido de visitas (opción D elegida por Miguel):
   mundo por país + zoom de México por estado y ciudad.
   Consume las MISMAS filas de vg_analytics_events que ya carga
   Analítica (mismo conteo que las barras: todos los eventos
   cargados); no recolecta ni inventa datos. Los paths son SVG
   simplificados propios (map-world.js / map-mexico.js). */
import {WORLD_VIEWBOX, WORLD_PATHS} from './map-world.js';
import {MX_VIEWBOX, MX_PATHS, MX_CITIES} from './map-mexico.js';
let {rows = []} = $props();

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/* Nombre en los datos (ipwho, inglés o español) -> nombre en el GeoJSON */
const COUNTRY_ALIAS = {
 'united states': 'United States of America', 'usa': 'United States of America',
 'ee. uu.': 'United States of America', 'reino unido': 'United Kingdom',
 'gran bretana': 'United Kingdom', 'alemania': 'Germany', 'espana': 'Spain',
 'francia': 'France', 'italia': 'Italy', 'paises bajos': 'Netherlands',
 'holanda': 'Netherlands', 'corea del sur': 'South Korea', 'corea': 'South Korea',
 'rusia': 'Russia', 'japon': 'Japan', 'brasil': 'Brazil', 'canada': 'Canada',
 'peru': 'Peru', 'turquia': 'Turkey', 'nueva zelanda': 'New Zealand',
 'sudafrica': 'South Africa', 'egipto': 'Egypt', 'marruecos': 'Morocco',
 'filipinas': 'Philippines', 'tailandia': 'Thailand', 'republica dominicana': 'Dominican Republic'
};
const countryName = raw => {
 const n = norm(raw);
 if (!n) return '';
 if (COUNTRY_ALIAS[n]) return COUNTRY_ALIAS[n];
 return Object.keys(WORLD_PATHS).find(k => norm(k) === n) || '';
};
const STATE_ALIAS = {
 'mexico city': 'Distrito Federal', 'ciudad de mexico': 'Distrito Federal',
 'cdmx': 'Distrito Federal', 'distrito federal': 'Distrito Federal',
 'state of mexico': 'México', 'estado de mexico': 'México', 'edomex': 'México',
 'michoacan': 'Michoacán de Ocampo', 'veracruz': 'Veracruz de Ignacio de la Llave',
 'coahuila': 'Coahuila de Zaragoza'
};
const stateName = raw => {
 const n = norm(raw);
 if (!n) return '';
 if (STATE_ALIAS[n]) return STATE_ALIAS[n];
 return Object.keys(MX_PATHS).find(k => norm(k) === n) || '';
};
const isMX = r => countryName(r.country) === 'Mexico';

/* Escala de marca: morado profundo -> morado -> menta (raíz cuadrada,
   porque México concentra casi todo y en lineal no se vería el resto) */
const STOPS = [[0, [30, 13, 62]], [0.5, [124, 58, 237]], [1, [34, 241, 209]]];
function shade(v, max) {
 if (!v || !max) return '#161a2b';
 const t = Math.sqrt(v / max);
 let a = STOPS[0], b = STOPS[STOPS.length - 1];
 for (let i = 0; i < STOPS.length - 1; i++) if (t >= STOPS[i][0] && t <= STOPS[i + 1][0]) { a = STOPS[i]; b = STOPS[i + 1]; break; }
 const f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
 const c = a[1].map((x, i) => Math.round(x + (b[1][i] - x) * f));
 return `rgb(${c[0]},${c[1]},${c[2]})`;
}

let byCountry = $derived.by(() => {
 const m = new Map();
 for (const r of rows) { const k = countryName(r.country); if (k) m.set(k, (m.get(k) || 0) + 1); }
 return m;
});
let maxCountry = $derived(Math.max(1, ...byCountry.values()));
let mxRows = $derived(rows.filter(isMX));
let byState = $derived.by(() => {
 const m = new Map();
 for (const r of mxRows) { const k = stateName(r.region); if (k) m.set(k, (m.get(k) || 0) + 1); }
 return m;
});
let maxState = $derived(Math.max(1, ...byState.values()));
let byCity = $derived.by(() => {
 const m = new Map();
 for (const r of mxRows) { const k = String(r.city || '').trim(); if (k) m.set(k, (m.get(k) || 0) + 1); }
 return m;
});
let topCitiesMX = $derived([...byCity].sort((a, b) => b[1] - a[1]).slice(0, 8));
let maxCity = $derived(Math.max(1, ...byCity.values()));
let cityDots = $derived.by(() => {
 const out = [];
 for (const [name, xy] of Object.entries(MX_CITIES)) {
  const v = byCity.get(name) || [...byCity].find(([k]) => norm(k) === norm(name))?.[1] || 0;
  if (v) out.push({name, x: xy[0], y: xy[1], v, r: 3.5 + 10 * Math.sqrt(v / maxCity)});
 }
 return out.sort((a, b) => b.v - a.v);
});
let sel = $state('');
const pick = (label, v) => { sel = `${label}: ${v} eventos`; };
</script>

{#if rows.length}
<div class="amap-grid">
 <section class="amap-card">
  <h4>Mapa mundial · por país</h4>
  <div class="amap">
   <svg viewBox={WORLD_VIEWBOX} role="img" aria-label="Mapa mundial de visitas">
    {#each Object.entries(WORLD_PATHS) as [name, d]}
     <path {d} fill={shade(byCountry.get(name) || 0, maxCountry)} fill-rule="evenodd"
       onclick={() => pick(name, byCountry.get(name) || 0)}><title>{name}: {byCountry.get(name) || 0} eventos</title></path>
    {/each}
   </svg>
  </div>
  <div class="amap-legend"><span>Menos</span><i></i><span>Más</span></div>
  {#if sel}<p class="amap-sel"><b>{sel}</b></p>{/if}
 </section>
 <section class="amap-card">
  <h4>México · por estado y ciudad</h4>
  <div class="amap">
   <svg viewBox={MX_VIEWBOX} role="img" aria-label="Mapa de México por estado">
    {#each Object.entries(MX_PATHS) as [name, d]}
     <path {d} fill={shade(byState.get(name) || 0, maxState)} fill-rule="evenodd"
       onclick={() => pick(name, byState.get(name) || 0)}><title>{name}: {byState.get(name) || 0} eventos</title></path>
    {/each}
    {#each cityDots as c}
     <circle cx={c.x} cy={c.y} r={c.r} onclick={() => pick(c.name, c.v)}><title>{c.name}: {c.v} eventos</title></circle>
    {/each}
   </svg>
  </div>
  {#each topCitiesMX as [k, v]}
   <div class="bar-row"><span>{k}</span><i style="width:{Math.max(4, v / (topCitiesMX[0]?.[1] || 1) * 100)}%"></i><b>{v}</b></div>
  {:else}<p class="desc">Sin ciudades de México en los datos cargados.</p>{/each}
 </section>
</div>
{:else}
<p class="desc">El mapa se pinta cuando cargan los eventos de analítica.</p>
{/if}
