<script>import {mxn,img,addCart} from './data.js';let {item,onopen,list=false}= $props();let added=$state(false);
function add(){addCart(item);added=true;setTimeout(()=>added=false,1600)}</script>
<article class="card" class:list>
 <button class="cover" class:contain={item.fit==='contain'} onclick={()=>onopen?.(item)} aria-label={item.title}>
  {#if item.image}<img loading="lazy" decoding="async" width="320" height="320" src={img(item.image)} alt={item.title}>{:else}<span class="noimg">VESSEL<br>GAMES</span>{/if}
  {#if item.badge}<span class="badge">{item.badge}</span>{/if}
 </button>
 <div class="body"><small>{item.tag||''}</small><h3>{item.title}</h3>
 <div class="price">{#if item.from}<span class="from">Desde</span>{/if}<span class="amt">{mxn(item.price)}</span>{#if item.list&&item.list>item.price}<s>{mxn(item.list)}</s>{/if}</div>
 <button class="add" onclick={add}>{added?'✓ Agregado':'+ Agregar'}</button></div>
</article>
