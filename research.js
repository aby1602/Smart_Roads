'use strict';
const toggle=document.querySelector('#toggle-detail');
const panel=document.querySelector('#problem-detail');
toggle.addEventListener('click',()=>{
 const open=toggle.getAttribute('aria-expanded')!=='true';
 toggle.setAttribute('aria-expanded',String(open));
 panel.hidden=!open;
 toggle.firstChild.nodeValue=open?'Hide the findings ':'Explore the findings ';
 toggle.querySelector('span').textContent=open?'−':'+';
 if(open)panel.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});
});
