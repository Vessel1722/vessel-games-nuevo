<script>import {mxn,img,addCart} from './data.js';let {item,onopen}= $props();</script>
<article class="card"><button class="cover" onclick={()=>onopen?.(item)}>{#if item.image}<img loading="lazy" decoding="async" width="320" height="320" src={img(item.image)} alt={item.title}>{:else}<span class="noimg">VESSEL GAMES</span>{/if}</button>
<div class="body"><small>{item.tag||''}</small><h3>{item.title}</h3><div class="price">{item.from?'Desde ':''}{mxn(item.price)}{#if item.list}<s>{mxn(item.list)}</s>{/if}</div>
<button class="add" onclick={()=>addCart(item)}>+ Agregar</button></div></article>
