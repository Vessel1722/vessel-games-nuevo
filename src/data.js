import {SUPA,ANON} from './config.js';
export const mxn=n=>'$'+Number(n||0).toLocaleString('es-MX')+' MXN';
export const img=(u,w=320)=>!u?'':u.includes('store-images')?u.split('?')[0]+`?w=${w}&h=${w}&format=jpg`:u;
const cache=new Map();
export async function getJSON(url,opts){if(cache.has(url))return cache.get(url);const r=await fetch(url,opts);if(!r.ok)throw new Error(r.status);const d=await r.json();cache.set(url,d);return d}
export const supa=(t,q='')=>getJSON(`${SUPA}/rest/v1/${t}?${q}`,{headers:{apikey:ANON,Authorization:'Bearer '+ANON}});
export const products=cat=>supa('products',`select=id,title,category,image,options,badge,description&active=eq.true&category=eq.${cat}&order=sort_order.asc&limit=200`);
export const minPrice=p=>Math.min(...(p.options||[{price:0}]).map(o=>+o.price||Infinity));
export let cart=JSON.parse(localStorage.getItem('vg_nuevo_cart')||'[]');
export const saveCart=()=>localStorage.setItem('vg_nuevo_cart',JSON.stringify(cart));
export function addCart(item){if(!cart.find(x=>x.id===item.id))cart.push(item);saveCart();dispatchEvent(new CustomEvent('cart'))}
export function removeCart(id){cart=cart.filter(x=>x.id!==id);saveCart();dispatchEvent(new CustomEvent('cart'))}

export async function supaCount(t,q){const r=await fetch(`${SUPA}/rest/v1/${t}?${q}`,{headers:{apikey:ANON,Authorization:'Bearer '+ANON,Prefer:'count=exact'}});const total=+((r.headers.get('content-range')||'').split('/')[1]||0);return{rows:await r.json(),total}}
