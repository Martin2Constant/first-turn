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
  const excluded = Object.entries(game.table?.turnPlayers || {})
    .filter(([,counts])=>!counts.includes(count)).map(([index])=>Number(index));
  return selectedRules({...game,[code]:base,expansions}, code, owned, excluded);
}

function renderTable(game, params) {
  const editionId = game.editionId;
  const tr = (fr,en) => lang === 'fr' ? fr : en;
  const code = contentLang(game), ownedHere = owned.get(game.id);
  const table = game.table || {};
  const counts = playersWithExpansions(game, ownedHere);
  const factions = (table.factions || []).filter(f => !f.expansion || ownedHere.has(f.expansion));
  const askCount = Boolean(factions.length || table.changes?.some(row => !row.expansion || ownedHere.has(row.expansion)) ||
    ((table.choice || table.turnPlayers) && !(Array.isArray(counts) && counts.length===1)));
  const cards = table.specialCards ? copy(game).specialRules.slice(1) : [];
  const choice = table.choice;
  const fixedCount = !askCount && Array.isArray(counts) && counts.length===1 ? counts[0] : 0;
  const count = fixedCount || Number(params.get('players'));
  const options = (choice?.options || []).filter(item=>!item.expansion || ownedHere.has(item.expansion));
  const available = (item,n) => !item.players || item.players.includes(n);
  const needsChoice = n => choice?.players.includes(n) && options.some(item=>available(item,n));
  const askChoice = needsChoice(count);
  const hasQuestions = askCount || cards.length > 0 || Boolean(askChoice);
  const option = askChoice ? options.find(item=>item.id===params.get('option') && available(item,count)) : null;
  const chosen = new Set(params.getAll('faction'));
  const canDraft = Boolean(table.setupCardPacks?.some(id=>ownedHere.has(id)) && count>1);
  const draft = canDraft && params.get('method')==='draft';
  const detailed = game.id==='root' && factions.length>0 && factions.every(f=>f.steps?.length);
  let selected = factions.filter(f => chosen.has(f.id));
  if (detailed) selected.sort((a,b)=>a.order-b.order);
  if (draft) selected = [...chosen].map(id=>factions.find(f=>f.id===id)).filter(Boolean);
  const validCount = !askCount || (Array.isArray(counts) ? counts.includes(count) : Number.isSafeInteger(count) && count >= counts);
  const badPair = selected.some(f => f.excludes?.some(id => chosen.has(id)) || (f.requires && !chosen.has(f.requires)) || (draft && count===2 && !f.militant));
  const ready = validCount && (!askChoice || option) && (!factions.length || (selected.length === count && !badPair));
  const playing = !hasQuestions || (params.get('play') === '1' && ready);
  const url = '#/table/'+game.id;
  const mode = tr('Ma partie','My game');
  document.title = mode+' · '+copy(game).name;
  const back = '<a class="back" href="#'+game.id+(editionId?'?edition='+editionId:'')+'">'+icon('back')+tr('Fiche du jeu','Game guide')+'</a>';
  const shell = body => { app.innerHTML = '<div class="table-view">'+back+'<div class="genre">'+mode+'</div><h1 tabindex="-1">'+title(game)+'</h1>'+editionTabs(game,true)+body+'</div>'; };
  const check = (key,id,label,checked) => '<label><input type="checkbox" name="'+key+'" value="'+escapeText(id)+'" '+(checked?'checked':'')+'>'+escapeText(label)+'</label>';
  if (!playing) {
    const countLabel = tr('Combien de joueurs ?','How many players?');
    const countField = Array.isArray(counts)
      ? '<select required id="table-count" name="players"><option value="">'+tr('Choisir','Choose')+'</option>'+counts.map(n=>'<option '+(n===count?'selected':'')+'>'+n+'</option>').join('')+'</select>'
      : '<input required id="table-count" name="players" type="number" min="'+counts+'" value="'+(validCount?count:'')+'">';
    shell('<form class="table-form">'+(askCount?'<div><label for="table-count">'+countLabel+'</label>'+countField+'</div>':'')+
      (choice?'<div id="table-choice"><label for="table-option">'+escapeText(choice[code]||choice.fr)+'</label><select id="table-option" name="option"><option value="">'+tr('Choisir','Choose')+'</option>'+options.map(item=>'<option value="'+escapeText(item.id)+'" '+(option===item?'selected':'')+'>'+escapeText(item[code]||item.fr)+'</option>').join('')+'</select></div>':'')+
      (table.setupCardPacks?.some(id=>ownedHere.has(id))?'<label id="method-label">'+tr('Comment installez-vous les factions ?','How are you setting up factions?')+'<select name="method"><option value="standard">'+tr('Ordre des lettres des plateaux','Board letter order')+'</option><option value="draft" '+(draft?'selected':'')+'>'+tr('Cartes Installation','Advanced setup cards')+'</option></select></label>':'')+
      (factions.length?'<fieldset id="table-factions"><legend>'+tr('Quelles factions jouez-vous ? Une par joueur.','Which factions are you playing? Choose one per player.')+'</legend>'+factions.map(f=>check('faction',f.id,(f[code]||f.fr)[0],chosen.has(f.id))).join('')+'</fieldset>':'')+
      (cards.length?'<fieldset><legend>'+escapeText(table.specialCards[code][0])+'</legend><p>'+tr('Pour une partie classique, laissez toutes les cases vides.','For a standard game, leave all boxes empty.')+'</p>'+cards.map(([name],i)=>check('card',String(i),name,params.getAll('card').includes(String(i)))).join('')+'</fieldset>':'')+
      '<p role="alert"></p><button class="cta" type="submit">'+tr('Afficher l’aide de partie','Show game aid')+'</button></form>');
    const form = app.querySelector('form');
    if (editionId) form.insertAdjacentHTML('afterbegin','<input type="hidden" name="edition" value="'+editionId+'">');
    if (form.elements.method) {
      const box = form.querySelector('#table-factions');
      const updateSeats = () => {
        const n = Number(form.elements.players.value);
        const ids = [...new FormData(form).getAll('faction')];
        form.elements.method.disabled = n<2;
        form.querySelector('#method-label').hidden = n<2;
        let html;
        if (n>=2 && form.elements.method.value==='draft') {
          const options = factions.filter(f=>n!==2 || f.militant);
          html = '<legend>'+tr('Factions dans l’ordre du choix','Factions in draft order')+'</legend><p>'+tr('Commencez par la dernière personne dans l’ordre du tour et remontez jusqu’à la première.','Start with the last player in turn order and work back to the first.')+'</p>';
          for (let i=0;i<n;i++) html += '<label>'+tr('Choix ','Pick ')+(i+1)+'<select required name="faction"><option value="">'+tr('Choisir','Choose')+'</option>'+options.map(f=>'<option value="'+escapeText(f.id)+'" '+(ids[i]===f.id?'selected':'')+'>'+escapeText(f[code][0])+'</option>').join('')+'</select></label>';
        } else html = '<legend>'+tr('Quelles factions jouez-vous ? Une par joueur.','Which factions are you playing? Choose one per player.')+'</legend>'+factions.map(f=>check('faction',f.id,f[code][0],ids.includes(f.id))).join('');
        box.innerHTML=html;
      };
      updateSeats();
      if (draft) [...box.querySelectorAll('select')].forEach((input,i)=>{input.value=selected[i]?.id||'';});
      form.elements.players.addEventListener('change',updateSeats);
      form.elements.method.addEventListener('change',updateSeats);
    }
    if (choice) {
      const caption = document.createElement('small');
      caption.setAttribute('aria-hidden','true');
      form.querySelector('#table-choice').append(caption);
      const describe = () => {
        const field = form.elements.option;
        const text = field.selectedOptions[0]?.text || '';
        caption.textContent = field.value && text.length > 30 ? text : '';
      };
      form.elements.option.addEventListener('change',describe);
      const update = () => {
        const seats = fixedCount || Number(form.elements.players?.value);
        const show = needsChoice(seats);
        for (const [i,item] of options.entries()) {
          const entry = form.elements.option.options[i+1];
          entry.hidden = entry.disabled = !available(item,seats);
          if (entry.disabled && entry.selected) form.elements.option.value = '';
        }
        form.querySelector('#table-choice').hidden = !show;
        form.elements.option.disabled = !show;
        form.elements.option.required = show;
        describe();
      };
      form.elements.players?.addEventListener('change',update);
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
      if (factions.length && new Set(ids).size !== Number(answers.get('players'))) message = tr('Sélectionnez une faction par joueur.','Select one faction per player.');
      else if (factions.some(f=>ids.includes(f.id) && (f.excludes?.some(id=>ids.includes(id)) || (f.requires && !ids.includes(f.requires))))) message = tr('Les Brigands et les Vagabonds s’excluent. Le second Vagabond nécessite le premier.','Knaves cannot play with Vagabonds. The second Vagabond needs the first.');
      if (message) { form.querySelector('[role=alert]').textContent=message; return; }
      answers.set('play','1');
      location.hash = url+'?'+answers;
    };
    return;
  }
  const rules = tableRules(game,code,ownedHere,count,option);
  const list = rows => '<ol>'+rows.map(s=>'<li>'+ruleStep(s)+'</li>').join('')+'</ol>';
  const section = (heading,html) => '<section><h2>'+escapeText(heading)+'</h2>'+html+'</section>';
  const labelsHere = labels().sections;
  const parts = [];
  const extras = (game.expansions||[]).filter(e=>ownedHere.has(e.id)).map(e=>(e[code]||e.fr).name);
  const settings = [askCount?count+' '+(count===1?labels().player:labels().players):'',option?.[code]||option?.fr, ...selected.map(f=>(f[code]||f.fr)[0]),...extras].filter(Boolean);
  if (settings.length) parts.push('<p>'+settings.map(escapeText).join(' · ')+'</p>');
  if (option?.page) parts.push(scenarioLink(game,game.expansions.find(e=>e.id===option.expansion),code,option.page));
  if (hasQuestions) { const edit = new URLSearchParams(params); edit.delete('play'); parts.push('<a href="'+url+'?'+escapeText(edit.toString())+'">'+tr('Modifier les choix','Change choices')+'</a>'); }
  parts.push('<details class="aid-goal"><summary>'+labelsHere[0]+'</summary><p>'+escapeText(rules.goal)+'</p></details>');
  let setup = [...rules.setup];
  let factionHelp = '';
  let factionTurns = '';
  let turns = [...rules.turn];
  if (selected.length) {
    const covered = new Set();
    for (const f of factions) {
      const source = f.expansion ? game.expansions.find(e=>e.id===f.expansion) : game;
      covered.add((source[code]||source.fr).turn[f.turn]);
    }
    turns = turns.filter(text=>!covered.has(text));
    for (const f of (draft ? [...selected].reverse() : selected)) {
      const [name, placement, turn] = f[code]||f.fr;
      const source = f.expansion ? game.expansions.find(e=>e.id===f.expansion) : game;
      if (!detailed && (!table.setupCards || !ownedHere.has(table.setupCards))) setup.push(name+' · '+placement);
      const action = turn || (source[code]||source.fr).turn[f.turn];
      if (detailed) {
        const topic = (source[code]||source.fr).reference?.[f.turnReference];
        factionTurns += '<h3>'+escapeText(name)+'</h3><p>'+escapeText(action)+'</p>';
        if (topic) factionTurns += '<details><summary>'+escapeText(topic[0])+'</summary>'+topic.slice(1).map(p=>'<p>'+escapeText(p)+'</p>').join('')+'</details>';
      }
      else turns.push(turn ? name+' · '+turn : action);
    }
    if (detailed) {
      const guide = rootSetup(game,code,ownedHere,count,selected,draft);
      setup = guide.shared;
      if (count>=3) {
        rules.end = tr('La première faction à atteindre 30 points gagne immédiatement. Dès 10 points, vous pouvez jouer une Domination de votre main pendant votre Jour et retirer votre marqueur de score. Pour gagner ainsi, contrôlez trois clairières de la couleur indiquée, ou deux coins opposés pour la carte Oiseau, au début de votre Aurore.','The first faction to reach 30 points wins immediately. At 10 or more points, you may play a dominance card from your hand during Daylight and remove your score marker. To win this way, rule three clearings of the printed suit, or two opposite corners for bird dominance, at the start of your Birdsong.');
        if (chosen.has('vagabond')) rules.end += count===3 ? tr(' À trois, le Vagabond vise les 30 points.',' With three players, the Vagabond plays to 30 points.') : tr(' Dès 10 points, le Vagabond peut utiliser une Domination pour former une coalition avec une faction éligible au score le plus bas. Il gagne alors si elle gagne.',' From 10 points, the Vagabond may use dominance to form a coalition with an eligible faction tied for the lowest score. The Vagabond then wins if that faction wins.');
      }
      factionHelp = section(tr('Installation des factions','Faction setup'),'<p>'+escapeText(guide.order)+'</p>'+guide.factions.map(({name,steps},i)=>'<h3>'+(i+1)+'. '+escapeText(name)+'</h3>'+list(steps)).join('')+'<p>'+escapeText(guide.finish)+'</p>');
    }
  }
  const activeCards = cards.filter((_,i)=>params.getAll('card').includes(String(i)));
  if (activeCards.length) {
    const step = setup.indexOf(game[code].setup[table.specialCards.step]);
    if (step !== -1) setup[step] = table.specialCards[code][1];
  }
  parts.push(section(labelsHere[1],list(setup)));
  if (factionHelp) parts.push(factionHelp);
  if (activeCards.length) parts.push(section(tr('Règles spéciales en jeu','Special rules in play'),activeCards.map(([name,...text])=>'<h3>'+escapeText(name)+'</h3>'+text.map(s=>'<p>'+escapeText(s)+'</p>').join('')).join('')));
  parts.push(section(labelsHere[3],'<p>'+escapeText(rules.flow)+'</p>'+(turns.length?list(turns):'')+factionTurns),section(labelsHere[4],'<p>'+escapeText(rules.end)+'</p>'));
  shell(parts.join(''));
}
