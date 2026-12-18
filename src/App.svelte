<script>
import {cart,removeCart,mxn,img,addCart} from './data.js';
const secs=[['inicio','Inicio'],['fortnite','Fortnite'],['xbox','Xbox One/Series'],['cuentas','Xbox Cuentas'],['coins','COINS'],['streaming','Streaming'],['software','Software'],['actas','Actas Gob'],['redes','Redes']];
let sec=$state(location.hash.slice(1)||'inicio'),Comp=$state(null),showCart=$state(false),detail=$state(null),items=$state([...cart]);
async function load(s){sec=s;location.hash=s;detail=null;
 if(s==='inicio')Comp=(await import('./sections/Inicio.svelte')).default;
 else if(s==='xbox')Comp=(await import('./sections/Xbox.svelte')).default;
 else if(s==='cuentas')Comp=(await import('./sections/Cuentas.svelte')).default;
 else if(s==='actas')Comp=(await import('./sections/Actas.svelte')).default;
 else if(s==='fortnite')Comp=(await import('./sections/Fortnite.svelte')).default;
 else Comp=(await import('./sections/Productos.svelte')).default;}
load(sec);addEventListener('cart',()=>items=[...cart]);
const props={coins:{cat:'gaming',title:'COINS',sub:'Diamantes, CODPoints, Pavos, Robux y más · Recarga por ID',color:'#facc15'},
streaming:{cat:'streaming',title:'STREAMING',sub:'Netflix, MAX, Crunchyroll y más',color:'#ef4444'},
software:{cat:'software',title:'SOFTWARE',sub:'Office, Windows, antivirus e IA',color:'#60a5fa'},
redes:{cat:'redes',title:'REDES',sub:'Seguidores, likes y comentarios',color:'#ec4899'}};
let cuentaTotal=$derived(items.filter(x=>x.cuenta).reduce((a,x)=>a+x.price,0));
let total=$derived(items.reduce((a,x)=>a+x.price,0));
</script>
<header><button class="logo" onclick={()=>load('inicio')}><img src="/vesselito.webp" alt="" width="44" height="44"><span>VESSEL <b>GAMES</b><small>TU PRÓXIMA PARTIDA EMPIEZA AQUÍ</small></span></button>
<button class="cartbtn" onclick={()=>showCart=true}>Carrito <em>{items.length}</em></button></header>
<nav>{#each secs as [id,label]}<button class:on={sec===id} onclick={()=>load(id)}>{label}</button>{/each}</nav>
<main>{#if Comp}<Comp {...(props[sec]||{})} onopen={x=>detail=x} go={load}/>{:else}<p>Cargando…</p>{/if}</main>
<footer>VESSEL GAMES · Precios en MXN · Entrega inmediata</footer>
{#if detail}<div class="overlay" role="dialog"><div class="modal"><button class="x" onclick={()=>detail=null}>×</button>
{#if detail.image}<img src={img(detail.image,480)} alt={detail.title}>{/if}<small>{detail.tag||''}</small><h2>{detail.title}</h2>
{#if detail.options}{#each detail.options as o}<button class="opt" onclick={()=>addCart({...detail,id:detail.id+'-'+o.name,price:o.price,title:detail.title+' — '+o.name})}>{o.name} · {mxn(o.price)} · Agregar</button>{/each}
{:else}<p class="price">{mxn(detail.price)}</p><button class="add" onclick={()=>addCart(detail)}>+ Agregar al carrito</button>{/if}
{#if detail.cuenta}<p class="note">Compra mínima $200 MXN en juegos en cuenta nueva.</p>{/if}</div></div>{/if}
{#if showCart}<div class="overlay"><aside class="drawer"><button class="x" onclick={()=>showCart=false}>×</button><h2>Tu carrito</h2>
{#each items as x}<div class="row"><span>{x.title}<br><b>{mxn(x.price)}</b></span><button onclick={()=>removeCart(x.id)}>Quitar</button></div>{:else}<p>Tu carrito está vacío.</p>{/each}
{#if cuentaTotal>0&&cuentaTotal<200}<p class="note">Compra mínima $200 MXN solo en cuenta nueva: llevas {mxn(cuentaTotal)}, te faltan {mxn(200-cuentaTotal)}.</p>{/if}
<p>Total <b>{mxn(total)}</b></p><button class="add" disabled={!items.length||(cuentaTotal>0&&cuentaTotal<200)}>Ir a pagar</button></aside></div>{/if}
