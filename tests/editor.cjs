const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { resolve } = require('node:path');
const { chromium } = require('playwright');

async function library(t, platform) {
  const browser = await chromium.launch(process.env.CI ? {} : {channel:'chrome'});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:390,height:844}});
  if (platform) await page.addInitScript(platform => { window.Capacitor={getPlatform:()=>platform}; },platform);
  await page.route('https://library.test/', route => route.fulfill({path:resolve('dist/premier-tour.html'),contentType:'text/html'}));
  return page;
}
test('Rebel Princess keeps the chosen edition in the guide and game aid', async t => {
  const page = await library(t);
  await page.goto('https://library.test/#rebel-princess');
  assert.doesNotMatch(await page.locator('.rules').innerText(), /−10/);
  await page.locator('.editions a').filter({hasText:'Deluxe'}).click();
  await page.getByText(/Rebel of the Ball/).first().waitFor();
  await page.locator('.guide-actions .cta').click();
  await page.locator('#table-count').selectOption('4');
  await page.locator('form .cta').click();
  await page.getByText(/Wedding Gift/).waitFor();
  await page.reload();
  await page.locator('[data-lang=en]').click();
  await page.getByText(/Lowest running total/).waitFor();
  await page.locator('.back').click();
  await page.locator('.rules').waitFor();
  assert.match(await page.locator('.source').getAttribute('href'), /RPDX/);
  await page.locator('.editions a').filter({hasText:'Gigamic'}).click();
  await page.getByText(/winner of the last trick/i).waitFor();
  assert.doesNotMatch(await page.locator('.rules').innerText(), /−10/);
});

test('Happily Never After stays in Deluxe and Standard deals six princesses differently', async t => {
  const page = await library(t);
  await page.goto('https://library.test/#rebel-princess?edition=deluxe');
  const extra = page.getByRole('checkbox',{name:/Happily Never After/});
  await extra.check();
  await page.reload();
  assert.equal(await extra.isChecked(),true);
  await page.locator('.editions a').filter({hasText:'Standard'}).click();
  await page.getByText(/Reconnaître la Standard/).waitFor();
  assert.equal(await extra.count(),0);
  await page.locator('.guide-actions .cta').click();
  await page.locator('#table-count').selectOption('6');
  await page.locator('form .cta').click();
  await page.getByText(/la sixième choisit parmi les cinq/).waitFor();
  await page.locator('.editions a').filter({hasText:'Deluxe'}).click();
  await page.getByText(/deux nouvelles princesses/).waitFor();
  assert.doesNotMatch(await page.locator('.table-view').innerText(),/la sixième choisit/);
});

test('Switching boxes keeps the player count when possible and remembers the box in the library', async t => {
  const page = await library(t);
  await page.goto('https://library.test/');
  await page.locator('#search').fill('Deluxe');
  await page.locator('.card[href="#rebel-princess?edition=deluxe"]').click();
  await page.locator('.guide-actions .cta').click();
  await page.locator('#table-count').selectOption('4');
  await page.locator('.editions a').filter({hasText:'Gigamic'}).click();
  await page.locator('.editions [aria-current]').filter({hasText:'Gigamic'}).waitFor();
  assert.equal(await page.locator('#table-count').inputValue(),'4');
  await page.locator('form .cta').click();
  await page.locator('section').first().waitFor();
  await page.locator('.editions a').filter({hasText:'Deluxe'}).click();
  await page.getByText(/Wedding Gift/).waitFor();
  await page.goto('https://library.test/');
  await page.reload();
  assert.equal(await page.locator('.hero .cta').getAttribute('href'),'#rebel-princess?edition=deluxe');
  await page.goto('https://library.test/#/table/dixit?players=8&play=1');
  await page.locator('.editions a').filter({hasText:'3–6 · FR · 30'}).click();
  assert.equal(await page.locator('#table-count').inputValue(),'');
});

test('Dixit keeps the three different six-player endings separate', async t => {
  const page = await library(t);
  await page.goto('https://library.test/#/table/dixit?players=3&edition=six&play=1');
  const aid = page.locator('.table-view');
  assert.match(await aid.innerText(),/mélangez la défausse/);
  await page.locator('.editions a').filter({hasText:'Pioche'}).click();
  await aid.getByText(/ne met pas fin/).waitFor();
  assert.doesNotMatch(await aid.innerText(),/mélangez la défausse/);
  await page.locator('.editions a').filter({hasText:'US'}).click();
  await aid.getByText(/ou dès que la dernière carte/).waitFor();
  await page.locator('[data-lang=en]').click();
  await aid.getByText(/or when the last card/).waitFor();
});

test('A search can reach a different box and each edition uses its own rules', async t => {
  const page = await library(t);
  await page.goto('https://library.test/');
  await page.locator('[data-filter=min]').fill('5');
  await page.locator('[data-filter=max]').fill('5');
  await page.locator('.card[href="#agricola?edition=original"]').click();
  await page.locator('.rules').getByText(/six cartes vertes/).waitFor();
  for (const [id,edition,match,absent] of [
    ['skull-king','schmidt',/50 pour le Skull King/,/Barbe Grise|Kraken|14 jaune/],
    ['dixit','six',/jeton désignant/,/cadran/],
    ['codenames','iello-2025',/livret 2025/,/jouez ensemble contre le jeu/]
  ]) {
    await page.goto('https://library.test/#'+id+'?edition='+edition);
    await page.waitForFunction(id=>document.querySelector('.guide-actions .cta')?.hash.startsWith('#/table/'+id),id);
    const rules = await page.locator('.rules').textContent();
    assert.match(rules,match);
    assert.doesNotMatch(rules,absent);
  }
});

test('Mission setup follows the selected flight, expansion, language and crew size', async t => {
  const page = await library(t);
  await page.goto('https://library.test/#/table/sky-team');
  const mission = page.locator('#table-option');
  assert.equal(await mission.locator('option').count(), 22);
  assert.equal(await page.locator('#table-count').count(), 0);
  await mission.selectOption('prg-y');
  await page.getByRole('button', {name:'Afficher l’aide de partie'}).click();
  await page.getByRole('link', {name:'Modifier les choix'}).waitFor();
  assert.match(await page.locator('.table-view').innerText(), /différence entre les deux dés plus 1/);
  await page.goto('https://library.test/#/table/sky-team?option=ter-k&play=1');
  await page.locator('.table-form').waitFor();
  await page.goto('https://library.test/#/table/bomb-busters');
  await page.locator('#table-count').selectOption('3');
  await mission.selectOption('mission-34');
  await page.locator('#table-count').selectOption('2');
  assert.equal(await mission.inputValue(), '');
  assert.equal(await mission.locator('[value="mission-65"]').isDisabled(), true);
  await mission.selectOption('mission-10');
  await page.getByRole('button', {name:'Afficher l’aide de partie'}).click();
  await page.getByRole('link', {name:'Modifier les choix'}).waitFor();
  assert.match(await page.locator('.table-view').innerText(), /12 minutes/);
  assert.doesNotMatch(await page.locator('.table-view').innerText(), /15 minutes/);
});

test('Sky Team resolves traffic at round start before crew actions', async t => {
  const page = await library(t);
  const roundStart = page.locator('.table-view section:has(ol) > p').first();
  await page.goto('https://library.test/#/table/sky-team?option=osl-g&play=1');
  assert.match(await roundStart.innerText(), /dé noir de trafic deux fois en case 1 .*une fois en case 4/);
  assert.match(await roundStart.innerText(), /de la case 3 à la case 5.*en case 5, sans lancer/);
  await page.locator('[data-lang="en"]').click();
  assert.match(await roundStart.innerText(), /black traffic die twice on space 1 .*once on space 4/);
  assert.match(await roundStart.innerText(), /from space 3 to space 5.*on space 5 with no traffic roll/);
  await page.goto('https://library.test/#/table/sky-team?option=prg-y&play=1');
  assert.match(await roundStart.innerText(), /once on space 4 and once on space 6\. Make no traffic roll on the starting space/);
  await page.goto('https://library.test/#/table/sky-team?option=yul-g&play=1');
  assert.match(await roundStart.innerText(), /leave the black traffic die in the box/);
});

test('Sky Team explains collisions and applies the selected approach’s landing checks', async t => {
  const page = await library(t);
  await page.goto('https://library.test/#sky-team');
  const diagram = page.locator('figure').filter({hasText:'Un jeton Avion est en case 4'});
  await diagram.locator('img').evaluate(img => img.decode());
  await page.getByLabel(/J’ai l’extension.*Turbulences/).check();
  const aid = page.locator('.table-view');
  await page.goto('https://library.test/#/table/sky-team?option=yul-g&play=1');
  assert.match(await aid.innerText(), /les cases 3 et 4 doivent donc être libres/);
  assert.match(await aid.innerText(), /un voyant de train ou de volet reste éteint/);
  await page.goto('https://library.test/#/table/sky-team?option=waw-y&play=1');
  assert.match(await aid.innerText(), /train bloqué en position rentrée/);
  assert.doesNotMatch(await aid.innerText(), /un voyant de train ou de volet reste éteint/);
  await page.locator('[data-lang="en"]').click();
  await page.goto('https://library.test/#/table/sky-team?option=ter-k&play=1');
  assert.match(await aid.innerText(), /you collide and immediately lose/);
  assert.match(await aid.innerText(), /if the axis is missing its blue or orange die/);
  assert.doesNotMatch(await aid.innerText(), /either the axis or the engines are missing/);
});

test('Sky Team opens the official sheet for the chosen language and flight', async t => {
  const page = await library(t);
  await page.goto('https://library.test/#sky-team');
  assert.match(await page.getByRole('link',{name:'Ouvrir Imprimer & jouer (PDF)'}).getAttribute('href'),/Print&Play_FR\.pdf$/);
  await page.getByLabel('Inclure Imprimer & jouer').check();
  await page.getByLabel('Inclure Prêt à jouer').check();
  await page.getByRole('link',{name:/Préparer ma partie/}).click();
  const mission = page.locator('#table-option');
  await mission.waitFor();
  assert.equal(await mission.locator('option').count(), 40);
  await mission.selectOption('p-dus-k');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.getByRole('button',{name:'Afficher l’aide de partie'}).click();
  await page.getByRole('link',{name:'Modifier les choix'}).waitFor();
  const aid = page.locator('.table-view');
  assert.match(await aid.innerText(), /octobre 2023/);
  assert.match(await aid.innerText(), /60 secondes/);
  assert.match(await aid.getByRole('link',{name:/Ouvrir Imprimer/}).getAttribute('href'),/Print&Play_FR\.pdf#page=12$/);
  await page.locator('[data-lang="en"]').click();
  assert.match(await aid.getByRole('link',{name:/Open Print/}).getAttribute('href'),/Print&Play_EN\.pdf#page=12$/);
  await page.goto('https://library.test/#/table/sky-team?option=ready-prg-r&play=1');
  assert.match(await aid.innerText(), /green track at the clouds.*red\/black altitude/);
  assert.match(await aid.innerText(), /extra traffic on spaces 1 and 2/);
  assert.equal(await aid.locator('ul li').count(), 6);
  assert.match(await aid.getByRole('link',{name:/Open Ready/}).getAttribute('href'),/ReadyToPlay_EN\.pdf#page=2$/);
  await page.goto('https://library.test/#/table/sky-team?option=p-blq-g&play=1');
  assert.equal(await aid.locator('ul li').count(), 0);
  assert.match(await aid.innerText(), /Fuel leak/);
});

test('Export preserves each guide and submission requires confirmation', async t => {
  const page = await library(t);
  await page.addInitScript(() => {
    const normal = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (!this.download) return normal.call(this);
      window.lastExport = {name:this.download, content:fetch(this.href).then(r=>r.json())};
    };
  });
  for (const file of await fs.readdir('games')) {
    const original = JSON.parse(await fs.readFile('games/'+file,'utf8'));
    await page.goto('https://library.test/#/edit/'+file.slice(0,-5));
    await page.getByRole('button',{name:'Télécharger ma fiche'}).click();
    const saved = await page.evaluate(async()=>({file:lastExport.name,data:await lastExport.content}));
    assert.equal(saved.file,file);
    assert.deepEqual(saved.data,original);
  }
  await page.goto('https://library.test/#/edit/faraway');
  await page.getByLabel('Nom du jeu',{exact:true}).first().fill('Faraway corrigé');
  await page.route('https://martinconstant.com/jeux/proposer.php', async route=>{
    const request = new URLSearchParams(route.request().postData());
    assert.equal(JSON.parse(request.get('game')).fr.name,'Faraway corrigé');
    assert.equal(JSON.parse(request.get('base')).fr.name,'Faraway');
    assert.equal(request.get('slug'),'faraway');
    await route.fulfill({json:{draft:'a'.repeat(48)},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.getByRole('button',{name:'Proposer ma fiche'}).click();
  const confirmation=page.getByRole('link',{name:'Confirmer sur martinconstant.com'});
  await confirmation.waitFor();
  assert.equal(await confirmation.getAttribute('href'),'https://martinconstant.com/jeux/proposer.php?draft='+'a'.repeat(48));
});

test('Drafts survive reload without changing raw input or losing English', async t => {
  const page=await library(t);
  await page.goto('https://library.test/#/edit/quoridor');
  const players=page.getByLabel(/Joueurs \(ex/);
  await players.fill('2, ');
  await page.getByLabel('Inclure la traduction anglaise').uncheck();
  await page.reload();
  assert.equal(await players.inputValue(),'2, ');
  await page.getByLabel('Inclure la traduction anglaise').check();
  assert.equal(await page.getByLabel('Nom du jeu',{exact:true}).last().inputValue(),'Quoridor');
  await players.fill('2');
  await page.getByText('Télécharger ma fiche').click();
  assert.match(await page.locator('[role=status]').innerText(),/effectifs/);
  await page.getByLabel('Durée moyenne (minutes)').fill('0');
  await page.locator('form summary').first().click();
  await page.getByText('Télécharger ma fiche').click();
  assert.equal(await page.locator('input[type=number]').isVisible(),true);
  assert.match(await page.locator('[role=status]').innerText(),/durée/);
});

test('An older response cannot confirm changed content and indexed steps cannot silently move', async t=>{
  const page=await library(t);
  let release;
  const delay=new Promise(resolve=>{release=resolve;});
  await page.route('**/proposer.php',async route=>{
    await delay;
    await route.fulfill({json:{draft:'a'.repeat(48)},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('https://library.test/#/edit/faraway');
  const request=page.waitForRequest('**/proposer.php');
  await page.getByText('Proposer ma fiche').click();
  await request;
  const setup=page.getByLabel(/Mise en place \(une étape/).first();
  await setup.fill('Nouvelle étape.\n'+await setup.inputValue());
  release();
  await page.locator('.editor-submit button[type=button]:enabled').waitFor();
  assert.equal(await page.locator('.editor-submit a').last().isVisible(),false);
  await page.getByText('Télécharger ma fiche').click();
  assert.match(await page.locator('[role=status]').innerText(),/numéro des étapes/);
});

test('Duplicate replacements stay editable but cannot be exported', async t=>{
  const page=await library(t);
  await page.goto('https://library.test/#/edit/skull-king');
  await page.getByText('Illustrations et extensions',{exact:true}).click();
  await page.getByText('Ajouter · Règles remplacées',{exact:true}).first().click();
  const targets=page.getByLabel('Quelle règle change ?');
  await targets.nth(1).selectOption(await targets.first().inputValue());
  await page.getByText('Télécharger ma fiche').click();
  assert.match(await page.locator('[role=status]').innerText(),/deux fois/);
});

test('Spicy separates optional cards and its edit button opens the current language first', async t => {
  const page = await library(t);
  for (const [code, current, next, special, edit] of [
    ['en','English','Français','Special rules','Edit this guide'],
    ['fr','Français','English','Règles spéciales','Modifier cette fiche']
  ]) {
    await page.goto('https://library.test/#spicy');
    await page.locator('[data-lang="'+code+'"]').click();
    const section = page.locator('.rules section').filter({has:page.getByRole('heading',{name:special,exact:true})});
    assert.equal(await section.locator('details').count(),7);
    await page.locator('.guide-title').getByRole('link',{name:edit}).click();
    const summaries = page.locator('form > details > summary');
    await summaries.first().waitFor();
    assert.deepEqual((await summaries.allTextContents()).slice(1,3),[current,next]);
    assert.equal(await summaries.nth(1).evaluate(node=>node.parentElement.open),true);
    assert.equal(await summaries.nth(2).evaluate(node=>node.parentElement.open),false);
    assert.equal(await page.locator('.editor-picker select').inputValue(),'spicy');
  }
});

test('An edit cannot silently reassign a Spicy card number', async t => {
  const page = await library(t);
  await page.goto('https://library.test/#/edit/spicy');
  const titles = page.getByRole('group',{name:'Règles spéciales',exact:true}).getByLabel('Titre',{exact:true});
  const a = await titles.nth(1).inputValue();
  await titles.nth(1).fill(await titles.nth(2).inputValue());
  await titles.nth(2).fill(a);
  await page.getByText('Télécharger ma fiche').click();
  assert.match(await page.locator('[role=status]').innerText(),/cartes spéciales/);
});

test('My game adapts to the group and opens fixed games without questions', async t => {
  const page = await library(t);
  async function configure(id, count) {
    await page.goto('https://library.test/#'+id);
    await page.getByRole('link',{name:'Préparer ma partie',exact:true}).click();
    await page.getByLabel('Combien de joueurs ?').selectOption(String(count));
  }
  const start = () => page.getByRole('button',{name:'Afficher l’aide de partie'}).click();
  await configure('rebel-princess',5);
  await start();
  await page.getByText(/distribuez-en 8 par personne/).waitFor();
  await page.getByText(/15 demandes avant les effets de manche/).waitFor();
  await page.reload();
  await page.getByText(/distribuez-en 8 par personne/).waitFor();
  await page.getByRole('link',{name:'Modifier les choix'}).click();
  assert.equal(await page.getByLabel('Combien de joueurs ?').inputValue(),'5');
  await page.getByLabel('Combien de joueurs ?').selectOption('3');
  await start();
  await page.getByText(/14 demandes avant les effets de manche/).waitFor();
  await configure('root',2);
  await page.getByLabel('Marquise de Chat').check();
  await start();
  await page.getByRole('alert').getByText(/une faction par joueur/).waitFor();
  await page.getByLabel('Dynasties de la Canopée').check();
  await start();
  await page.getByText(/Posez le donjon dans un coin/).waitFor();
  assert.doesNotMatch(await page.locator('.table-view').innerText(),/Vagabond|partisans de la bonne couleur/);
  await configure('secret-hitler',8);
  await start();
  await page.getByText(/5 enveloppes libérales, 2 pour les fascistes/).waitFor();
  await configure('feed-the-kraken',11);
  await page.getByLabel('Quelle traversée jouez-vous ?').selectOption('short');
  await start();
  await page.getByText(/5 marins, 4 pirates et un chef du culte ainsi qu’un cultiste/).waitFor();
  await page.getByText(/19 cartes Navigation/).waitFor();
  await page.locator('[data-lang="en"]').click();
  await page.getByText(/5 sailors, 4 pirates and one cult leader plus one cultist/).waitFor();
  await page.goto('https://library.test/#puissance-4');
  await page.getByRole('link',{name:'Set up my game',exact:true}).click();
  await page.getByRole('heading',{name:'On your turn'}).waitFor();
  assert.equal(await page.locator('.table-form').count(),0);
});

test('Terraforming Mars combines the selected map, player count and expansions', async t => {
  const page = await library(t);
  await page.goto('https://library.test/#terraforming-mars');
  await page.locator('.expansion-menu summary').click();
  for (const id of ['amazonis-vastitas', 'prelude', 'venus-next', 'colonies']) {
    await page.locator('.expansions input[value="' + id + '"]').check();
  }
  await page.locator('.guide-actions .cta').click();
  await page.locator('#table-count').selectOption('1');
  const map = page.locator('#table-option');
  assert.equal(await map.locator('option[value=hellas]').count(), 0);
  await map.selectOption('amazonis');
  await page.locator('form .cta').click();
  const aid = page.locator('.table-view');
  await aid.locator('section').first().waitFor();
  const solo = await aid.innerText();
  for (const rule of [/14 NT/, /génération 13/, /18 % et 11 océans/, /0 à 33 %/, /gardez-en 3/, /piste de Vénus doivent être au maximum/]) {
    assert.match(solo, rule);
  }
  assert.doesNotMatch(solo, /échéance est la génération 1[245]|35 NT/);
  await page.locator('[data-lang="en"]').click();
  assert.match(await aid.innerText(), /deadline is generation 13/);
  await page.goto('https://library.test/#/table/terraforming-mars?players=2&option=tharsis&play=1');
  await page.getByText(/no points for second place/).waitFor();
  assert.match(await aid.innerText(), /5 random Colony tiles/);
  assert.doesNotMatch(await aid.innerText(), /11 oceans|deadline is generation/);
  await page.goto('https://library.test/#terraforming-mars');
  await page.locator('.expansion-menu summary').click();
  await page.locator('.expansions input[value=automa]').check();
  await page.goto('https://library.test/#/table/terraforming-mars?players=1&option=tharsis&play=1');
  await page.getByText(/Start at 20 TR each/).waitFor();
  assert.doesNotMatch(await aid.innerText(), /deadline is generation|14 TR|Venus track must be full/);
});

test('Agricola shows the board for each count and resolves both expansions at six', async t => {
  const page = await library(t);
  await page.addInitScript(()=>localStorage.setItem('expansion/agricola/cinq-six-joueurs','1'));
  for (const [i,board] of [/bande de score étroite/,/bande de score étroite/,/ajoute quatre cases/,/ses six cases/,/cinquième ferme/,/face 6 visible/].entries()) {
    await page.goto('https://library.test/#/table/agricola?players='+(i+1)+'&play=1');
    await page.getByText(board).waitFor();
  }
  await page.locator('[data-lang="en"]').click();
  await page.getByText(/under the 3-clay Fireplace/).waitFor();
  await page.getByText(/4, 3, 2, 2, 2 and 1 cards/).waitFor();
  await page.evaluate(()=>localStorage.setItem('expansion/agricola/fermiers-de-la-lande','1'));
  await page.reload();
  await page.getByText(/12 stacks of two/).waitFor();
  await page.getByText(/other 13 cards/).waitFor();
  assert.doesNotMatch(await page.locator('.table-view').innerText(),/under the 3-clay Fireplace|4, 3, 2, 2, 2 and 1 cards/);
});

test('Every published guide and game aid renders in both languages with the supported player counts', async t => {
  const page = await library(t);
  await page.goto('https://library.test/');
  let total = 0;
  for (const code of ['fr','en']) {
    await page.locator('[data-lang="'+code+'"]').click();
    total += await page.evaluate(async () => {
      let checked = 0;
      for (const game of games.flatMap(g=>[g,...(g.editions||[]).map(e=>editionOf(g,e.id))])) {
        const ids = (game.expansions || []).map(e=>e.id);
        const packs = [[], ...ids.map(id=>[id])];
        if (ids.length > 1) packs.push(ids);
        for (const selection of packs) {
          const active = new Set(selection);
          owned.set(game.id,active);
          guide(game);
          const label = [game.id,game.editionId,lang,...selection].join('/');
          if (!selection.length) await Promise.all([...app.querySelectorAll('img')].map(img=>img.decode()));
          const sources = new Set([...selection,...Object.keys(game.table?.choice?.downloads || {})]);
          if (app.querySelectorAll('.rules section').length < 6 ||
              app.querySelectorAll('.source').length !== sources.size+1) throw Error(label);
          const counts = playersWithExpansions(game,active);
          const table = game.table || {};
          for (const n of Array.isArray(counts) ? counts : [counts,counts+1,counts+2,12]) {
            const choices = table.choice?.players.includes(n) ? table.choice.options.filter(o=>
              (!o.players || o.players.includes(n)) && (!o.expansion || active.has(o.expansion))) : [null];
            for (const choice of choices) {
              const params = new URLSearchParams({play:'1',players:String(n)});
              if (choice) params.set('option',choice.id);
              const factions = (table.factions || []).filter(f=>!f.expansion || active.has(f.expansion));
              for (const f of factions.slice(0,n)) params.append('faction',f.id);
              renderTable(game,params);
              if (app.querySelectorAll('.table-view section').length < 3 ||
                  /\bundefined\b|\[object Object\]/.test(app.textContent)) throw Error(label+' '+params);
              checked++;
            }
          }
        }
      }
      return checked;
    });
  }
  t.diagnostic(total+' localized game aids checked');
});

test('Root orders only chosen factions and keeps advanced draft order on reload', async t => {
  const page = await library(t);
  await page.addInitScript(()=>{
    for (const id of ['maraude','riviere','homeland']) localStorage.setItem('expansion/root/'+id,'1');
  });
  const setup = () => page.locator('section').filter({has:page.getByRole('heading',{name:'Installation des factions',exact:true})});
  await page.goto('https://library.test/#/table/root?players=4&faction=vagabond&faction=alliance&faction=eyrie&faction=cats&play=1');
  assert.deepEqual(await setup().locator('h3').allTextContents(),['1. Marquise de Chat','2. Dynasties de la Canopée','3. Alliance de la Forêt','4. Vagabond']);
  assert.match(await setup().innerText(),/coin diagonalement opposé au donjon/);
  assert.match(await setup().innerText(),/objet marqué R par ruine/);
  assert.match(await page.locator('.table-view').innerText(),/trois clairières.*coalition/);
  await page.locator('[data-lang="en"]').click();
  await page.getByText(/three supporters.*face down/i).waitFor();
  await page.locator('[data-lang="fr"]').click();
  await page.goto('https://library.test/#/table/root?players=3&faction=company&faction=cult&faction=eyrie&play=1');
  assert.deepEqual(await setup().locator('h3').allTextContents(),['1. Dynasties de la Canopée','2. Culte des Lézards','3. Compagnie de la Rivière']);
  assert.match(await setup().innerText(),/Canopée s’installe en premier/);
  assert.doesNotMatch(await page.locator('.table-view').innerText(),/donjon|Vagabond|cartes Grenouille/i);
  await page.getByRole('link',{name:'Modifier les choix'}).click();
  await page.getByLabel('Comment installez-vous les factions ?').selectOption('draft');
  for (const [i,id] of ['company','eyrie','cult'].entries()) await page.getByRole('combobox',{name:'Choix '+(i+1),exact:true}).selectOption(id);
  await page.getByRole('button',{name:'Afficher l’aide de partie'}).click();
  await setup().getByText(/deux clairières intermédiaires/).waitFor();
  await page.reload();
  assert.deepEqual(await setup().locator('h3').allTextContents(),['1. Compagnie de la Rivière','2. Dynasties de la Canopée','3. Culte des Lézards']);
  await page.getByRole('link',{name:'Modifier les choix'}).click();
  assert.equal(await page.getByRole('combobox',{name:'Choix 1',exact:true}).inputValue(),'company');
  await page.getByLabel('Combien de joueurs ?').selectOption('2');
  assert.equal(await page.locator('select[name=faction] option[value=company]').count(),0);
  await page.goto('https://library.test/#/table/trio?players=3&option=simple&play=1');
  await page.getByText(/^Gagnez immédiatement avec trois trios quelconques/).waitFor();
  assert.doesNotMatch(await page.locator('.table-view').innerText(),/partenaire|équipe adverse|binôme/i);
});

test('Standard setups stay distinct from variants at the same player count', async t => {
  const page = await library(t);
  for (const [id,option,expected] of [
    ['trio','simple',/7 cartes par personne/], ['trio','teams-picante',/9 cartes à chacun/],
    ['6-qui-prend','normal',/104 cartes/], ['6-qui-prend','pro',/1 à 44/],
    ['obscurio','beginner',/15 jetons/], ['obscurio','expert',/10 jetons/]
  ]) {
    await page.goto('https://library.test/#/table/'+id+'?players=4&option='+option+'&play=1');
    await page.locator('.table-view').getByText(expected).first().waitFor();
  }
});

test('Player-specific aids explain the three-player bounty and solo duration', async t => {
  const page = await library(t);
  await page.addInitScript(()=>localStorage.setItem('expansion/bang/dodge-city','1'));
  await page.goto('https://library.test/#/table/bang?players=3&play=1');
  const rules = page.locator('.table-view section');
  assert.match((await rules.allInnerTexts()).join(' '),/L’adjoint commence.*piochez trois cartes/s);
  assert.doesNotMatch((await rules.allInnerTexts()).join(' '),/shérif/i);
  await page.goto('https://library.test/#/table/endeavor-eaux-profondes?players=1&play=1');
  await page.locator('.aid-goal summary').click();
  await page.getByText(/sept en solo/).waitFor();
});

test('The Jungle Speed expansion keeps two-hand scoring and only shows colour duels from four players', async t => {
  const page = await library(t);
  await page.addInitScript(()=>localStorage.setItem('expansion/jungle-speed/extension-80-cartes','1'));
  await page.goto('https://library.test/#/table/jungle-speed?players=2&play=1');
  await page.locator('[data-lang="en"]').click();
  const aid = page.locator('.table-view');
  assert.match(await aid.innerText(), /each player has emptied one hand/);
  assert.doesNotMatch(await aid.innerText(), /match colours regardless of shape/);
  await page.goto('https://library.test/#/table/jungle-speed?players=4&play=1');
  await aid.getByText(/match colours regardless of shape/).waitFor();
});

test('Create a complete French guide and export its JSON', async t => {
  const page=await library(t);
  await page.goto('https://library.test/#/create');
  const form=page.locator('form');
  const values=[
    ['Éditeur','Test'],['Lien vers la règle officielle','example.org/rules'],
    ['Joueurs (ex. 2, 3, 4 ou 3+)','2, 3'],['Durée moyenne (minutes)','15'],
    ['Nom du jeu','Jeu testé !'],['Type de jeu','Cartes'],['Présentation courte','Une course'],['But du jeu','Gagner la course'],
    ['Mise en place (une étape par ligne)','Distribuez.'],['Déroulé de la partie','Alternez.'],
    ['Déroulé d’un tour (une étape par ligne)','Piochez.\nJouez.'],['Fin de partie','Le premier gagne.'],
    ['Question','Qui commence ?'],['Réponse','Le donneur.']
  ];
  for(const [label,value] of values) await form.getByLabel(label,{exact:true}).first().fill(value);
  await form.getByText('Illustrations et extensions',{exact:true}).click();
  await form.getByRole('button',{name:'Ajouter · Illustrations',exact:true}).click();
  await form.getByLabel('Image à montrer').selectOption({index:1});
  await form.getByLabel('Où montrer cette image ?').selectOption({value:'turn.1'});
  await form.getByLabel('Légende FR').fill('Voici la deuxième action.');
  assert.doesNotMatch(await form.innerText(),/www\/art\/|https|turn\.0|JSON/i);
  const download=page.waitForEvent('download',{timeout:5000});
  await page.getByRole('button',{name:'Télécharger ma fiche'}).click();
  const saved=await download;
  assert.equal(saved.suggestedFilename(),'jeu-teste.json');
  const data=JSON.parse(await fs.readFile(await saved.path(),'utf8'));
  assert.deepEqual(data.fr.turn,['Piochez.','Jouez.']);assert.equal(data.en,undefined);
  assert.equal(data.illustrations[0].at,'turn.1'); assert.equal(data.source,'https://example.org/rules');
});

test('A late mobile update keeps expansion choices usable in the open guide', async t=>{
  const page=await library(t,'android');
  const feed=JSON.parse(await fs.readFile('dist/catalog-v1.json','utf8'));
  feed.games.find(g=>g.id==='faraway').fr.name='Faraway II';
  let release;
  const delay=new Promise(resolve=>{release=resolve;});
  await page.route('**/catalog-v1.json',async route=>{
    await delay;
    await route.fulfill({json:feed,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('https://library.test/#faraway');
  await page.getByRole('heading',{name:'Faraway',exact:true}).waitFor();
  release();
  await page.getByRole('heading',{name:'Faraway II'}).waitFor();
  await page.getByLabel(/Peuple du dessous/i).check();
  await page.locator('.guide-actions .cta').click();
  await page.locator('#table-count').selectOption('7');
});

test('Solo games and conditional steps work without extra setup data', async t=>{
  const page=await library(t);
  await page.goto('https://library.test/');
  await page.locator('[data-filter=max]').fill('1');
  assert.deepEqual(await page.locator('.card h3').allTextContents(),['Agricola','Endeavor : Eaux profondes','Terraforming Mars']);
  assert.deepEqual(await page.evaluate(()=>{
    const jungle=structuredClone(games.find(g=>g.id==='jungle-speed'));
    delete jungle.table.changes;
    validateGameData(jungle);
    renderTable(jungle,new URLSearchParams());
    const asks = !!app.querySelector('#table-count');
    const sky=structuredClone(games.find(g=>g.id==='sky-team'));
    sky.table.choice.options=sky.table.choice.options.filter(o=>o.expansion);
    validateGameData(sky);
    renderTable(sky,new URLSearchParams());
    return [asks,!!app.querySelector('.table-view section')];
  }),[true,true]);
});

for (const platform of ['android','ios']) test(platform+' retains the catalog after restarting offline',async t=>{
  const page=await library(t,platform);
  const feed=JSON.parse(await fs.readFile('dist/catalog-v1.json','utf8'));
  feed.games.push({...structuredClone(feed.games[0]),id:'test-en-ligne',fr:{...feed.games[0].fr,name:'Nouveau jeu test'}});
  const url='https://martinconstant.com/jeux/catalog-v1.json';
  await page.route(url,route=>route.fulfill({json:feed,headers:{'Access-Control-Allow-Origin':'*'}}));
  await page.goto('https://library.test/');
  await page.getByText('Nouveau jeu test',{exact:true}).waitFor();
  await page.unroute(url);
  await page.route(url,route=>route.abort());
  await page.reload();
  await page.getByText('Nouveau jeu test',{exact:true}).click();
  await page.locator('figure img').first().evaluate(img=>img.decode());
  assert.equal(await page.locator('.guide-title h1').textContent(),'Nouveau jeu test');
});
