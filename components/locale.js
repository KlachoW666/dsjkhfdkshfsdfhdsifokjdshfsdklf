'use client';
import {createContext,useCallback,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';
const Context=createContext(null),texts=new WeakMap(),attributes=new WeakMap(),roots=new Map();
let language='ru',dictionary={},patterns=[],numeric=new Map();
const normalize=s=>s.replace(/\s+/g,' ').trim();
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function translate(value,locale=language){
 if(locale!=='en'||typeof value!=='string'||!/[А-Яа-яЁё]/.test(value))return value;
 const key=normalize(value);let result=dictionary[key];
 if(result===undefined)for(const [re,target]of patterns){const m=key.match(re);if(m){result=target.replace(/\{([^}]+)\}/g,(_,k)=>m.groups?.[k]??'{'+k+'}');break}}
 if(result===undefined){const numbers=key.match(/\d+(?:[.,]\d+)?/g)||[],template=numeric.get(key.replace(/\d+(?:[.,]\d+)?/g,'#'));if(template)result=template.replace(/\{n(\d+)\}/g,(_,i)=>numbers[i])}
 if(result===undefined)return value;
 return value.slice(0,value.indexOf(value.trim()))+result+value.slice(value.trimEnd().length);
}
function excluded(element){return !element||element.closest('script,style,svg,textarea,code,[data-no-translate],[contenteditable=true],.chat-message__body,.local-support article p')}
function text(node){if(excluded(node.parentElement))return;const current=node.data,previous=texts.get(node),original=previous&&current===previous.output?previous.original:current,output=translate(original);texts.set(node,{original,output});if(current!==output)node.data=output}
function element(node){
 if(excluded(node))return;
 for(const name of ['placeholder','title','aria-label','alt'])if(node.hasAttribute(name)){
  const current=node.getAttribute(name),all=attributes.get(node)||{},previous=all[name],original=previous&&previous.output===current?previous.original:current,output=translate(original);all[name]={original,output};attributes.set(node,all);if(current!==output)node.setAttribute(name,output);
 }
 if(node.shadowRoot)watchTranslations(node.shadowRoot);
}
function scan(root){if(root.nodeType===3){text(root);return}if(root.nodeType===1)element(root);const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode())if(n.nodeType===3)text(n);else element(n)}
export function watchTranslations(root){
 if(!roots.has(root)){const observer=new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')text(r.target);else if(r.type==='attributes')element(r.target);else r.addedNodes.forEach(scan)}});observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label','alt']});roots.set(root,observer)}
 scan(root);return()=>{roots.get(root)?.disconnect();roots.delete(root)};
}
export function originalText(element){const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);let out='',n;while(n=walker.nextNode())out+=texts.get(n)?.original??n.data;return out}
export function useLocale(){return useContext(Context)}
export function LocaleProvider({children}){
 const [locale,setLocale]=useState('ru'),[ready,setReady]=useState(false),current=useRef('ru');
 useLayoutEffect(()=>{let active=true;const saved=localStorage.getItem('betnext-language')==='en'?'en':'ru';current.current=saved;setLocale(saved);document.documentElement.lang=saved;
  Promise.all(['/locales/original-en.json','/locales/custom-en.json','/locales/cms-en.json'].map(url=>fetch(url).then(r=>r.ok?r.json():{}))).then(values=>{if(!active)return;dictionary=Object.assign({},...values);for(const [key,target]of Object.entries(dictionary)){const a=key.match(/\d+(?:[.,]\d+)?/g),b=target.match(/\d+(?:[.,]\d+)?/g);if(a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i])){let i=0;numeric.set(key.replace(/\d+(?:[.,]\d+)?/g,'#'),target.replace(/\d+(?:[.,]\d+)?/g,()=>'{n'+i+++'}'))}}patterns=Object.entries(dictionary).filter(([k])=>k.includes('{')).map(([key,target])=>{const seen=new Set();const source=key.split(/(\{[^}]+\})/).map(part=>{if(!part.startsWith('{'))return escape(part);const name=part.slice(1,-1).replace(/\W/g,'_');if(seen.has(name))return '\\k<'+name+'>';seen.add(name);return '(?<'+name+'>.+?)'}).join('');return [new RegExp('^'+source+'$'),target]});language=current.current;watchTranslations(document.body);setReady(true)}).catch(()=>{if(active)setReady(true)});
  return()=>{active=false;for(const observer of roots.values())observer.disconnect();roots.clear()};
 },[]);
 const changeLocale=useCallback(next=>{if(!['ru','en'].includes(next))return;language=next;current.current=next;localStorage.setItem('betnext-language',next);document.cookie='betnext_language='+next+'; Path=/; Max-Age=31536000; SameSite=Lax';document.documentElement.lang=next;setLocale(next);for(const root of roots.keys())scan(root);window.dispatchEvent(new Event('betnext-language-change'))},[]);
 useEffect(()=>{const sync=e=>{if(e.key==='betnext-language')changeLocale(e.newValue)};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync)},[changeLocale]);
 return <Context.Provider value={{locale,changeLocale,ready,t:value=>translate(value,locale)}}><div style={!ready&&locale==='en'?{visibility:'hidden'}:undefined}>{children}</div></Context.Provider>;
}
export function LanguagePicker({compact=false}){
 const {locale,changeLocale}=useLocale(),[open,setOpen]=useState(false),ref=useRef();
 useEffect(()=>{if(!open)return;const close=e=>{if(!ref.current?.contains(e.target))setOpen(false)},key=e=>{if(e.key==='Escape')setOpen(false)};document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key)}},[open]);
 return <div className={'language-picker'+(compact?' compact':'')} ref={ref} data-no-translate><button type="button" className="language-trigger" aria-haspopup="listbox" aria-expanded={open} aria-label={locale==='ru'?'Язык интерфейса':'Interface language'} onClick={()=>setOpen(!open)}><img src={'/assets/flags/'+(locale==='ru'?'ru':'gb')+'.svg'} alt=""/><span>{locale==='ru'?'Русский':'English'}</span><svg viewBox="0 0 24 24" width="16" height="16"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg></button>{open&&<div className="language-options" role="listbox" aria-label="Language">{[['ru','Русский','ru'],['en','English','gb']].map(([code,label,flag])=><button key={code} type="button" role="option" aria-selected={locale===code} onClick={()=>{changeLocale(code);setOpen(false)}}><img src={'/assets/flags/'+flag+'.svg'} alt=""/><span>{label}</span>{locale===code&&<span className="language-check">✓</span>}</button>)}</div>}</div>;
}
