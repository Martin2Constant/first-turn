import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCatalog } from '../tools/catalog.mjs';
import expansions from '../www/expansions.js';
import schema from '../www/game-schema.js';
const { selectedRules, playersWithExpansions } = expansions;

test('Editions inherit shared rules and validate all overrides', async () => {
  const g = (await readCatalog('games','www/art')).find(g => g.id === 'rebel-princess');
  const deluxe = schema.editionOf(g,'deluxe');
  assert.equal(deluxe.id, g.id);
  assert.equal(deluxe.fr.goal, g.fr.goal);
  assert.match(deluxe.fr.turn.join(' '), /−10/);
  assert.doesNotMatch(JSON.stringify(g.table), /−10/);
  assert.equal(schema.editionOf(g,'unknown'), g);
  const bad = structuredClone(g);
  bad.editions[0].source = 'http://example.org';
  assert.throws(() => schema.validateGameData(bad), /HTTPS/);
  bad.editions[0] = {...g.editions[0],edition:' '+g.edition};
  assert.throws(() => schema.validateGameData(bad), /Duplicate edition label/);
  bad.editions[0] = bad.editions[1];
  assert.throws(() => schema.validateGameData(bad), /duplicate edition/);
});

test('Every table configuration validates and broken faction steps are rejected', async () => {
  const games = await readCatalog('games','www/art');
  const root = structuredClone(games.find(g=>g.id==='root'));
  root.table.factions[0].turn = 99;
  assert.throws(()=>schema.validateGameData(root),/faction/);
  const princess = games.find(g=>g.id==='rebel-princess');
  assert.deepEqual(princess.table.changes.filter(r=>r.at==='setup.0').flatMap(r=>r.players), princess.players);
  const spicy = games.find(g=>g.id==='spicy');
  spicy.fr.specialRules.pop();
  assert.throws(()=>schema.validateGameData(spicy), /special cards/);
});

test('Table overrides stay reachable and unique within their mode', async () => {
  const trio = (await readCatalog('games','www/art')).find(g=>g.id==='trio');
  const teams = trio.table.choice.options.find(o=>o.id==='teams');
  teams.changes.push({...teams.changes[0],players:[3]});
  assert.throws(()=>schema.validateGameData(trio),/Unreachable table rule/);
  teams.changes.at(-1).players = [teams.changes[0].players[0]];
  assert.throws(()=>schema.validateGameData(trio),/Duplicate table rule/);
});

test('Each edition retains its defining rule in both languages', async () => {
  const games = await readCatalog('games','www/art');
  const find = id => games.find(g=>g.id===id);
  for(const l of ['fr','en']) {
    const pirate=find('skull-king');
    assert.match(pirate[l].end,/40/);
    assert.match(schema.editionOf(pirate,'schmidt')[l].end,/50/);
    assert.deepEqual(schema.editionOf(find('dixit'),'six').players,[3,4,5,6]);
    const flip=find('flip-7');
    assert.match(flip[l].turn[1],/autre personne|another active player/);
    assert.match(schema.editionOf(flip,'the-op')[l].turn[1],/annulées|Cancel/);
    assert.match(schema.editionOf(flip,'the-op')[l].end,/pas de départage|no tiebreaker/);
    const eco=schema.editionOf(find('jungle-speed'),'eco');
    assert.equal(eco[l].turn.length,4);
    assert.deepEqual(eco.expansions,[]);
  }
});

test('Filters combine supported player counts, duration and complexity, including expansions', async () => {
  const games = await readCatalog('games', 'www/art');
  const find = id => games.find(game => game.id === id);
  const matches = (game, filters, owned = []) => expansions.matchesFilters(game,
    playersWithExpansions(game, new Set(owned)), filters);
  assert.equal(matches(find('quoridor'), { min: '3', max: '3' }), false);
  assert.equal(matches(find('quoridor'), { min: '2', max: '2' }), true);
  assert.equal(expansions.matchesFilters({}, [1], { max: '2' }), true);
  assert.equal(matches(find('agricola'), { min: '1', max: '1' }), true);
  assert.equal(matches(find('quoridor'), { max:'1' }), false);
  assert.equal(matches(find('quoridor'), { min: '3', max: '4' }), true);
  assert.equal(matches(find('flip-7'), { min: '15' }), true);
  assert.equal(matches(find('faraway'), { min: '7', max: '7' }), false);
  assert.equal(matches(find('faraway'), { min: '7', max: '7', level: '2', duration: '25' }, ['peuple-du-dessous']), true);
  assert.equal(matches(find('faraway'), { level: '1' }), false);
  assert.equal(matches(find('faraway'), { duration: '24' }), false);
});

test('All catalog guides can be loaded and validated', async () => {
  assert((await readCatalog('games', 'www/art')).length > 0);
});

test('The mission catalog covers every boxed mission and restricts unavailable setups', async () => {
  const games = await readCatalog('games', 'www/art');
  const flights = games.find(g=>g.id==='sky-team').table.choice.options;
  assert.equal(flights.filter(o=>!o.expansion).length, 21);
  assert.equal(flights.filter(o=>o.expansion==='turbulences').length, 20);
  assert.equal(flights.filter(o=>o.expansion==='print-and-play').length, 14);
  assert.equal(flights.filter(o=>o.expansion==='ready-to-play').length, 4);
  const sky = games.find(g=>g.id==='sky-team');
  assert.ok(Buffer.byteLength(JSON.stringify(sky)) < 196608, 'Sky Team must fit the public submission form');
  const broken = structuredClone(sky);
  broken.table.choice.downloads['print-and-play'].fr = 'data:text/plain,invalid';
  assert.throws(()=>schema.validateGameData(broken),/download/);
  const bomb = games.find(g=>g.id==='bomb-busters');
  const missions = bomb.table.choice.options;
  assert.deepEqual(missions.map(m=>m.id), Array.from({length:66}, (_,i)=>'mission-'+(i+1)));
  for (const m of missions) {
    for (const n of m.players || bomb.players) {
      for (const at of ['setup.1','setup.2','turn.0']) {
        assert.equal(m.changes.filter(r=>r.at===at && r.players.includes(n)).length, 1, m.id+' / '+n+' / '+at);
      }
    }
  }
  assert.deepEqual(missions.filter(m=>m.players && !m.players.includes(2)).map(m=>m.id), ['mission-34','mission-65']);
});

test('Promotional trap details follow the expansion selection and language', async () => {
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

test('Expansions can be combined and removed without altering the base guide', async () => {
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

test('Two expansions cannot give conflicting instructions for the same step', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'premier-tour-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const game = JSON.parse(await readFile('games/skull-king.json', 'utf8'));
  const duplicate = structuredClone(game.expansions[0]);
  duplicate.id = 'autre-extension';
  duplicate.fr.replace['setup.1'] = 'Distribuez toutes les cartes.';
  game.expansions.push(duplicate);
  await writeFile(join(dir, 'jeu.json'), JSON.stringify(game));
  await assert.rejects(readCatalog(dir, 'www/art'), /Conflicting replacements for fr.setup.1/);
});

test('A French guide without artwork is included and an incomplete FAQ is rejected', async t => {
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

test('Multiple illustrations can share a step that exists in both languages', async t => {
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
  await assert.rejects(readCatalog(dir, 'www/art'), /Illustrated step does not exist/);
  item.at = 'end';
  delete item.en;
  await save();
  await assert.rejects(readCatalog(dir, 'www/art'), /Missing illustration caption/);
});
