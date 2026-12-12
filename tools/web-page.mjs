import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { readCatalog } from './catalog.mjs';
import schema from '../www/game-schema.js';

const read = name => readFileSync(join('www', name), 'utf8');
const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
function embed(file) {
  const type = mime[extname(file)];
  if (!type) throw new Error('Unknown file format : ' + file);
  return 'data:' + type + ';base64,' + readFileSync(join('www', file)).toString('base64');
}

const games = await readCatalog('games', 'www/art');
const images = new Set(['icon.png', ...games.flatMap(schema.validateGameData)]);
const art = Object.fromEntries([...images].map(file => [file, embed('art/' + file)]));
const css = read('style.css').replace(/url\("([^"]+)"\)/g, (_, path) => 'url("' + embed(path) + '")');
const licenses = readdirSync('www/fonts').filter(file => file.endsWith('-LICENSE.txt'))
  .map(file => read('fonts/' + file)).join('\n\n');
const scripts = ['globalThis.premierTourArtwork = ' + JSON.stringify(art) + ';'];
const page = read('index.html')
  .replace('href="art/icon.png"', () => 'href="' + art['icon.png'] + '"')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + css + '</style>')
  .replace(/<script defer src="([^"]+)"><\/script>/g, (_, file) => {
    scripts.push(read(file));
    return '';
  })
  .replace('</body>', () => '<script type="text/plain" id="font-licenses">' + licenses + '</script>\n'
    + '<script>' + scripts.join('\n').replace(/<\/script/gi, '<\\/script') + '</script>\n</body>');

assert(scripts.length > 1 && !/<script\b[^>]*\bsrc=|<link\b[^>]*\bhref="(?!data:)|url\("(?!data:)/i.test(page),
  'The page still references an external asset.');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/premier-tour.html', page);
writeFileSync('dist/first-turn.html', page);
writeFileSync('dist/catalog-v1.json', JSON.stringify({version: 1, games, artwork: art}));
