import assert from 'node:assert/strict';
import { access, readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';

import schema from '../www/game-schema.js';
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function readCatalog(directory, artwork) {
  const files = (await readdir(directory)).filter(name => name.endsWith('.json')).sort();
  const catalog = [];
  for (const file of files) {
    try {
      const id = basename(file, '.json');
      assert(slug.test(id), 'Invalid file name');
      const game = JSON.parse(await readFile(join(directory, file), 'utf8'));
      for (const image of schema.validateGameData(game)) await access(join(artwork, image));
      catalog.push({ ...game, id });
    } catch (error) {
      throw new Error(file + ' — ' + error.message, { cause: error });
    }
  }
  assert(catalog.length, 'No game guides found');
  assert(catalog.filter(game => game.featured).length <= 1, 'Only one guide can be featured');
  return catalog;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const games = await readCatalog('games', 'www/art');
  await writeFile('www/catalog.js', '// Generated from games/ by npm run build.\nconst games = ' + JSON.stringify(games) + ';\n');
  console.log(games.length + ' guides validated.');
}
