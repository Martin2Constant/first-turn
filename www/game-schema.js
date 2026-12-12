function editionOf(game, id) {
  const edition = game.editions?.find(item => item.id === id);
  if (!edition) return game;
  const result = {...game, ...edition, id:game.id, editionId:id, fr:{...game.fr,...edition.fr}};
  if (game.en) result.en = {...game.en,...edition.en};
  return result;
}

const validateGameData = (() => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const nonempty = value => typeof value === 'string' && value.trim().length > 0;
  const validReference = value => Array.isArray(value) && value.length > 0 && value.every(
    topic => Array.isArray(topic) && topic.length >= 2 && topic.every(nonempty));
  const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  function validateExpansions(game) {
    if (game.expansions === undefined) return;
    assert(Array.isArray(game.expansions), 'expansions must be an array');
    const ids = new Set();
    const replacements = new Map();
    for (const e of game.expansions) {
      assert(nonempty(e.id) && slug.test(e.id) && !ids.has(e.id), 'Invalid or duplicate expansion ID');
      ids.add(e.id);
      assert(new URL(e.source).protocol === 'https:', e.id + ' — HTTPS source required');
      if (e.extraPlayers !== undefined) assert(Array.isArray(game.players) && Array.isArray(e.extraPlayers) &&
        e.extraPlayers.every(n => Number.isSafeInteger(n) && n > 0), e.id + ' — invalid player count');
      for (const lang of game.en ? ['fr', 'en'] : ['fr']) {
        const patch = e[lang], label = e.id + '.' + lang;
        assert(nonempty(patch?.name) && Object.keys(patch).length > 1, label + ' is incomplete');
        for (const [key, value] of Object.entries(patch)) {
          if (key === 'name' || key === 'scoring') assert(nonempty(value), label + '.' + key);
          else if (key === 'setup' || key === 'turn') {
            assert(Array.isArray(value) && value.length && value.every(nonempty), label + '.' + key);
          } else if (key === 'reference') {
            assert(validReference(value), label + '.reference');
          } else if (key === 'faq') {
            assert(Array.isArray(value) && value.length && value.every(pair => Array.isArray(pair) &&
              pair.length === 2 && pair.every(nonempty)), label + '.faq');
          } else if (key === 'replace') {
            assert(value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length, label + '.replace');
            for (const [path, text] of Object.entries(value)) {
              assert(/^(goal|flow|end|(setup|turn)\.(0|[1-9]\d*))$/.test(path) && nonempty(text), label + '.' + path);
              const [section, index] = path.split('.');
              assert(index === undefined || Number(index) < game[lang][section].length, label + '.' + path);
              const target = lang + '.' + path;
              assert(!replacements.has(target) || replacements.get(target) === text, 'Conflicting replacements for ' + target);
              replacements.set(target, text);
            }
          } else assert(false, label + ' — unknown field: ' + key);
        }
      }
    }
  }

  function validateTable(game) {
    const table = game.table;
    if (table === undefined) return;
    assert(table && typeof table === 'object' && !Array.isArray(table), 'Invalid table configuration');
    const langs = game.en ? ['fr','en'] : ['fr'];
    const packs = game.expansions || [];
    const allCounts = [...(Array.isArray(game.players)?game.players:[]),...packs.flatMap(e=>e.extraPlayers||[])];
    const counts = ns => Array.isArray(ns) && ns.length && ns.every(n=>Number.isSafeInteger(n) && (allCounts.includes(n) || (!Array.isArray(game.players) && n>=game.players)));
    const uniqueIds = rows => Array.isArray(rows) && rows.length && rows.every(x=>x && nonempty(x.id) && slug.test(x.id)) && new Set(rows.map(x=>x.id)).size===rows.length;
    function validateChanges(rows, available) {
      assert(Array.isArray(rows),'Invalid table changes');
      const targets = new Set();
      for (const row of rows) {
        assert(row && counts(row.players) && /^(flow|end|(setup|turn)\.(0|[1-9]\d*))$/.test(row.at),'Invalid table rule target');
        assert(!row.expansion || packs.some(e=>e.id===row.expansion),'Unknown table expansion');
        for (const count of row.players) {
          assert(!available || available.includes(count),'Unreachable table rule for '+count+' players');
          const target = [row.expansion,count,row.at].join('/');
          assert(!targets.has(target),'Duplicate table rule at '+target);
          targets.add(target);
        }
        const [key,index] = row.at.split('.');
        assert(langs.every(l=>nonempty(row[l]) && (index===undefined || index<game[l][key].length)),'Invalid table rule');
      }
    }
    if (table.changes!==undefined) validateChanges(table.changes);
    if (table.turnPlayers!==undefined) {
      assert(table.turnPlayers && typeof table.turnPlayers==='object' && !Array.isArray(table.turnPlayers) &&
        Object.entries(table.turnPlayers).every(([i,ns])=>/^(0|[1-9]\d*)$/.test(i) && langs.every(l=>Number(i)<game[l].turn.length) && counts(ns)), 'Invalid player-specific turn step');
    }
    if (table.choice!==undefined) {
      const c = table.choice;
      assert(c && counts(c.players) && uniqueIds(c.options) && langs.every(l=>nonempty(c[l])),'Invalid table choice');
      if (c.downloads !== undefined) {
        assert(c.downloads && typeof c.downloads === 'object' && !Array.isArray(c.downloads),'Invalid scenario downloads');
        for (const [id, links] of Object.entries(c.downloads)) {
          assert(packs.some(pack=>pack.id===id) && links && langs.every(l=>new URL(links[l]).protocol==='https:'),'Invalid scenario download');
        }
      }
      for (const o of c.options) {
        assert(langs.every(l=>nonempty(o[l])) && (!o.players || (counts(o.players) && o.players.every(n=>c.players.includes(n)))) &&
          (!o.expansion || packs.some(e=>e.id===o.expansion)),'Invalid table option');
        if (o.page !== undefined) assert(Number.isSafeInteger(o.page) && o.page > 0 && c.downloads && Object.hasOwn(c.downloads,o.expansion),'Invalid scenario page');
        validateChanges(o.changes,o.players || c.players);
      }
    }
    if (table.factions!==undefined) {
      assert(!table.setupCards || packs.some(e=>e.id===table.setupCards),'Unknown setup-card expansion');
      assert(uniqueIds(table.factions),'Invalid table factions');
      const ids = new Set(table.factions.map(f=>f.id));
      if (table.setupCardPacks) assert(Array.isArray(table.setupCardPacks) && table.setupCardPacks.every(id=>packs.some(e=>e.id===id)),'Unknown setup-card pack');
      const ordered = new Set();
      for (const f of table.factions) {
        const source = f.expansion ? packs.find(e=>e.id===f.expansion) : game;
        assert(source && Number.isInteger(f.turn) && f.turn>=0 && langs.every(l=>
          nonempty((source[l]||source.fr).turn?.[f.turn]) && Array.isArray(f[l]) && [2,3].includes(f[l].length) && f[l].every(nonempty)), 'Invalid faction help');
        assert((!f.requires || ids.has(f.requires)) && (!f.excludes || (Array.isArray(f.excludes) && f.excludes.every(id=>ids.has(id)))), 'Invalid faction pairing');
        if (f.steps!==undefined) {
          assert(f.turnReference===undefined || (Number.isInteger(f.turnReference) && langs.every(l=>(source[l]||source.fr).reference?.[f.turnReference])), 'Invalid faction reference');
          assert(Number.isInteger(f.order) && f.order>0 && !ordered.has(f.order),'Invalid faction setup order');
          ordered.add(f.order);
          assert(Array.isArray(f.steps) && f.steps.length && f.steps.every(s=>s && langs.every(l=>nonempty(s[l])) &&
            (s.mode===undefined || ['standard','draft'].includes(s.mode)) && (!s.with || ids.has(s.with)) &&
            (!s.without || ids.has(s.without)) && (!s.players || counts(s.players))), 'Invalid faction setup steps');
        }
      }
    }
    if (table.specialCards!==undefined) {
      const cards = table.specialCards;
      assert(cards && Number.isInteger(cards.step) && cards.step>=0 && langs.every(l=>cards.step<game[l].setup.length &&
        game[l].specialRules?.length>1 && game[l].specialRules.length===game.fr.specialRules.length &&
        Array.isArray(cards[l]) && cards[l].length===2 && cards[l].every(nonempty)), 'Invalid special cards');
    }
  }

  function validateGuide(game) {
    const imageFiles = [];
    assert(Number.isSafeInteger(game.minutes) && game.minutes > 0, 'minutes must be a positive integer');
    assert([1, 2, 3].includes(game.complexity), 'complexity must be 1, 2 or 3');
    const counts = Array.isArray(game.players) ? game.players : [game.players];
    assert(counts.length > 0 && counts.every(n => Number.isSafeInteger(n) && n > 0), 'Invalid player count');
    assert(nonempty(game.publisher) && new URL(game.source).protocol === 'https:', 'Publisher and HTTPS source required');
    function checkImage(name) {
      assert(typeof name === 'string' && /^[a-z0-9-]+\.(png|webp|jpg|svg)$/.test(name), 'Invalid image filename');
      imageFiles.push(name);
    }
    for (const field of ['art', 'icon', 'turnArt']) {
      if (game[field] !== undefined) checkImage(game[field]);
    }
    if (game.illustrations !== undefined) {
      assert(Array.isArray(game.illustrations), 'illustrations must be an array');
      for (const { at, file, fr, en } of game.illustrations) {
        assert(nonempty(fr) && (game.en === undefined || nonempty(en)), 'Missing illustration caption');
        assert(typeof at === 'string' && /^(goal|setup|flow|end|turn\.(0|[1-9]\d*))$/.test(at), 'Invalid illustration position');
        if (at.startsWith('turn.')) {
          const index = Number(at.slice(5));
          assert(index < game.fr.turn.length && (!game.en || index < game.en.turn.length), 'Illustrated step does not exist');
        }
        checkImage(file);
      }
    }
    if (game.featured !== undefined) assert(typeof game.featured === 'boolean', 'featured must be a boolean');
    for (const lang of game.en === undefined ? ['fr'] : ['fr', 'en']) {
      const t = game[lang];
      if (t?.reference !== undefined) assert(validReference(t.reference), lang + '.reference');
      if (t?.specialRules !== undefined) assert(validReference(t.specialRules), lang + '.specialRules');
      for (const key of ['name', 'type', 'pitch', 'goal', 'flow', 'end']) {
        assert(nonempty(t?.[key]), lang + '.' + key + ' is required');
      }
      for (const key of ['setup', 'turn']) {
        assert(Array.isArray(t[key]) && t[key].length && t[key].every(nonempty), lang + '.' + key + ' is invalid');
      }
      assert(Array.isArray(t.faq) && t.faq.length && t.faq.every(pair =>
        Array.isArray(pair) && pair.length === 2 && pair.every(nonempty)), lang + '.faq is invalid');
      if (t.example !== undefined) assert(game.art && nonempty(t.example), lang + '.example requires an illustration');
      if (game.turnArt || t.turnExample !== undefined) {
        assert(game.turnArt && nonempty(t.turnExample), lang + '.turnExample requires an illustration and a caption');
      }
    }
    validateExpansions(game);
    validateTable(game);
    return imageFiles;
  }
  return function validateGameData(game) {
    const files = validateGuide(game);
    if (game.edition !== undefined) assert(nonempty(game.edition), 'Invalid edition label');
    assert(!Object.hasOwn(game,'editionId'), 'editionId is reserved');
    if (game.editions === undefined) return files;
    assert(game.edition && Array.isArray(game.editions) && game.editions.length, 'Missing edition label or alternatives');
    const ids = new Set();
    const labels = new Set([game.edition.trim()]);
    for (const e of game.editions) {
      assert(e && nonempty(e.id) && slug.test(e.id) && !ids.has(e.id), 'Invalid or duplicate edition ID');
      ids.add(e.id);
      assert(nonempty(e.edition) && nonempty(e.publisher) && nonempty(e.source), 'Missing edition details');
      assert(!labels.has(e.edition.trim()),'Duplicate edition label');
      labels.add(e.edition.trim());
      assert(Object.keys(e).every(k => ['id','edition','publisher','source','players','minutes','complexity','fr','en','table','expansions','illustrations','icon'].includes(k)), 'Unknown edition field');
      for (const l of ['fr','en']) if (e[l] !== undefined) {
        assert(game[l] && e[l] && typeof e[l] === 'object' && !Array.isArray(e[l]), 'Invalid edition language');
      }
      files.push(...validateGuide(editionOf(game,e.id)));
    }
    return files;
  };
})();
if (typeof module !== 'undefined') module.exports = { validateGameData, editionOf };
