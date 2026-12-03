import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCatalog } from '../tools/catalog.mjs';
import expansions from '../www/expansions.js';
const { selectedRules, playersWithExpansions } = expansions;

test('Les filtres combinent effectif possible, durée et complexité, extensions comprises', async () => {
  const games = await readCatalog('games', 'www/art');
  const find = id => games.find(game => game.id === id);
  const matches = (game, filters, owned = []) => expansions.matchesFilters(game,
    playersWithExpansions(game, new Set(owned)), filters);
  assert.equal(matches(find('quoridor'), { min: '3', max: '3' }), false);
  assert.equal(matches(find('quoridor'), { min: '2', max: '2' }), true);
  assert.equal(expansions.matchesFilters({}, [1], { max: '2' }), false);
  assert.equal(matches(find('quoridor'), { min: '3', max: '4' }), true);
  assert.equal(matches(find('flip-7'), { min: '15' }), true);
  assert.equal(matches(find('faraway'), { min: '7', max: '7' }), false);
  assert.equal(matches(find('faraway'), { min: '7', max: '7', level: '2', duration: '25' }, ['peuple-du-dessous']), true);
  assert.equal(matches(find('faraway'), { level: '1' }), false);
  assert.equal(matches(find('faraway'), { duration: '24' }), false);
});

test('Les fiches du catalogue sont lisibles et valides', async () => {
  assert((await readCatalog('games', 'www/art')).length > 0);
});

test('Les détails des pièges promotionnels suivent la case et la langue', async () => {
  const game = (await readCatalog('games', 'www/art')).find(g => g.id === 'obscurio');
  const promo = game.expansions.find(e => e.id === 'pieges-promotionnels');
  for (const lang of ['fr', 'en']) {
    const base = game[lang].reference;
    const withPromo = selectedRules(game, lang, new Set([promo.id])).reference;
    assert.deepEqual(withPromo, [...base, ...promo[lang].reference]);
    assert.deepEqual(selectedRules(game, lang, new Set()).reference, base);
    assert(!base.includes(promo[lang].reference[0]));
  }
});

test('Les extensions se cumulent et se retirent sans modifier la fiche de base', async () => {
  const catalog = await readCatalog('games', 'www/art');
  const vale = catalog.find(game => game.id === 'the-vale-of-eternity');
  const faraway = catalog.find(game => game.id === 'faraway');
  for (const lang of ['fr', 'en']) {
    const owned = new Set(['artefacts', 'maledictions']);
    const both = selectedRules(vale, lang, owned);
    assert.match(both.end, /80/);
    assert(!both.end.includes('60'));
    assert(both.turn.includes(vale.expansions[1][lang].turn[0]));
    assert(both.end.includes(vale.expansions[1][lang].scoring));
    owned.delete('artefacts');
    assert.match(selectedRules(vale, lang, owned).end, /60/);
    owned.clear();
    assert.deepEqual(selectedRules(vale, lang, owned), vale[lang]);
  }
  assert.equal(playersWithExpansions(faraway, new Set(['peuple-du-dessous'])).at(-1), 7);
  assert.equal(playersWithExpansions(faraway, new Set()).at(-1), 6);
});

test('Deux extensions ne peuvent pas donner des consignes incompatibles pour la même étape', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'premier-tour-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const game = JSON.parse(await readFile('games/skull-king.json', 'utf8'));
  const duplicate = structuredClone(game.expansions[0]);
  duplicate.id = 'autre-extension';
  duplicate.fr.replace['setup.1'] = 'Distribuez toutes les cartes.';
  game.expansions.push(duplicate);
  await writeFile(join(dir, 'jeu.json'), JSON.stringify(game));
  await assert.rejects(readCatalog(dir, 'www/art'), /Remplacements incompatibles pour fr.setup.1/);
});

test('Une fiche française sans image apparaît automatiquement et une FAQ incomplète est signalée', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'premier-tour-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const game = JSON.parse(await readFile('games/quarto.json', 'utf8'));
  delete game.illustrations;
  delete game.en;
  delete game.art;
  delete game.turnArt;
  delete game.icon;
  delete game.fr.example;
  delete game.fr.turnExample;
  delete game.fr.reference;
  const file = join(dir, 'nouveau-jeu.json');
  game.players = 3;
  await writeFile(file, JSON.stringify(game));
  const [added] = await readCatalog(dir, dir);
  assert.equal(added.id, 'nouveau-jeu');
  assert.equal(added.players, 3);
  game.icon = 'absente.webp';
  await writeFile(file, JSON.stringify(game));
  await assert.rejects(readCatalog(dir, dir), /nouveau-jeu.json.*absente.webp/);
  delete game.icon;
  game.turnArt = 'tour.svg';
  await writeFile(join(dir, 'tour.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  await writeFile(file, JSON.stringify(game));
  await assert.rejects(readCatalog(dir, dir), /fr.turnExample/);
  game.fr.turnExample = 'La flèche indique où poser la pièce.';
  await writeFile(file, JSON.stringify(game));
  assert.equal((await readCatalog(dir, dir))[0].turnArt, 'tour.svg');
  game.fr.faq = [['Question seule']];
  await writeFile(file, JSON.stringify(game));
  await assert.rejects(readCatalog(dir, dir), /nouveau-jeu.json.*fr.faq/);
});

test('Plusieurs illustrations peuvent accompagner une étape présente dans les deux langues', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'premier-tour-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const game = JSON.parse(await readFile('games/skull-king.json', 'utf8'));
  const item = game.illustrations[0];
  game.illustrations = [item, { ...game.illustrations[1], at: item.at }];
  const save = () => writeFile(join(dir, 'jeu.json'), JSON.stringify(game));
  await save();
  assert.deepEqual((await readCatalog(dir, 'www/art'))[0].illustrations, game.illustrations);
  item.at = 'turn.' + game.en.turn.length;
  await save();
  await assert.rejects(readCatalog(dir, 'www/art'), /Étape illustrée absente/);
  item.at = 'end';
  delete item.en;
  await save();
  await assert.rejects(readCatalog(dir, 'www/art'), /Légende/);
});
