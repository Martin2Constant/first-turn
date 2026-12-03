// Apply player-count instructions to their original steps before combining expansions.
function tableRules(game, code, owned, count, option) {
  const base = {...game[code], setup:[...game[code].setup], turn:[...game[code].turn]};
  const versions = new Map();
  for (const row of [...(game.table?.changes || []), ...(option?.changes || [])]) {
    if (!row.players.includes(count)) continue;
    const text = row[code] || row.fr;
    if (row.expansion) {
      if (!owned.has(row.expansion)) continue;
      const patch = versions.get(row.expansion) || {};
      patch[row.at] = text;
      versions.set(row.expansion, patch);
    } else {
      const [key, step] = row.at.split('.');
      if (step === undefined) base[key] = text;
      else base[key][Number(step)] = text;
    }
  }
  const expansions = (game.expansions || []).map(e => {
    const changes = versions.get(e.id);
    if (!changes) return e;
    const patch = e[code] || e.fr;
    return {...e, [code]:{...patch, replace:{...patch.replace,...changes}}};
  });
  return selectedRules({...game,[code]:base,expansions}, code, owned);
}

function renderTable(game, params) {
  const tr = (fr,en) => lang === 'fr' ? fr : en;
  const code = contentLang(game), ownedHere = owned.get(game.id);
  const table = game.table || {};
  const counts = playersWithExpansions(game, ownedHere);
  const factions = (table.factions || []).filter(f => !f.expansion || ownedHere.has(f.expansion));
  const askCount = Boolean(factions.length || table.changes?.some(row => !row.expansion || ownedHere.has(row.expansion)));
  const cards = table.specialCards ? copy(game).specialRules.slice(1) : [];
  const hasQuestions = askCount || cards.length > 0;
  const count = Number(params.get('players'));
  const choice = table.choice;
  const askChoice = choice?.players.includes(count);
  const option = askChoice ? choice.options.find(item=>item.id===params.get('option')) : null;
  const chosen = new Set(params.getAll('faction'));
  const selected = factions.filter(f => chosen.has(f.id));
  const validCount = !askCount || (Array.isArray(counts) ? counts.includes(count) : Number.isSafeInteger(count) && count >= counts);
  const badPair = selected.some(f => f.excludes?.some(id => chosen.has(id)) || (f.requires && !chosen.has(f.requires)));
  const ready = validCount && (!askChoice || option) && (!factions.length || (selected.length === count && !badPair));
  const playing = !hasQuestions || (params.get('play') === '1' && ready);
  const url = '#/table/'+game.id;
  const mode = tr('À table','At the table');
  document.title = mode+' · '+copy(game).name;
  const back = '<a class="back" href="#'+game.id+'">'+icon('back')+tr('Fiche du jeu','Game guide')+'</a>';
  const shell = body => { app.innerHTML = '<div class="table-view">'+back+'<div class="genre">'+mode+'</div><h1 tabindex="-1">'+title(game)+'</h1>'+body+'</div>'; };
  const check = (key,id,label,checked) => '<label><input type="checkbox" name="'+key+'" value="'+escapeText(id)+'" '+(checked?'checked':'')+'>'+escapeText(label)+'</label>';
  if (!playing) {
    const countLabel = tr('Combien de joueurs ?','How many players?');
    const countField = Array.isArray(counts)
      ? '<select required id="table-count" name="players"><option value="">'+tr('Choisir','Choose')+'</option>'+counts.map(n=>'<option '+(n===count?'selected':'')+'>'+n+'</option>').join('')+'</select>'
      : '<input required id="table-count" name="players" type="number" min="'+counts+'" value="'+(validCount?count:'')+'">';
    shell('<form class="table-form">'+(askCount?'<div><label for="table-count">'+countLabel+'</label>'+countField+'</div>':'')+
      (choice?'<div id="table-choice"><label for="table-option">'+escapeText(choice[code]||choice.fr)+'</label><select id="table-option" name="option"><option value="">'+tr('Choisir','Choose')+'</option>'+choice.options.map(item=>'<option value="'+escapeText(item.id)+'" '+(option===item?'selected':'')+'>'+escapeText(item[code]||item.fr)+'</option>').join('')+'</select></div>':'')+
      (factions.length?'<fieldset><legend>'+tr('Quelles factions jouez-vous ? Une par joueur.','Which factions are you playing? Choose one per player.')+'</legend>'+factions.map(f=>check('faction',f.id,(f[code]||f.fr)[0],chosen.has(f.id))).join('')+'</fieldset>':'')+
      (cards.length?'<fieldset><legend>'+escapeText(table.specialCards[code][0])+'</legend><p>'+tr('Pour une partie classique, laissez toutes les cases vides.','For a standard game, leave all boxes empty.')+'</p>'+cards.map(([name],i)=>check('card',String(i),name,params.getAll('card').includes(String(i)))).join('')+'</fieldset>':'')+
      '<p role="alert"></p><button class="cta" type="submit">'+tr('Afficher l’aide de partie','Show game aid')+'</button></form>');
    const form = app.querySelector('form');
    if (choice) {
      const update = () => {
        const show = choice.players.includes(Number(form.elements.players.value));
        form.querySelector('#table-choice').hidden = !show;
        form.elements.option.disabled = !show;
        form.elements.option.required = show;
      };
      form.elements.players.addEventListener('change',update);
      update();
    }
    form.addEventListener('change', () => {
      const answers = new URLSearchParams(new FormData(form));
      history.replaceState(null,'',url+'?'+answers);
      form.querySelector('[role=alert]').textContent='';
    });
    form.onsubmit = e => {
      e.preventDefault();
      const answers = new URLSearchParams(new FormData(form));
      const ids = answers.getAll('faction');
      let message = '';
      if (factions.length && ids.length !== Number(answers.get('players'))) message = tr('Sélectionnez une faction par joueur.','Select one faction per player.');
      else if (factions.some(f=>ids.includes(f.id) && (f.excludes?.some(id=>ids.includes(id)) || (f.requires && !ids.includes(f.requires))))) message = tr('Les Brigands et les Vagabonds s’excluent. Le second Vagabond nécessite le premier.','Knaves cannot play with Vagabonds. The second Vagabond needs the first.');
      if (message) { form.querySelector('[role=alert]').textContent=message; return; }
      answers.set('play','1');
      location.hash = url+'?'+answers;
    };
    return;
  }
  const rules = tableRules(game,code,ownedHere,count,option);
  const list = rows => '<ol>'+rows.map(s=>'<li>'+escapeText(s)+'</li>').join('')+'</ol>';
  const section = (heading,html) => '<section><h2>'+escapeText(heading)+'</h2>'+html+'</section>';
  const labelsHere = labels().sections;
  const parts = [];
  const extras = (game.expansions||[]).filter(e=>ownedHere.has(e.id)).map(e=>(e[code]||e.fr).name);
  const settings = [askCount?count+' '+(count===1?labels().player:labels().players):'',option?.[code]||option?.fr, ...selected.map(f=>(f[code]||f.fr)[0]),...extras].filter(Boolean);
  if (settings.length) parts.push('<p>'+settings.map(escapeText).join(' · ')+'</p>');
  if (hasQuestions) { const edit = new URLSearchParams(params); edit.delete('play'); parts.push('<a href="'+url+'?'+escapeText(edit.toString())+'">'+tr('Modifier les choix','Change choices')+'</a>'); }
  const setup = [...rules.setup];
  let turns = [...rules.turn];
  if (selected.length) {
    const covered = new Set();
    for (const f of factions) {
      const source = f.expansion ? game.expansions.find(e=>e.id===f.expansion) : game;
      covered.add((source[code]||source.fr).turn[f.turn]);
    }
    turns = turns.filter(text=>!covered.has(text));
    for (const f of selected) {
      const [name, placement, turn] = f[code]||f.fr;
      const source = f.expansion ? game.expansions.find(e=>e.id===f.expansion) : game;
      if (!table.setupCards || !ownedHere.has(table.setupCards)) setup.push(name+' · '+placement);
      turns.push(turn ? name+' · '+turn : (source[code]||source.fr).turn[f.turn]);
    }
  }
  const activeCards = cards.filter((_,i)=>params.getAll('card').includes(String(i)));
  if (activeCards.length) {
    const step = setup.indexOf(game[code].setup[table.specialCards.step]);
    if (step !== -1) setup[step] = table.specialCards[code][1];
  }
  parts.push(section(labelsHere[1],list(setup)));
  if (activeCards.length) parts.push(section(tr('Règles spéciales en jeu','Special rules in play'),activeCards.map(([name,...text])=>'<h3>'+escapeText(name)+'</h3>'+text.map(s=>'<p>'+escapeText(s)+'</p>').join('')).join('')));
  parts.push(section(labelsHere[3],'<p>'+escapeText(rules.flow)+'</p>'+list(turns)),section(labelsHere[4],'<p>'+escapeText(rules.end)+'</p>'));
  shell(parts.join(''));
}
