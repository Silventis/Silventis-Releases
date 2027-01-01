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

// Les variantes d’accents, de casse et d’apostrophes donnent les mêmes résultats.
const normalizeName = value => value.normalize('NFD')
  .replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const gallery = select('.gallery');
const cards = Array.from(gallery.children, element => ({
  element,
  name: normalizeName(element.dataset.name + ' ' + element.dataset.latin),
  group: element.dataset.group
}));
const search = select('#nom');
const filters = [...document.querySelectorAll('[data-filter]')];
const pager = select('#pages');
const size = 12;
let group = '';
let current = 1;

function address(page) {
  const url = new URL(location.href);
  url.hash = 'catalogue';
  url.search = '';
  if (group) url.searchParams.set('groupe', group);
  if (search.value.trim()) url.searchParams.set('q', search.value.trim());
  if (page > 1) url.searchParams.set('page', page);
  return url;
}

function pageLink(page, label, title, disabled = false) {
  const link = document.createElement(disabled || page === current ? 'span' : 'a');
  link.textContent = label;
  link.setAttribute('aria-label', title);
  if (disabled) link.setAttribute('aria-disabled', 'true');
  else if (page === current) link.setAttribute('aria-current', 'page');
  else {
    link.href = address(page);
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      render(page, 'pushState');
      select('#catalogue').scrollIntoView();
      gallery.querySelector('li:not([hidden]) a').focus({preventScroll:true});
    });
  }
  pager.append(link);
}

function render(requested, method) {
  const terms = normalizeName(search.value).split(' ');
  const results = cards.filter(item => (!group || item.group === group)
    && terms.every(term => item.name.includes(term)));
  const count = results.length;
  const total = Math.ceil(count / size);
  current = Math.max(1, Math.min(requested, total));
  const start = (current - 1) * size;
  const visible = new Set(results.slice(start, start + size));
  for (const card of cards) card.element.hidden = !visible.has(card);
  for (const filter of filters) filter.setAttribute('aria-pressed', String(group === filter.dataset.filter));

  select('#empty').hidden = count !== 0;
  select('#status').textContent = count > 1
    ? 'Essences ' + (start + 1) + ' à ' + (start + visible.size) + ' sur ' + count
    : count ? '1 essence' : 'Aucune essence';
  pager.replaceChildren();
  pager.hidden = total < 2;
  if (total > 1) {
    pageLink(current - 1, '‹', 'Page précédente', current === 1);
    for (let i = 1; i <= total; i++) pageLink(i, String(i), 'Page ' + i);
    pageLink(current + 1, '›', 'Page suivante', current === total);
  }

  // Les liens relatifs fonctionnent aussi en ouvrant le dossier hors connexion.
  if (method && location.protocol !== 'file:') history[method](null, '', address(current));
}

function restore() {
  const params = new URLSearchParams(location.search);
  group = filters.find(f => f.dataset.filter === params.get('groupe'))?.dataset.filter || '';
  search.value = params.get('q') || '';
  render(parseInt(params.get('page'), 10) || 1);
}
window.addEventListener('popstate', restore);
search.addEventListener('input', () => render(1, 'replaceState'));
for (const filter of filters) filter.addEventListener('click', () => {
  group = filter.dataset.filter;
  render(1, 'replaceState');
});
select('#empty button').addEventListener('click', () => {
  group = '';
  search.value = '';
  render(1, 'replaceState');
  search.focus();
});
select('.tools').hidden = false;
restore();


// L’agrandissement reprend les images et les crédits présents dans la page.
// Sans boîte de dialogue, chaque série reste intégralement visible.
const viewer = select('dialog');
if (typeof viewer.showModal === 'function') {
  // Limiter les demandes aux cartes proches de l’écran, y compris après un filtre.
  // Les sources HTML restent disponibles pour l’indexation et sans JavaScript.
  if ('IntersectionObserver' in window) {
    const previews = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting || target.closest('li').hidden) continue;
        target.classList.add('in-range');
        previews.unobserve(target);
      }
    }, {rootMargin:'48px 0px'});
    for (const {element} of cards) previews.observe(element.querySelector('.card'));
    gallery.classList.add('progressive');
  }

  const stage = select('#photo');
  const thumbs = select('#thumbs');
  const intro = select('#apercu');
  const explore = select('#explore');
  let activeViews = [];
  let activeIndex = 0;
  let opener;
  let touchStart;
  let pendingURL;

  function display(index) {
    activeIndex = (index + activeViews.length) % activeViews.length;
    const view = activeViews[activeIndex];
    const source = view.querySelector('img');
    const image = new Image();
    image.alt = source.alt;
    image.fetchPriority = 'high';
    image.src = source.src;
    stage.replaceChildren(image);
    select('#legende').textContent = view.querySelector('[itemprop="caption"]').textContent;
    select('#position').textContent = (activeIndex + 1) + ' / ' + activeViews.length;
    select('#credit').replaceChildren(view.querySelector('.author').textContent + ' · ',
      view.querySelector('.licence').cloneNode(true));
    select('#notice').href = view.querySelector('.source').href;
    Array.from(thumbs.children).forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === activeIndex));
    });
    if (location.protocol !== 'file:' && intro.hidden && viewer.open) {
      // Attendre la fin du défilement pour ne pas saturer l’historique de WebKit.
      clearTimeout(pendingURL);
      pendingURL = setTimeout(() => {
        if (!viewer.open) return;
        const url = new URL(location.href);
        url.searchParams.set('photo', view.querySelector('.source').hash.slice('#credit-'.length));
        url.hash = '';
        if (url.href !== location.href) history.replaceState(null, '', url);
      }, 240);
    }
  }

  function showSeries(element, index = 0, preview = false) {
    opener = element.querySelector('.card');
    activeViews = Array.from(element.querySelectorAll('.view'));
    select('#titre-photo').textContent = element.dataset.name;
    select('#scientifique').textContent = element.dataset.latin;
    intro.hidden = explore.hidden = !preview;
    thumbs.replaceChildren();
    activeViews.forEach((view, i) => {
      const button = document.createElement('button');
      // Cloner l’image peut lancer le téléchargement du JPEG avant celui de la miniature.
      const photo = new Image();
      photo.alt = '';
      photo.fetchPriority = 'low';
      photo.src = view.querySelector('img').dataset.thumb;
      button.setAttribute('aria-label', 'Photo ' + (i + 1) + ', ' +
        view.querySelector('[itemprop="caption"]').textContent);
      button.append(photo);
      button.addEventListener('click', () => display(i));
      thumbs.append(button);
    });
    viewer.showModal();
    display(index);
    viewer.scrollTop = 0;
  }

  select('#prev').addEventListener('click', () => display(activeIndex - 1));
  select('#next').addEventListener('click', () => display(activeIndex + 1));
  viewer.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      display(activeIndex + (event.key === 'ArrowRight' ? 1 : -1));
      if (thumbs.contains(document.activeElement)) thumbs.children[activeIndex].focus();
    }
  });
  stage.addEventListener('touchstart', event => {
    touchStart = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchend', event => {
    if (!touchStart) return;
    const dx = event.changedTouches[0].clientX - touchStart.clientX;
    const dy = event.changedTouches[0].clientY - touchStart.clientY;
    if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.5)) display(activeIndex + (dx < 0 ? 1 : -1));
    touchStart = null;
  }, {passive:true});
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  });
  explore.addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => {
    clearTimeout(pendingURL);
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('photo');
      url.searchParams.delete('apercu');
      if (url.href !== location.href) history.replaceState(null, '', url);
    }
    if (!intro.hidden) {
      search.focus({preventScroll:true});
      select('#catalogue').scrollIntoView();
    } else if (opener && !opener.closest('li').hidden) {
      opener.focus();
    }
  });

  for (const {element} of cards) {
    const link = element.querySelector('.card');
    link.setAttribute('aria-label', element.dataset.name + ', voir les trois photos et leurs crédits');
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      showSeries(element);
    });
  }
  gallery.classList.add('enhanced');

  // Accès direct depuis les crédits ou le compteur de l’accueil.
  const params = new URLSearchParams(location.search);
  const preview = params.get('apercu') === 'chene-sessile';
  const id = preview ? 'chene-sessile' : params.get('photo');
  if (id) {
    const view = Array.from(gallery.querySelectorAll('.source')).find(a => a.hash === '#credit-' + id);
    if (view) {
      const element = view.closest('li');
      if (element.hidden) {
        group = '';
        search.value = '';
        render(1 + Math.floor(cards.findIndex(c => c.element === element) / size));
      }
      showSeries(element, Array.from(element.querySelectorAll('.source')).indexOf(view), preview);
    }
  }
}
