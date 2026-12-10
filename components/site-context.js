'use client';
import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import Modals from './modals';
import {originalText,useLocale} from './locale';
const Context=createContext(null);
export const money=v=>new Intl.NumberFormat(typeof document!=='undefined'&&document.documentElement.lang==='en'?'en-GB':'ru-RU',{style:'currency',currency:'EUR'}).format((v||0)/100);
export const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function useSite(){return useContext(Context)}
export function SiteProvider({children}){
 const [session,setSession]=useState(null),[modal,setModal]=useState(null),[toast,setToast]=useState(''),[revision,setRevision]=useState(0),[loadError,setLoadError]=useState('');
 const {locale}=useLocale();
 const csrf=useRef(''),timer=useRef(),router=useRouter(),pathname=usePathname();
 const api=useCallback(async(path,body)=>{
  const response=await fetch('/api/'+path,{method:body===undefined?'GET':'POST',headers:{'ngrok-skip-browser-warning':'true',...(body===undefined?{}:{'Content-Type':'application/json','X-CSRF-Token':csrf.current})},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Ошибка сервера');if(data.csrf)csrf.current=data.csrf;return data;
 },[]);
 const notify=useCallback(text=>{setToast(text);clearTimeout(timer.current);timer.current=setTimeout(()=>setToast(''),5500)},[]);
 const refresh=useCallback(async()=>{setLoadError('');const value=await api('me');csrf.current=value.csrf||'';setSession(value);setRevision(v=>v+1);return value},[api]);
 useEffect(()=>{refresh().catch(e=>{setLoadError('Не удалось загрузить страницу');notify(e.message)});return()=>clearTimeout(timer.current)},[refresh,notify]);
 useEffect(()=>{if(!session?.user)return;api('events',{events:[{kind:'page',path:pathname,target:''}]}).catch(()=>{})},[session?.user?.id,pathname,api]);
 useEffect(()=>{if(!session?.user)return;let queue=[];const flush=()=>{if(queue.length){const events=queue;queue=[];api('events',{events}).catch(()=>{})}},click=e=>{const target=e.composedPath().find(n=>n?.matches?.('button,a,[role=button],[role=option]'));if(!target||target.closest?.('[data-no-track]'))return;const href=target.getAttribute('href')||'';queue.push({kind:href.includes('/casino/games/')?'game-open':'click',path:location.pathname,target:(target.getAttribute('aria-label')||originalText(target)).trim().slice(0,100)});if(queue.length>=20)flush()};document.addEventListener('click',click,true);const timer=setInterval(flush,5000);return()=>{clearInterval(timer);document.removeEventListener('click',click,true);flush()}},[session?.user?.id,api]);
 const open=useCallback((name,options={})=>{
  const privateViews=['profile','deposit','withdrawal','account','history','wheel','phone','two-factor'];
  if(privateViews.includes(name)&&!session?.user){setModal({name:'login',next:{name,...options}});return}
  setModal({name,...options});
 },[session]);
 const close=useCallback(()=>setModal(null),[]);
 const claim=useCallback(async(id)=>{const result=await api('bonuses/claim',{id});await refresh();notify('Получено '+money(result.amount)+(result.spins?' + '+result.spins+' FS':''));return result},[api,refresh,notify]);
 const navigate=useCallback(href=>{
  let raw=href.replace(/^#/,''),url=new URL(raw,location.origin);
  if(url.origin!==location.origin&&!/(^|\.)betfury\.(is|com)$/.test(url.hostname)){window.open(url.href,'_blank','noopener,noreferrer');return}
  const next=(url.pathname.replace(/^\/ru(?=\/|$)/,'')||'/')+url.search;
  if(/\/casino\/games\/|\/lootboxes\/play\/|^\/futures/.test(next)){open('info',{title:'Раздел игры',body:'Игровые движки и ставки исключены из этого проекта.'});return}
  router.push(next);close();
 },[router,open,close]);
 useEffect(()=>{const ref=new URLSearchParams(location.search).get('r');if(ref&&/^[A-Za-z0-9_-]{8,40}$/.test(ref)){api('referrals/resolve?code='+encodeURIComponent(ref)).then(v=>{if(v.valid)localStorage.setItem('fury-referral',ref)}).catch(()=>{})}if(location.hash.startsWith('#/')){const old=location.hash.slice(1);history.replaceState(null,'',location.pathname+location.search);router.replace(old)}},[router,api]);
 return <Context.Provider value={{locale,session,user:session?.user,ready:session!==null,loadError,api,refresh,revision,open,close,modal,notify,claim,navigate}}>{children}<Modals/>{toast&&<div id="toast" role="status">{toast}</div>}</Context.Provider>;
}
