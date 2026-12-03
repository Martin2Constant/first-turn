function selectedRules(game, language, selected, excludedTurnSteps = []) {
  const base = game[language] || game.fr;
  const rules = { ...base, setup: [...base.setup], turn: [...base.turn], faq: [...base.faq] };
  const active = (game.expansions || []).filter(e => selected.has(e.id));
  const setup = [];
  const scoring = [];
  for (const expansion of active) {
    const change = expansion[language] || expansion.fr;
    for (const [path, value] of Object.entries(change.replace || {})) {
      const [section, index] = path.split('.');
      if (index === undefined) rules[section] = value;
      else rules[section][Number(index)] = value;
    }
    setup.push(...(change.setup || []));
    if (change.reference) rules.reference = [...(rules.reference || []), ...change.reference];
    for (const section of ['turn', 'faq']) rules[section].push(...(change[section] || []));
    if (change.scoring) scoring.push(change.scoring);
  }
  rules.end = [rules.end, ...new Set(scoring)].join(' ');
  // Several card packs can introduce the same instruction.
  rules.setup = [...new Set([...setup, ...rules.setup])];
  rules.turn = [...new Set(rules.turn.filter((_,i)=>!excludedTurnSteps.includes(i)))];
  return rules;
}

function playersWithExpansions(game, selected) {
  if (!Array.isArray(game.players)) return game.players;
  const extra = (game.expansions || []).filter(e => selected.has(e.id)).flatMap(e => e.extraPlayers || []);
  return [...new Set([...game.players, ...extra])].sort((a, b) => a - b);
}

function matchesFilters(game, players, filters) {
  const min = Number(filters.min) || (filters.max ? 2 : 1);
  const max = Number(filters.max) || Infinity;
  const fits = Array.isArray(players)
    ? players.some(count => count >= min && count <= max)
    : Math.max(players, min) <= max;
  return fits && (!filters.level || game.complexity === Number(filters.level))
    && (!filters.duration || game.minutes <= Number(filters.duration));
}

if (typeof module !== 'undefined') module.exports = { selectedRules, playersWithExpansions, matchesFilters };
