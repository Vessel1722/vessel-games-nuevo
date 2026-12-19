import {SUPA,ANON} from './config.js';
let clientP=null,current=null,profile=null,admin=false,ready=false;
const listeners=new Set();
export const authState=()=>({user:current,profile,admin,ready});
function emit(){const s=authState();listeners.forEach(f=>f(s));dispatchEvent(new CustomEvent('auth',{detail:s}))}
export function onAuth(f){listeners.add(f);f(authState());return()=>listeners.delete(f)}
export async function sb(){
 if(!clientP)clientP=import('@supabase/supabase-js').then(({createClient})=>createClient(SUPA.startsWith('/')?location.origin+SUPA:SUPA,ANON,{auth:{storageKey:'vg_sb_auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}));
 return clientP;
}
const cleanPhone=v=>String(v||'').replace(/\D/g,'').slice(-10);
async function loadProfile(user){
 profile=null;admin=false;if(!user)return;
 const c=await sb();
 try{const {data}=await c.from('vg_users').select('id,name,phone,email,referral_code,total_purchases,rol').eq('id',user.id).maybeSingle();profile=data||null}catch{}
 if(!profile){
  const meta=user.user_metadata||{};
  profile={id:user.id,name:meta.name||meta.full_name||user.email?.split('@')[0]||'Cliente',phone:meta.phone||'',email:user.email||'',referral_code:'',total_purchases:0};
  try{await c.from('vg_users').upsert({id:user.id,name:profile.name,phone:profile.phone||null,email:profile.email},{onConflict:'id'})}catch{}
 }
 try{const {data}=await c.rpc('is_admin');admin=data===true}catch{admin=false}
 localStorage.setItem('vg_nuevo_user',JSON.stringify({id:user.id,name:profile.name,email:user.email,admin}));
}
export async function initAuth(){
 const c=await sb();
 const {data}=await c.auth.getSession();current=data.session?.user||null;await loadProfile(current);ready=true;emit();
 c.auth.onAuthStateChange(async(_e,session)=>{current=session?.user||null;await loadProfile(current);ready=true;emit()});
 return authState();
}
export async function signInGoogle(){
 const c=await sb();const {error}=await c.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname+'#cuenta',queryParams:{prompt:'select_account'}}});
 if(error)throw error;
}
export async function signInEmail(email,password){
 const c=await sb();const {data,error}=await c.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
 if(error)throw new Error(/Email not confirmed/i.test(error.message)?'Confirma tu correo antes de entrar.':/Invalid login/i.test(error.message)?'Correo o contraseña incorrectos.':error.message);
 current=data.user;await loadProfile(current);ready=true;emit();return authState();
}
export async function signUpEmail({name,email,password,phone}){
 const c=await sb();phone=cleanPhone(phone);
 if(phone){try{const {data}=await c.from('vg_users').select('id').eq('phone',phone).maybeSingle();if(data)throw new Error('Ese WhatsApp ya tiene una cuenta. Inicia sesión.')}catch(e){if(/ya tiene/.test(e.message))throw e}}
 const ref=new URLSearchParams(location.search).get('ref')||localStorage.getItem('vg_ref')||'';
 const {data,error}=await c.auth.signUp({email:email.trim().toLowerCase(),password,options:{emailRedirectTo:location.origin+location.pathname+'#cuenta',data:{name:name.trim(),phone,referral_code:ref||undefined}}});
 if(error)throw new Error(/already registered|already exists/i.test(error.message)?'Ese correo ya tiene cuenta. Inicia sesión.':error.message);
 if(data.session){current=data.user;await loadProfile(current);ready=true;emit()}
 return {needsConfirm:!data.session};
}
export async function resetPassword(email){
 const c=await sb();const {error}=await c.auth.resetPasswordForEmail(email.trim().toLowerCase(),{redirectTo:location.origin+location.pathname+'#cuenta'});
 if(error)throw error;
}
export async function signOut(){const c=await sb();await c.auth.signOut();current=null;profile=null;admin=false;localStorage.removeItem('vg_nuevo_user');emit()}
export async function saveProfile({name,phone}){
 if(!current)throw new Error('Inicia sesión primero.');phone=cleanPhone(phone);
 const c=await sb();const payload={name:name.trim(),phone:phone||null,email:current.email};
 const {error}=await c.from('vg_users').upsert({id:current.id,...payload},{onConflict:'id'});if(error)throw error;
 await c.auth.updateUser({data:{name:payload.name,phone}});
 profile={...profile,...payload};localStorage.setItem('vg_nuevo_user',JSON.stringify({id:current.id,name:profile.name,email:current.email,admin}));emit();return profile;
}
let syncT;
export function syncUserData(cart,favs){
 if(!current)return;clearTimeout(syncT);
 syncT=setTimeout(async()=>{try{const c=await sb();await c.auth.updateUser({data:{vg_cart:cart.slice(0,30),vg_favorites:favs.slice(0,60)}})}catch{}},700);
}
export async function rpc(name,args={}){const c=await sb();const {data,error}=await c.rpc(name,args);if(error)throw error;return data}
export async function table(name){const c=await sb();return c.from(name)}
export {cleanPhone};
