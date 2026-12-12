const words = {
  fr: {
    library: 'La ludothèque', intro: 'Les règles à portée de main pour votre première partie.',
    search: 'Rechercher un jeu', featured: 'Fiche à la une', open: 'Lire la fiche', more: 'Les autres jeux',
    results: 'Résultats', empty: 'Aucun jeu trouvé.', reset: 'Effacer la recherche', players: 'joueurs', player: 'joueur', or: ' ou ',
    back: 'Ludothèque', menu: 'Dans cette fiche', source: 'Consulter les règles', example: 'Exemple illustré',
    sections: ['But du jeu', 'Mise en place', 'Déroulé de la partie', 'Déroulé d’un tour', 'Fin de partie', 'FAQ'],
    fallback: 'Fiche disponible en français', games: 'fiches', game: 'fiche',
    filters: 'Filtrer les jeux', min: 'Joueurs min.', max: 'Joueurs max.', level: 'Complexité',
    duration: 'Durée moyenne', allDurations: 'Toutes les durées', upTo: 'Jusqu’à', levels: ['Toutes', 'Facile', 'Intermédiaire', 'Avancée'],
    clear: 'Tout effacer', band: 'Effectif possible dans cet intervalle. Pour un nombre précis, entrez deux fois le même nombre.',
    invalid: 'Entrez des nombres entiers à partir de 1. Le minimum doit être inférieur ou égal au maximum.'
  },
  en: {
    library: 'Game library', intro: 'Keep the rules to hand for your first play.',
    search: 'Find a game', featured: 'Featured guide', open: 'Read guide', more: 'More games',
    results: 'Results', empty: 'No games found.', reset: 'Clear search', players: 'players', player: 'player', or: ' or ',
    back: 'Library', menu: 'In this guide', source: 'Read the rules', example: 'Illustrated example',
    sections: ['Object of the game', 'Setup', 'How the game flows', 'On your turn', 'End of the game', 'FAQ'],
    fallback: 'Guide available in French', games: 'guides', game: 'guide',
    filters: 'Filter games', min: 'Min. players', max: 'Max. players', level: 'Complexity',
    duration: 'Average play time', allDurations: 'Any duration', upTo: 'Up to', levels: ['All levels', 'Easy', 'Intermediate', 'Advanced'],
    clear: 'Clear all', band: 'Matches a player count within this range. For an exact count, enter the same number twice.',
    invalid: 'Enter whole numbers starting at 1. The minimum must be less than or equal to the maximum.'
  }
};
const paths = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  players: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m0-15a3 3 0 0 1 0 6m3 2a5 5 0 0 1 3 5v2"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  book: '<path d="M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-1-6 0-9 2-3-2-5-3-9-2zM12 7v13"/>',
  star: '<path d="m12 2 2.1 7.9L22 12l-7.9 2.1L12 22l-2.1-7.9L2 12l7.9-2.1z"/>',
  link: '<path d="M14 4h6v6m0-6L10 14M11 5H5v14h14v-6"/>'
};
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" class="icon" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[key]}</svg>`;
const escapeText = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const app = document.querySelector('#app');
let lang = 'fr';
try { if (localStorage.getItem('language') === 'en') lang = 'en'; } catch {}
let lastGame;
try { lastGame = localStorage.getItem('lastGame'); } catch {}
let query = '';
const filters = { min: '', max: '', level: '', duration: '' };
const owned = new Map();
function loadExpansions(game) {
  const selected = new Set();
  for (const expansion of [game,...(game.editions||[])].flatMap(g=>g.expansions||[])) {
    try {
      if (localStorage.getItem('expansion/' + game.id + '/' + expansion.id) === '1') selected.add(expansion.id);
    } catch {}
  }
  owned.set(game.id, selected);
}
games.forEach(loadExpansions);
const labels = () => words[lang];
const copy = game => game[lang] || game.fr;
const contentLang = game => game[lang] ? lang : 'fr';
const title = game => escapeText(copy(game).name);
function countPlayers(game) {
  const players = playersWithExpansions(game, owned.get(game.id));
  if (typeof players === 'number') return players + '+ ' + labels().players;
  if (players.length === 1) return players[0] + ' ' + (players[0] === 1 ? labels().player : labels().players);
  const consecutive = players.every((n, i) => n === players[0] + i);
  const range = consecutive ? players[0] + '–' + players[players.length - 1] : players.join(labels().or);
  return range + ' ' + labels().players;
}
function art(file, imageClass) {
  const src = globalThis.premierTourArtwork?.[file] || 'art/' + file;
  return `<img src="${escapeText(src)}" class="${imageClass}" alt="">`;
}
function gameIcon(game) {
  if (game.icon) return art(game.icon, 'game-icon');
  const example = game.art || game.illustrations?.[0]?.file;
  return example ? art(example, 'board') : art('icon.png', 'generic');
}
const normal = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function gameMeta(game) {
  const timeLabel = labels().duration;
  return `<p class="meta">${icon('players')}<span>${countPlayers(game)}</span><span title="${timeLabel}"><span class="sr-only">${timeLabel} </span>≈ ${game.minutes} min</span><span title="${labels().level}">${labels().levels[game.complexity]}</span></p>`;
}
const guidePath = g => g.id + (g.editionId ? '?edition='+g.editionId : '');
function card(game) {
  return `<a class="card" href="#${guidePath(game)}">
    <div class="cover">${gameIcon(game)}</div>
    <div class="card-copy"><div class="genre" lang="${contentLang(game)}">${escapeText(copy(game).type)}</div>
    <h3 lang="${contentLang(game)}">${title(game)}</h3>${game.editionId?'<div>'+escapeText(game.edition)+'</div>':''}${gameMeta(game)}
    <span class="go">${icon('arrow')}</span></div></a>`;
}
function listing() {
  const t = labels();
  const term = normal(query);
  const active = Boolean(query.trim() || Object.values(filters).some(Boolean));
  const invalid = [...app.querySelectorAll('.filters input')].some(el => !el.validity.valid)
    || (filters.min && filters.max && Number(filters.min) > Number(filters.max));
  const feedback = document.getElementById('filter-feedback');
  document.getElementById('clear-filters').disabled = !active && !invalid;
  if (invalid) {
    feedback.textContent = t.invalid;
    document.getElementById('list').replaceChildren();
    return;
  }
  const matches = g => [g.fr, g.en].some(tr => tr && normal(tr.name+' '+(g.edition||'')).includes(term))
    && matchesFilters(g, playersWithExpansions(g, owned.get(g.id)), filters);
  const list = games.map(g => {
    if (g.editions) {
      let preferred;
      try { preferred = localStorage.getItem('edition/'+g.id); } catch {}
      const box = editionOf(g,preferred);
      if (matches(box)) return box;
    }
    return matches(g) ? g : g.editions?.map(e=>editionOf(g,e.id)).find(matches);
  }).filter(Boolean)
    .sort((a,b) => copy(a).name.localeCompare(copy(b).name, lang));
  feedback.textContent = active ? `${list.length} ${list.length === 1 ? t.game : t.games}` : '';
  const first = !active && (list.find(g => g.id === lastGame) || list.find(g => g.featured) || list[0]);
  const rest = list.filter(g => g !== first);
  document.querySelector('#list').innerHTML = `${first ? `<article class="hero">
    <div class="hero-copy"><div class="flag">${icon('star')}${t.featured}</div>
    <h2 lang="${contentLang(first)}">${title(first)}</h2>
    ${first.editionId ? '<div>'+escapeText(first.edition)+'</div>' : ''}
    <p class="pitch" lang="${contentLang(first)}">${escapeText(copy(first).pitch)}</p>
    ${gameMeta(first)}
    <a class="cta" href="#${guidePath(first)}">${t.open}${icon('arrow')}</a></div>
    <div class="hero-art">${gameIcon(first)}</div></article>` : ''}
    ${rest.length || active ? `<section><div class="section-head"><h2>${active ? t.results : t.more}</h2>${!active ? `<span>${rest.length} ${rest.length === 1 ? t.game : t.games}</span>` : ''}</div>
    ${rest.length ? `<div class="grid">${rest.map(card).join('')}</div>` : `<div class="empty"><p>${t.empty}</p></div>`}</section>` : ''}`;
}
function library() {
  const t = labels();
  const field = key => `<label>${t[key]}<input data-filter="${key}" type="number" min="1" step="1" inputmode="numeric" placeholder="1+" value="${escapeText(filters[key])}"></label>`;
  app.innerHTML = `<div class="intro"><div><h1 tabindex="-1">${t.library}</h1><p>${t.intro}</p></div>
    <label class="search">${icon('search')}<input id="search" type="search" aria-label="${t.search}" placeholder="${t.search}" value="${escapeText(query)}"></label></div>
    <fieldset class="filters"><legend>${t.filters}</legend><div class="filter-fields">
    ${field('min')}${field('max')}
    <label>${t.level}<select data-filter="level">${t.levels.map((name, i) => `<option value="${i || ''}" ${String(i || '') === filters.level ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
    <label><span id="duration-label">${t.duration}</span><select data-filter="duration" aria-labelledby="duration-label"><option value="">${t.allDurations}</option>
    ${[15, 30, 45, 60, 75, 90].map(minutes => `<option value="${minutes}" ${String(minutes) === filters.duration ? 'selected' : ''}>${t.upTo} ${minutes} min</option>`).join('')}</select></label>
    </div><div class="filter-footer"><small>${t.band}</small><button id="clear-filters" type="button">${t.clear}</button></div></fieldset>
    <p id="filter-feedback" role="status"></p><nav class="editor-links"><a href="#/create">${lang==='fr'?'Créer une fiche':'Create a guide'}</a>
    <a href="#/edit">${lang==='fr'?'Modifier une fiche':'Edit a guide'}</a></nav><div id="list"></div>`;
  listing();
  document.querySelector('#search').addEventListener('input', e => { query = e.target.value; listing(); });
  app.querySelector('.filters').addEventListener('input', e => {
    const key = e.target.dataset.filter;
    if (key) { filters[key] = e.target.value; listing(); }
  });
  document.getElementById('clear-filters').addEventListener('click', () => {
    for (const key of Object.keys(filters)) filters[key] = '';
    query = '';
    library();
    document.querySelector('#search').focus();
  });
}
function ruleStep(text) {
  const [intro,...bullets] = text.split(' • ');
  return escapeText(intro) + (bullets.length ? '<ul>'+bullets.map(b=>'<li>'+escapeText(b)+'</li>').join('')+'</ul>' : '');
}
function scenarioLink(game, pack, code, page) {
  const url = game.table?.choice?.downloads?.[pack.id]?.[code];
  if (!url) return '';
  const name = (pack[code] || pack.fr).name;
  const label = (code === 'fr' ? 'Ouvrir ' : 'Open ') + name + ' (PDF)';
  return '<a class="source" href="'+escapeText(url+(page?'#page='+page:''))+'" target="_blank" rel="noopener noreferrer">'+escapeText(label)+' '+icon('link')+'</a>';
}
function editionTabs(game, params) {
  if (!game.editions) return '';
  const base = games.find(g => g.id === game.id);
  const label = lang === 'fr' ? 'Édition de la boîte' : 'Box edition';
  const url = (params ? '#/table/' : '#') + game.id;
  const tabs = [{id:'',edition:base.edition}, ...base.editions].map(e => {
    const query = new URLSearchParams();
    if (e.id) query.set('edition',e.id);
    if (params?.get('players')) query.set('players',params.get('players'));
    if (params?.get('play')==='1') query.set('play','1');
    const current = e.id===(game.editionId||'');
    return `<a href="${current ? escapeText(location.hash) : url+(query.size ? '?'+escapeText(query) : '')}"${current?' aria-current="page"':''}>${escapeText(e.edition)}</a>`;
  }).join('');
  return `<nav class="editions" aria-label="${label}"><strong>${label}</strong>${tabs}</nav>`;
}
function guide(game) {
  const t = labels(), code = contentLang(game), selected = owned.get(game.id);
  const g = selectedRules(game, code, selected);
  const expansions = game.expansions || [];
  const expansionName = e => escapeText((e[code] || e.fr).name);
  const pickerTitle = lang === 'fr' ? 'Mes extensions' : 'My expansions';
  const checkboxes = expansions.length ? `<fieldset class="expansions"><legend>${pickerTitle}</legend>
    ${expansions.map(e => {
      const link = scenarioLink(game,e,code);
      const label = link ? (lang === 'fr' ? 'Inclure' : 'Include') : (lang === 'fr' ? 'J’ai l’extension' : 'I own');
      return `<div><label><input type="checkbox" value="${e.id}" ${selected.has(e.id) ? 'checked' : ''}>
        <span>${label} <strong>${expansionName(e)}</strong></span></label>${link}</div>`;
    }).join('')}</fieldset>` : '';
  const wasOpen = app.querySelector(`details[data-game="${game.id}"]`)?.open;
  const picker = expansions.length > 3 ? `<details class="expansion-menu" data-game="${game.id}" ${wasOpen ? 'open' : ''}>
    <summary>${pickerTitle} (${expansions.filter(e=>selected.has(e.id)).length}/${expansions.length})</summary>${checkboxes}</details>` : checkboxes;
  const para = text => `<p>${escapeText(text)}</p>`;
  const steps = (items, section) => `<ol>${items.map((x,i) => `<li>${ruleStep(x)}${figuresAt(section + '.' + i)}</li>`).join('')}</ol>`;
  const panels = entries => entries.map(([heading, ...paragraphs]) =>
    `<details><summary>${escapeText(heading)}</summary>${paragraphs.map(para).join('')}</details>`).join('');
  const headings = [...t.sections];
  const figure = (file, caption) => caption ? `<figure><div class="figure-art">${art(file, 'board')}</div><figcaption><strong>${t.example}</strong> <span lang="${code}">${escapeText(caption)}</span></figcaption></figure>` : '';
  const figuresAt = at => (game.illustrations || []).filter(item => item.at === at)
    .map(item => figure(item.file, item[code])).join('');
  const bodies = [para(g.goal) + figuresAt('goal') + figure(game.art, g.example),
    steps(g.setup, 'setup') + figuresAt('setup'), para(g.flow) + figuresAt('flow'),
    steps(g.turn, 'turn') + figure(game.turnArt, g.turnExample), para(g.end) + figuresAt('end'),
    panels(g.faq)];
  if (g.reference?.length) {
    headings.splice(4, 0, lang === 'fr' ? 'Règles détaillées' : 'Rules in detail');
    bodies.splice(4, 0, panels(g.reference));
  }
  if (g.specialRules?.length) {
    headings.splice(-1, 0, lang === 'fr' ? 'Règles spéciales' : 'Special rules');
    bodies.splice(-1, 0, panels(g.specialRules));
  }
  app.innerHTML = `<a class="back" href="#">${icon('back')}${t.back}</a>
    <div class="guide-title">${game.icon ? gameIcon(game) : ''}<div class="genre" lang="${code}">${escapeText(g.type)}</div>
    <h1 tabindex="-1" lang="${code}">${title(game)}</h1>${gameMeta(game)}
    ${editionTabs(game)}
    <div class="guide-actions"><a class="cta" href="#/table/${guidePath(game)}">${lang==='fr'?'Préparer ma partie':'Set up my game'} ${icon('arrow')}</a>
    <a href="#/edit/${game.id}">${lang==='fr'?'Modifier cette fiche':'Edit this guide'}</a></div></div>
    ${code !== lang ? para(t.fallback) : ''}
    ${picker}
    <div class="guide-layout"><nav class="contents" aria-label="${t.menu}"><strong>${t.menu}</strong>
    ${headings.map((s,i) => `<button type="button" data-section="${i}">${s}</button>`).join('')}</nav>
    <div class="rules">${bodies.map((html,i) => `<section><h2 tabindex="-1" id="part-${i}">${headings[i]}</h2><div lang="${code}">${html}</div></section>`).join('')}
    <div class="sources"><a class="source" href="${escapeText(game.source)}" target="_blank" rel="noopener noreferrer">${icon('book')}${t.source} · ${escapeText(game.publisher)} ${icon('link')}</a>
    ${expansions.filter(e => selected.has(e.id) && !game.table?.choice?.downloads?.[e.id]).map(e => `<a class="source" href="${escapeText(e.source)}" target="_blank" rel="noopener noreferrer">${icon('book')}${expansionName(e)} ${icon('link')}</a>`).join('')}</div>
    </div></div>`;
  app.querySelector('.expansions')?.addEventListener('change', event => {
    const box = event.target;
    if (box.checked) selected.add(box.value); else selected.delete(box.value);
    const key = 'expansion/' + game.id + '/' + box.value;
    try {
      if (box.checked) localStorage.setItem(key, '1'); else localStorage.removeItem(key);
    } catch {}
    guide(game);
    app.querySelector('.expansions input[value="' + box.value + '"]').focus({ preventScroll: true });
  });
  document.querySelector('.contents').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button) { const heading = document.getElementById('part-' + button.dataset.section); heading.focus({preventScroll:true}); heading.scrollIntoView(); }
  });
}
function render(rememberGame = false) {
  document.documentElement.lang = lang;
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(lang === b.dataset.lang));
  const editor = /^#\/(create|edit)(?:\/([a-z0-9-]+))?$/.exec(location.hash);
  if (editor) { renderEditor(editor[1],editor[2]); return; }
  const route = /^#(\/table\/)?([a-z0-9-]+)(?:\?(.*))?$/.exec(location.hash);
  const base = games.find(g => g.id === route?.[2]);
  const params = new URLSearchParams(route?.[3]);
  const game = base && editionOf(base, params.get('edition'));
  if (rememberGame && game?.editions) {
    try {
      if (game.editionId) localStorage.setItem('edition/'+game.id,game.editionId);
      else localStorage.removeItem('edition/'+game.id);
    } catch {}
  }
  if (game && route[1]) { renderTable(game, params); return; }
  document.title = (game ? copy(game).name : labels().library) + ' · Premier Tour';
  if (game && rememberGame) {
    lastGame = game.id;
    try { localStorage.setItem('lastGame', lastGame); } catch {}
  }
  if (game) guide(game); else library();
}
for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => {
  if (lang === b.dataset.lang) return;
  lang = b.dataset.lang;
  try { localStorage.setItem('language', lang); } catch {}
  render();
});
window.addEventListener('storage', event => {
  if (event.key !== 'lastGame' && event.key !== null) return;
  lastGame = event.newValue;
  if (document.getElementById('list')) listing();
});
window.addEventListener('hashchange', () => { render(true); window.scrollTo(0,0); app.querySelector('h1').focus({preventScroll:true}); });
render(true);
syncMobileCatalog(snapshot => {
  games.splice(0,games.length,...snapshot.games);
  globalThis.premierTourArtwork = snapshot.artwork;
  games.forEach(loadExpansions);
  // An open guide's handlers still reference the selections from the previous catalog.
  if (document.getElementById('list') && !location.hash) listing();
  else if (!app.querySelector('.game-editor')) render(true);
});
