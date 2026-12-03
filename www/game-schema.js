const validateGameData = (() => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const nonempty = value => typeof value === 'string' && value.trim().length > 0;
  const validReference = value => Array.isArray(value) && value.length > 0 && value.every(
    topic => Array.isArray(topic) && topic.length >= 2 && topic.every(nonempty));
  const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  function validateExpansions(game) {
    if (game.expansions === undefined) return;
    assert(Array.isArray(game.expansions), 'expansions doit être une liste');
    const ids = new Set();
    const replacements = new Map();
    for (const e of game.expansions) {
      assert(nonempty(e.id) && slug.test(e.id) && !ids.has(e.id), 'Identifiant d’extension invalide ou en double');
      ids.add(e.id);
      assert(new URL(e.source).protocol === 'https:', e.id + ' — source HTTPS requise');
      if (e.extraPlayers !== undefined) assert(Array.isArray(game.players) && Array.isArray(e.extraPlayers) &&
        e.extraPlayers.every(n => Number.isSafeInteger(n) && n > 0), e.id + ' — effectif invalide');
      for (const lang of game.en ? ['fr', 'en'] : ['fr']) {
        const patch = e[lang], label = e.id + '.' + lang;
        assert(nonempty(patch?.name) && Object.keys(patch).length > 1, label + ' incomplet');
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
              assert(!replacements.has(target) || replacements.get(target) === text, 'Remplacements incompatibles pour ' + target);
              replacements.set(target, text);
            }
          } else assert(false, label + ' — rubrique inconnue : ' + key);
        }
      }
    }
  }

  function validateGameData(game) {
    const imageFiles = [];
    assert(Number.isSafeInteger(game.minutes) && game.minutes > 0, 'minutes invalide');
    assert([1, 2, 3].includes(game.complexity), 'complexity doit valoir 1, 2 ou 3');
    const counts = Array.isArray(game.players) ? game.players : [game.players];
    assert(counts.length > 0 && counts.every(n => Number.isSafeInteger(n) && n > 0), 'players invalide');
    assert(nonempty(game.publisher) && new URL(game.source).protocol === 'https:', 'Source HTTPS requise');
    function checkImage(name) {
      assert(typeof name === 'string' && /^[a-z0-9-]+\.(png|webp|jpg|svg)$/.test(name), 'Nom d’image invalide');
      imageFiles.push(name);
    }
    for (const field of ['art', 'icon', 'turnArt']) {
      if (game[field] !== undefined) checkImage(game[field]);
    }
    if (game.illustrations !== undefined) {
      assert(Array.isArray(game.illustrations), 'illustrations doit être une liste');
      for (const { at, file, fr, en } of game.illustrations) {
        assert(nonempty(fr) && (game.en === undefined || nonempty(en)), 'Légende d’illustration manquante');
        assert(typeof at === 'string' && /^(goal|setup|flow|end|turn\.(0|[1-9]\d*))$/.test(at), 'Emplacement d’illustration invalide');
        if (at.startsWith('turn.')) {
          const index = Number(at.slice(5));
          assert(index < game.fr.turn.length && (!game.en || index < game.en.turn.length), 'Étape illustrée absente');
        }
        checkImage(file);
      }
    }
    if (game.featured !== undefined) assert(typeof game.featured === 'boolean', 'featured invalide');
    for (const lang of game.en === undefined ? ['fr'] : ['fr', 'en']) {
      const t = game[lang];
      if (t?.reference !== undefined) assert(validReference(t.reference), lang + '.reference');
      for (const key of ['name', 'type', 'pitch', 'goal', 'flow', 'end']) {
        assert(nonempty(t?.[key]), lang + '.' + key + ' manquant');
      }
      for (const key of ['setup', 'turn']) {
        assert(Array.isArray(t[key]) && t[key].length && t[key].every(nonempty), lang + '.' + key + ' invalide');
      }
      assert(Array.isArray(t.faq) && t.faq.length && t.faq.every(pair =>
        Array.isArray(pair) && pair.length === 2 && pair.every(nonempty)), lang + '.faq invalide');
      if (t.example !== undefined) assert(game.art && nonempty(t.example), lang + '.example exige une illustration');
      if (game.turnArt || t.turnExample !== undefined) {
        assert(game.turnArt && nonempty(t.turnExample), lang + '.turnExample exige un schéma et une légende');
      }
    }
    validateExpansions(game);
    return imageFiles;
  }
  return validateGameData;
})();
if (typeof module !== 'undefined') module.exports = { validateGameData };
