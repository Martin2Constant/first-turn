function rootSetup(game, code, owned, count, selected, draft) {
  const t = (fr,en) => code==='en' ? en : fr;
  const ids = new Set(selected.map(f=>f.id));
  const shared = [];
  const add = (fr,en) => shared.push(t(fr,en));
  const addPack = id => {
    const e = game.expansions.find(item=>item.id===id);
    if (e && owned.has(id)) shared.push(...((e[code]||e.fr).setup||[]));
  };
  add('Installez la carte choisie, couvrez ses quatre emplacements R avec les ruines et posez les deux dés près du plateau. Préparez la réserve des objets à fabriquer sur les silhouettes imprimées.',
    'Set out the chosen map, cover its four R spaces with ruins and place both dice nearby. Fill the printed spaces for craftable items.');
  if (draft) add('Sur une carte autre qu’Automne, mélangez les douze marqueurs de couleur face cachée, puis retournez-en un par clairière, même sur un symbole imprimé.',
    'On a map other than autumn, shuffle the twelve suit markers face down and reveal one per clearing, covering any printed suit.');
  else add('Sur la carte Hiver, mélangez les douze marqueurs de couleur face cachée et retournez-en un dans chaque clairière.',
    'On the winter map, shuffle the twelve clearing suit markers face down, then reveal one in each clearing.');
  if (owned.has('monde-souterrain')) add('Sur la carte Lac, placez le bac dans la clairière de coin qui borde le lac. Sur la carte Montagne, couvrez les six chemins sombres de marqueurs Chemin fermé et placez la tour dans la clairière centrale aux deux tours.',
    'On the lake map, put the ferry in the corner clearing on the shore. On the mountain map, cover the six dark paths with closed path markers and put the tower in the central clearing showing two towers.');
  if (owned.has('exiles-partisans') || owned.has('squires-disciples')) addPack(owned.has('exiles-partisans')?'exiles-partisans':'squires-disciples');
  for (const id of ['mecanique','mecanique-2']) addPack(id);
  add('Tirez au sort le premier joueur et les places autour de la table. Chacun prend son plateau de faction et les pièces de sa couleur.',
    'Randomize the starting player and seats. Give each player their faction board and matching pieces.');
  addPack('monuments');
  if (owned.has('maraude') || [...owned].some(id=>id.startsWith('mercenaires-'))) {
    const demoted = Math.min(3,Math.max(0,count-2));
    add('Si vous utilisez les mercenaires, prenez trois groupes distincts des factions en jeu. Retournez '+demoted+' groupe(s) sur la face dégradée. Installez-les selon leurs cartes et marquez les seuils 4, 8 et 12.',
      'If using hirelings, take three groups distinct from the factions in play. Turn '+demoted+' group(s) to their demoted side. Follow their setup cards and mark the 4, 8 and 12 thresholds.');
  }
  if (count===2) add('Écartez les quatre cartes Domination avant de mélanger le paquet.','Remove the four dominance cards before shuffling the deck.');
  if (draft) {
    add('Mélangez le paquet et distribuez cinq cartes à chacun. Le choix des trois cartes à garder vient après l’installation des factions.',
      'Shuffle and deal five cards each. Choose the three to keep after all factions have been set up.');
    add('Pour former l’offre, révélez une carte Installation militante, puis une carte par joueur parmi les cartes restantes autorisées. '+(count===2?'Utilisez exclusivement les factions militantes.':'Si la dernière carte est insurgée, elle reste bloquée jusqu’au choix d’une militante.'),
      'To form the pool, reveal one militant setup card, then one card per player from the remaining eligible cards. '+(count===2?'Use militant factions only.':'If the last card is insurgent, it stays locked until someone chooses a militant faction.'));
  } else {
    add('Mettez les scores à zéro. Mélangez et distribuez trois cartes à chacun, face cachée.',
      'Set all scores to zero. Shuffle the deck and deal each player three cards face down.');
  }
  if (owned.has('vagabonds') && (ids.has('vagabond') || ids.has('vagabond-2'))) addPack('vagabonds');
  const mode = draft?'draft':'standard';
  const order = draft ? t('En partant de la dernière place, remontez le tour de table. Dès qu’une faction est choisie, terminez son installation avant le choix suivant. Les foyers ennemis sont réservés. Respectez les distances indiquées autant que la carte le permet.','Starting at the last seat, work backwards around the table. Set up each faction immediately when it is picked. Enemy homelands are reserved. Meet the specified distances as closely as the map allows.')
    : t('Suivez cet ordre pour installer les pièces. La première personne tirée au sort commencera ensuite la partie.','Set up the pieces in this order. The randomly chosen first player then takes the first turn.');
  const factions = selected.map(f=>({
    name:f[code][0],
    steps:f.steps.filter(s=>(!s.mode||s.mode===mode) && (!s.with||ids.has(s.with)) && (!s.without||!ids.has(s.without)) && (!s.players||s.players.includes(count))).map(s=>s[code])
  }));
  if (ids.has('vagabond-2') && !draft) shared.push(t('Tirez au sort lequel des deux Vagabonds prend la première place Vagabond dans la séquence ci-dessous.','Randomly choose which Vagabond takes the first Vagabond slot in the sequence below.'));
  const finish = draft?t('Une fois toutes les factions installées, placez les scores à zéro. Chacun garde trois de ses cinq cartes et remet les deux autres dans le paquet. Mélangez-le. Première faction à jouer : ',
    'After all factions are set up, set scores to zero. Each player keeps three of their five cards. Shuffle the returned cards into the deck. First faction to play: ')+selected.at(-1)[code][0]+'.'
    :t('Le premier joueur commence à son Aurore. Chacun joue ensuite dans le sens horaire.','The first player begins Birdsong. Play then proceeds clockwise.');
  return {shared,order,factions,finish};
}
