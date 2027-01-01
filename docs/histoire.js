'use strict';

// La navigation reste utilisable au clavier et se replie sur les petits écrans.
const select = selector => document.querySelector(selector);
const menu = select('#menu');
const nav = select('#nav');
const modes = select('#modes');
const compact = matchMedia('(max-width:980px)');

function toggleNav(open) {
  nav.classList.toggle('mobile', compact.matches);
  nav.hidden = compact.matches && !open;
  menu.hidden = !compact.matches;
  menu.setAttribute('aria-expanded', String(open));
  if (!open) modes.open = false;
}

toggleNav(false);
compact.addEventListener('change', () => toggleNav(false));
menu.addEventListener('click', () => toggleNav(nav.hidden));
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (modes.open) {
    modes.open = false;
    modes.querySelector('summary').focus();
  } else if (compact.matches && !nav.hidden) {
    toggleNav(false);
    menu.focus();
  }
});
function closeOutside(event) {
  if (!nav.contains(event.target) && !menu.contains(event.target)) toggleNav(false);
  else if (!modes.contains(event.target)) modes.open = false;
}
document.addEventListener('click', closeOutside);
document.addEventListener('focusin', closeOutside);


// Chaque chapitre reste lisible et chaque image reste accessible sans script.
const all=s=>Array.from(document.querySelectorAll(s));
const photos=all('.capture');
const dialog=select('#archive'),stage=select('.scroller'),scale=select('#agrandir');
let photo=0;
function zoom(active){
  stage.classList.toggle('large',active);
  scale.setAttribute('aria-pressed',String(active));
  scale.setAttribute('aria-label',active?'Ajuster à la fenêtre':'Taille réelle');
  scale.querySelector('path').setAttribute('d','M17 17l5 5M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M7 10h6'+(active?'':'M10 7v6'));
  stage.scrollTo(0,0);
}
function display(n){
  photo=(n+photos.length)%photos.length;
  const a=photos[photo],label=a.nextElementSibling.textContent,num=(photo+1)+' / '+photos.length;
  const image=stage.querySelector('img');
  image.src=a.href;
  image.alt=a.querySelector('img').alt;
  select('#titreArchive').textContent=num+' · '+label;
  zoom(false);
}
photos.forEach((a,i)=>a.addEventListener('click',e=>{
  if(!dialog.showModal||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  display(i);
  dialog.showModal();
  select('#fermer').focus();
}));
all('.prev,.next').forEach(button=>button.onclick=()=>display(photo+(button.classList.contains('prev')?-1:1)));
{
  dialog.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey || (dialog.open&&stage.classList.contains('large')&&stage.contains(e.target)))return;
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();display(photo+(e.key==='ArrowRight'?1:-1));
  });
  let origin;
  dialog.addEventListener('touchstart',e=>{origin=e.touches.length===1?e.touches[0]:null},{passive:true});
  dialog.addEventListener('touchend',e=>{
    if(!origin||(dialog.open&&stage.classList.contains('large')))return;
    const dx=e.changedTouches[0].clientX-origin.clientX,dy=e.changedTouches[0].clientY-origin.clientY;
    if(Math.abs(dx)>Math.max(52,1.5*Math.abs(dy)))display(photo+(dx<0?1:-1));
    origin=null;
  },{passive:true});
}
select('#fermer').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});
scale.onclick=()=>{zoom(!stage.classList.contains('large'));if(stage.classList.contains('large'))stage.focus()};
dialog.addEventListener('close',()=>zoom(false));



