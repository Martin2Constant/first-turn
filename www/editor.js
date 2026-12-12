const renderEditor = (() => {
  const drafts = new Map();
  const repo = 'https://github.com/Martin2Constant/first-turn';
  const propose = 'https://martinconstant.com/jeux/proposer.php';
  function el(parent, tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }
  return function renderEditor(mode, id) {
    const t = (fr, en) => lang === 'en' ? en : fr;
    const editing = mode === 'edit';
    const heading = editing ? t('Modifier une fiche', 'Edit a guide') : t('Créer une fiche', 'Create a guide');
    document.title = heading + ' · Premier Tour';
    app.replaceChildren();
    const back = el(app, 'a', '← ' + labels().library);
    back.href = '#';
    back.className = 'back';
    el(app, 'h1', heading).tabIndex = -1;
    if (editing) {
      const label = el(app, 'label', t('Jeu à modifier', 'Game to edit'));
      label.className = 'editor-picker';
      const select = el(label, 'select');
      select.add(new Option(t('Choisir un jeu', 'Choose a game'), ''));
      for (const game of [...games].sort((a,b) => copy(a).name.localeCompare(copy(b).name, lang))) {
        select.add(new Option(copy(game).name, game.id));
      }
      select.value = id || '';
      select.onchange = () => { location.hash = '/edit' + (select.value ? '/' + select.value : ''); };
      if (!select.value) return;
    }
    const original = editing ? games.find(g => g.id === id) : {};
    const key = editing ? 'edit/' + id : 'create';
    const form = el(app, 'form');
    form.className = 'game-editor';
    const saved = drafts.get(key) || {};
    const baseline = saved.baseline || original;
    const game = saved.game || original;
    const button = (parent, text, action) => {
      const b = el(parent, 'button', text);
      b.type = 'button';
      b.onclick = action;
      return b;
    };
    const section = (parent, title, open = false) => {
      const box = el(parent, 'details');
      box.open = open;
      el(box, 'summary', title);
      return box;
    };
    const field = (parent, title, value = '', multiline = false) => {
      const label = el(parent, 'label', title);
      const input = el(label, multiline ? 'textarea' : 'input');
      input.value = value ?? '';
      if (multiline) input.rows = 3;
      return input;
    };
    const lines = value => value.split(/\r?\n/).map(v => v.trim()).filter(Boolean);
    const identifier = name => {
      const plain = normal(name).replaceAll(' ', '-').slice(0,90).replace(/-$/, '');
      if (plain || !name.trim()) return plain;
      return 'jeu-' + Array.from(name.trim(), c => c.codePointAt(0).toString(16)).join('-').slice(0,85).replace(/-$/, '');
    };
    const ruleLink = value => {
      const link = value.trim();
      if (!link || /^[a-z][a-z\d+.-]*:/i.test(link)) return link.replace(/^http:\/\//i,'https://');
      return 'https://' + link;
    };
    const imageNames = new Map();
    for (const g of games) {
      if (g.icon) imageNames.set(g.icon, copy(g).name + t(' — icône',' — icon'));
      (g.illustrations || []).forEach(item => imageNames.set(item.file,copy(g).name + ' — ' + (item[lang] || item.fr).split(/[.!?]/)[0].slice(0,85)));
    }
    function imageChoice(parent,title,current='') {
      const select = el(el(parent,'label',title),'select');
      select.add(new Option(t('Choisir une image','Choose an image'),''));
      for (const [file,name] of [...imageNames].sort((a,b)=>a[1].localeCompare(b[1],lang))) select.add(new Option(name,file));
      select.add(new Option(t('Utiliser une autre image…','Use another image…'),'*'));
      select.value = current && !imageNames.has(current) ? '*' : current;
      const custom = field(parent,t('Nom de votre image, par exemple papillon.png','Your image name, for example butterfly.png'),select.value==='*'?current:'');
      custom.parentElement.hidden = select.value !== '*';
      select.onchange = () => {custom.parentElement.hidden=select.value!=='*';};
      return () => select.value==='*'?custom.value.trim():select.value;
    }
    const repeated = (parent, title, values, build) => {
      const group = el(parent, 'fieldset');
      el(group, 'legend', title);
      const list = el(group, 'div');
      const readers = new Map();
      function add(value) {
        const row = el(list, 'div');
        row.className = 'editor-row';
        readers.set(row, build(row, value));
        button(row, t('Retirer', 'Remove'), () => { row.remove(); readers.delete(row); remember(); });
      }
      values.forEach(add);
      button(group, t('Ajouter', 'Add') + ' · ' + title, () => { add(undefined); remember(); list.lastChild.querySelector('input,textarea')?.focus(); });
      return () => [...readers.values()].map(read => read());
    };
    const meta = section(form, t('Le jeu', 'Game details'), true);
    const publisher = field(meta, t('Éditeur', 'Publisher'), game.publisher);
    const edition = field(meta, t('Édition de la boîte (facultative)', 'Box edition (optional)'), game.edition);
    if (game.editions) el(meta,'p',t('Ce formulaire modifie la fiche de base. Les autres éditions héritent des règles communes. Pour modifier leurs différences, utilisez GitHub.','This form edits the base guide. Other editions inherit shared rules. Edit their differences on GitHub.'));
    const source = field(meta, t('Lien vers la règle officielle', 'Link to the official rules'), game.source);
    const players = field(meta, t('Joueurs (ex. 2, 3, 4 ou 3+)', 'Players (e.g. 2, 3, 4 or 3+)'),
      Array.isArray(game.players) ? game.players.join(', ') : game.players ? game.players + '+' : '');
    const minutes = field(meta, t('Durée moyenne (minutes)', 'Average play time (minutes)'), game.minutes);
    minutes.type = 'number'; minutes.min = '1';
    const complexity = el(el(meta, 'label', t('Complexité', 'Complexity')), 'select');
    labels().levels.slice(1).forEach((name, index) => complexity.add(new Option(name, index + 1)));
    complexity.value = game.complexity || 1;
    const iconFile = imageChoice(meta,t('Image du jeu (facultative)','Game image (optional)'),game.icon);
    const pairs = (parent, title, values, topic) => repeated(parent, title, values || [], (row, entry = []) => {
      const first = field(row, topic ? t('Titre', 'Title') : 'Question', entry[0]);
      const rest = field(row, topic ? t('Un paragraphe par ligne', 'One paragraph per line') : t('Réponse', 'Answer'), entry.slice(1).join('\n'), true);
      return () => [first.value.trim(), ...(topic ? lines(rest.value) : [rest.value.trim()])];
    });
    const optionalEnglish = el(form, 'label');
    const english = el(optionalEnglish, 'input'); english.type = 'checkbox'; english.checked = Boolean(game.en) || (!editing && !saved.game && lang === 'en');
    optionalEnglish.append(t(' Inclure la traduction anglaise', ' Include English translation'));
    const languages = lang === 'en' ? ['en','fr'] : ['fr','en'];
    const firstLanguage = english.checked ? lang : 'fr';
    function languageFields(code) {
      const data = game[code] || {};
      const part = section(form, code === 'fr' ? 'Français' : 'English', code === firstLanguage);
      const inputs = {};
      for (const [k,caption,multi] of [
        ['name',t('Nom du jeu','Game name')], ['type',t('Type de jeu','Genre')], ['pitch',t('Présentation courte','Short description')],
        ['goal',labels().sections[0],true], ['setup',labels().sections[1]+t(' (une étape par ligne)',' (one step per line)'),true],
        ['flow',labels().sections[2],true], ['turn',labels().sections[3]+t(' (une étape par ligne)',' (one step per line)'),true], ['end',labels().sections[4],true]
      ]) inputs[k] = field(part, caption, Array.isArray(data[k]) ? data[k].join('\n') : data[k], multi);
      const faq = pairs(part, 'FAQ', data.faq ?? [['','']], false);
      const reference = pairs(part, t('Règles détaillées','Rules in detail'),data.reference,true);
      const specialRules = pairs(part, t('Règles spéciales','Special rules'),data.specialRules,true);
      return {part, inputs, read() {
        const result = {...data, faq:faq()};
        for (const [k,input] of Object.entries(inputs)) result[k] = ['turn','setup'].includes(k) ? lines(input.value) : input.value.trim();
        const topics = reference();
        if (topics.length) result.reference = topics; else delete result.reference;
        const special = specialRules();
        if (special.length) result.specialRules = special; else delete result.specialRules;
        return result;
      }};
    }
    const fields = Object.fromEntries(languages.map(code => [code,languageFields(code)]));
    const {fr:french, en:translation} = fields;
    translation.part.hidden = !english.checked;
    english.onchange = () => {
      translation.part.hidden = !english.checked;
      if (english.checked) translation.part.open = true;
      else french.part.open = true;
      form.querySelectorAll('[data-translation]').forEach(node=>{node.hidden=!english.checked;});
    };
    function placement(parent,title,current,forImage,fields) {
      const select=el(el(parent,'label',title),'select');
      function update(value) {
        select.replaceChildren();
        const sections=labels().sections;
        for(const [k,label] of [['goal',sections[0]],['flow',sections[2]],['end',sections[4]]]) select.add(new Option(label,k));
        if(forImage) select.add(new Option(sections[1],'setup'));
        for(const k of forImage?['turn']:['setup','turn']) {
          const title=k==='turn'?sections[3]:sections[1];
          lines(fields[k].value).forEach((step,i)=>select.add(new Option(title+' · '+t('étape ','step ')+(i+1)+' — '+step.slice(0,46),k+'.'+i)));
        }
        if(value && ![...select.options].some(opt=>opt.value===value)) select.add(new Option(t('Étape supprimée — choisissez à nouveau','Step removed — choose again'),value));
        select.value=value || 'goal';
      }
      update(current);
      select.onfocus=()=>update(select.value);
      return select;
    }
    const details = section(form, t('Illustrations et extensions', 'Illustrations and expansions'));
    const figures = repeated(details, t('Illustrations','Illustrations'),game.illustrations || [], (row, i = {}) => {
      const file = imageChoice(row,t('Image à montrer','Image to show'),i.file);
      const at = placement(row,t('Où montrer cette image ?','Where should this image appear?'),i.at,true,fields[firstLanguage].inputs);
      const {fr,en} = Object.fromEntries(languages.map(code => [code,field(row,code==='fr'?t('Légende FR','French caption'):t('Légende EN','English caption'),i[code],true)]));
      en.parentElement.dataset.translation=''; en.parentElement.hidden=!english.checked;
      return () => ({at:at.value,file:file(),fr:fr.value.trim(),...(en.value.trim()?{en:en.value.trim()}:{})});
    });
    const exts = repeated(details,'Extensions',game.expansions || [],(row, e = {}) => {
      const url = field(row,t('Lien vers la règle de l’extension','Link to the expansion rules'),e.source);
      const extra = field(row,t('Effectifs supplémentaires (ex. 7, 8)','Extra player counts (e.g. 7, 8)'),e.extraPlayers?.join(', '));
      function changes(code) {
        const patch = e[code] || {}, box = section(row,code === 'fr'?'Français':'English',code === firstLanguage);
        if(code==='en'){box.dataset.translation='';box.hidden=!english.checked;}
        const name = field(box,t('Nom','Name'),patch.name);
        const setup = field(box,t('Mise en place supplémentaire, une étape par ligne','Extra setup, one step per line'),patch.setup?.join('\n'),true);
        const turn = field(box,t('Étapes supplémentaires du tour, une par ligne','Extra turn steps, one per line'),patch.turn?.join('\n'),true);
        const scoring = field(box,t('Décompte supplémentaire','Extra scoring'),patch.scoring,true);
        const faq = pairs(box,'FAQ',patch.faq,false), reference = pairs(box,t('Règles détaillées','Rules in detail'),patch.reference,true);
        const replacements = repeated(box,t('Règles remplacées','Replaced rules'),Object.entries(patch.replace || {}),(group,pair=[])=>{
          const target=placement(group,t('Quelle règle change ?','Which rule changes?'),pair[0],false,code==='fr'?french.inputs:translation.inputs);
          const content=field(group,t('Nouveau texte','New text'),pair[1],true);
          return () => [target.value.trim(),content.value.trim()];
        });
        return () => {
          const result={name:name.value.trim()};
          for(const [k,v] of Object.entries({setup:lines(setup.value),turn:lines(turn.value),scoring:scoring.value.trim(),faq:faq(),reference:reference()})) if(v.length) result[k]=v;
          const pairs=replacements(); if(pairs.length) result.replace=Object.fromEntries(pairs);
          return result;
        };
      }
      const {fr,en}=Object.fromEntries(languages.map(code => [code,changes(code)]));
      return () => {
        const main = fr();
        return {id:e.id || identifier(main.name),source:ruleLink(url.value),...(extra.value.trim()?{extraPlayers:extra.value.split(',').map(Number)}:{}),fr:main,...(english.checked?{en:en()}:{})};
      };
    });
    function read() {
      const result = {...game, publisher:publisher.value.trim(),source:ruleLink(source.value),complexity:Number(complexity.value),minutes:Number(minutes.value),
        players:/^\d+\+$/.test(players.value.trim()) ? Number(players.value.trim().slice(0,-1)) : players.value.split(',').map(Number),fr:french.read()};
      delete result.id;
      if (edition.value.trim()) result.edition = edition.value.trim(); else delete result.edition;
      if(english.checked) result.en=translation.read(); else delete result.en;
      if(iconFile()) result.icon=iconFile(); else delete result.icon;
      for(const [key,items] of [['illustrations',figures()],['expansions',exts()]]) {
        if(items.length || Array.isArray(game[key])) result[key]=items; else delete result[key];
      }
      return result;
    }
    function remember() { drafts.set(key,{game:read(),baseline}); }
    form.addEventListener('input',remember);
    form.addEventListener('change',remember);
    const output = el(form,'div');
    output.className = 'editor-submit';
    const submit = el(output,'button',t('Télécharger ma fiche','Download my guide')); submit.type='submit';
    const status = el(output,'p'); status.setAttribute('role','status');
    el(output,'p',t('Proposez votre fiche pour la faire relire, ou téléchargez-en une copie.','Send your guide for review, or download a copy.'));
    const repoLink=el(output,'a',t('Contribuer sur GitHub','Contribute on GitHub')); repoLink.href=repo+'#readme'; repoLink.target='_blank'; repoLink.rel='noopener noreferrer';
    function validated() {
        const data=read();
        const filename=editing?id:identifier(data.fr.name);
        if(!editing && games.some(g=>g.id===filename)) throw Error(t('Ce jeu existe déjà. Utilisez « Modifier une fiche ».','This game exists. Use Edit a guide.'));
        if(!data.publisher) throw Error(t('Indiquez le nom de l’éditeur, souvent imprimé sur la boîte.','Enter the publisher’s name, usually printed on the box.'));
        const validLink = link => {try {const u=new URL(link);return u.protocol==='https:' && u.hostname.includes('.');} catch {return false;}};
        if(!validLink(data.source)) throw Error(t('Copiez le lien de la règle depuis le site de l’éditeur.','Copy the rules link from the publisher’s website.'));
        if(!Number.isSafeInteger(data.minutes)||data.minutes<1) throw Error(t('Indiquez la durée en minutes, par exemple 30.','Enter the play time in minutes, for example 30.'));
        if(![data.players].flat().every(n=>Number.isSafeInteger(n)&&n>0)) throw Error(t('Indiquez les nombres de joueurs possibles, par exemple 2, 3, 4.','Enter the possible player counts, for example 2, 3, 4.'));
        for(const language of languages) {
          const part=data[language]; if(!part)continue;
          const inputs=language==='fr'?french.inputs:translation.inputs;
          for(const [key,input] of Object.entries(inputs)) if(!part[key].length) {
            input.closest('details').open=true; input.focus();
            throw Error(t('Complétez ce champ','Complete this field')+' · '+input.parentElement.firstChild.textContent);
          }
          if(!part.faq.length||part.faq.some(pair=>pair.some(s=>!s))) throw Error(t('Ajoutez au moins une question et sa réponse, et complétez chaque paire.','Add at least one question and answer, and complete every pair.'));
        }
        for(const expansion of data.expansions||[]) if(!validLink(expansion.source)) throw Error(t('Ajoutez le lien vers la règle de chaque extension.','Add a rules link for each expansion.'));
        try { validateGameData(data); } catch(error) {
          if(/image|illustr|caption|step/i.test(error.message)) throw Error(t('Vérifiez chaque image, sa légende et l’étape où elle apparaît.','Check each image, its caption and the step where it appears.'));
          if(/reference/.test(error.message)) throw Error(t('Pour chaque règle détaillée, ajoutez un titre et une explication.','Give each detailed rule a title and an explanation.'));
          if(/specialRules/.test(error.message)) throw Error(t('Pour chaque règle spéciale, ajoutez un titre et une explication.','Give each special rule a title and an explanation.'));
          throw Error(t('Vérifiez que chaque extension a un nom distinct et au moins une règle complète dans les langues choisies.','Give each expansion a distinct name and at least one complete rule in each selected language.'));
        }
        return {filename,data};
    }
    const confirm = el(output,'a',t('Confirmer sur martinconstant.com','Confirm on martinconstant.com'));
    confirm.hidden=true; confirm.target='_blank'; confirm.rel='noopener noreferrer';
    const send = button(output,t('Proposer ma fiche','Submit my guide'),async () => {
      send.disabled=true; confirm.hidden=true;
      try {
        const {filename,data}=validated();
        const bundled = new Set(games.flatMap(validateGameData));
        const missing=validateGameData(data).find(name=>!bundled.has(name) && !Object.hasOwn(globalThis.premierTourArtwork || {},name));
        if(missing) throw Error(t('Pour proposer la fiche ici, choisissez une image de la ludothèque. Pour envoyer votre propre image, téléchargez la fiche et joignez les deux sur GitHub.','Choose a library image to submit here. To contribute your own image, download the guide and submit both on GitHub.'));
        const {id:oldId,...base}=baseline;
        const response=await fetch(propose,{method:'POST',credentials:'omit',body:new URLSearchParams({
          action:'prepare',slug:filename,game:JSON.stringify(data),base:editing?JSON.stringify(base):''
        })});
        if (!response.ok) throw Error(response.status===429?t('Limite de propositions atteinte. Réessayez plus tard.','Submission limit reached. Try later.'):t('L’envoi est indisponible. Vous pouvez télécharger votre fiche.','Submissions are unavailable. You can download your guide.'));
        const {draft}=await response.json();
        if (!/^[a-f0-9]{48}$/.test(draft)) throw Error(t('Réponse invalide','Invalid response'));
        confirm.href=propose+'?draft='+draft;confirm.hidden=false; confirm.focus();
        status.textContent=t('Fiche transmise. Confirmez sa proposition avec le lien ci-dessous.','Draft ready. Confirm the submission using the link below.');
      } catch(error) {status.textContent=error.message;}
      finally {send.disabled=false;}
    });
    form.addEventListener('input',()=>{confirm.hidden=true;});
    form.onsubmit = event => {
      event.preventDefault();
      try {
        const {filename,data}=validated();
        const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
        const link=el(form,'a'); link.href=url; link.download=filename+'.json'; link.click(); link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
        status.textContent=t('Votre fiche est prête à télécharger.','Your guide is ready to download.');
      } catch(error) { status.textContent=t('À corriger : ','Please check: ')+error.message; }
    };
  };
})();
