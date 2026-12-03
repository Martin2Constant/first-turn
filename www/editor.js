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
    const meta = section(form, t('Identité du jeu', 'Game details'), true);
    const slug = field(meta, t('Nom du fichier (ex. faraway)', 'File name (e.g. faraway)'), saved.slug ?? id);
    slug.readOnly = editing;
    const publisher = field(meta, t('Éditeur', 'Publisher'), game.publisher);
    const source = field(meta, t('Lien HTTPS vers la règle officielle', 'HTTPS link to official rules'), game.source);
    const players = field(meta, t('Joueurs (ex. 2, 3, 4 ou 3+)', 'Players (e.g. 2, 3, 4 or 3+)'),
      Array.isArray(game.players) ? game.players.join(', ') : game.players ? game.players + '+' : '');
    const minutes = field(meta, t('Durée moyenne (minutes)', 'Average play time (minutes)'), game.minutes);
    minutes.type = 'number'; minutes.min = '1';
    const complexity = el(el(meta, 'label', t('Complexité', 'Complexity')), 'select');
    labels().levels.slice(1).forEach((name, index) => complexity.add(new Option(name, index + 1)));
    complexity.value = game.complexity || 1;
    const iconFile = field(meta, t('Icône dans www/art/ (facultative)', 'Icon in www/art/ (optional)'), game.icon);
    const pairs = (parent, title, values, topic) => repeated(parent, title, values || [], (row, entry = []) => {
      const first = field(row, topic ? t('Titre', 'Title') : 'Question', entry[0]);
      const rest = field(row, topic ? t('Un paragraphe par ligne', 'One paragraph per line') : t('Réponse', 'Answer'), entry.slice(1).join('\n'), true);
      return () => [first.value.trim(), ...(topic ? lines(rest.value) : [rest.value.trim()])];
    });
    const optionalEnglish = el(form, 'label');
    const english = el(optionalEnglish, 'input'); english.type = 'checkbox'; english.checked = Boolean(game.en);
    optionalEnglish.append(t(' Inclure la traduction anglaise', ' Include English translation'));
    function languageFields(code) {
      const data = game[code] || {};
      const part = section(form, code === 'fr' ? 'Français' : 'English', code === 'fr');
      const inputs = {};
      for (const [k,caption,multi] of [
        ['name',t('Nom du jeu','Game name')], ['type',t('Type de jeu','Genre')], ['pitch',t('Présentation courte','Short description')],
        ['goal',labels().sections[0],true], ['setup',labels().sections[1]+t(' (une étape par ligne)',' (one step per line)'),true],
        ['flow',labels().sections[2],true], ['turn',labels().sections[3]+t(' (une étape par ligne)',' (one step per line)'),true], ['end',labels().sections[4],true]
      ]) inputs[k] = field(part, caption, Array.isArray(data[k]) ? data[k].join('\n') : data[k], multi);
      const faq = pairs(part, 'FAQ', data.faq ?? [['','']], false);
      const reference = pairs(part, t('Règles détaillées','Rules in detail'),data.reference,true);
      return {part, read() {
        const result = {...data, faq:faq()};
        for (const [k,input] of Object.entries(inputs)) result[k] = ['turn','setup'].includes(k) ? lines(input.value) : input.value.trim();
        const topics = reference();
        if (topics.length) result.reference = topics; else delete result.reference;
        return result;
      }};
    }
    const french = languageFields('fr'), translation = languageFields('en');
    translation.part.hidden = !english.checked;
    english.onchange = () => { translation.part.hidden = !english.checked; if (english.checked) translation.part.open = true; };
    const details = section(form, t('Illustrations et extensions', 'Illustrations and expansions'));
    const figures = repeated(details, t('Illustrations','Illustrations'),game.illustrations || [], (row, i = {}) => {
      const file = field(row,t('Fichier dans www/art/','File in www/art/'),i.file);
      const at = field(row,t('Emplacement (goal, setup, flow, turn.0, end)','Position (goal, setup, flow, turn.0, end)'),i.at || 'goal');
      const fr = field(row,'Légende FR',i.fr,true), en = field(row,'Caption EN',i.en,true);
      return () => ({at:at.value.trim(),file:file.value.trim(),fr:fr.value.trim(),...(en.value.trim()?{en:en.value.trim()}:{})});
    });
    const exts = repeated(details,'Extensions',game.expansions || [],(row, e = {}) => {
      const key = field(row,t('Identifiant','Identifier'),e.id);
      const url = field(row,t('Règle officielle (HTTPS)','Official rules (HTTPS)'),e.source);
      const extra = field(row,t('Effectifs supplémentaires (ex. 7, 8)','Extra player counts (e.g. 7, 8)'),e.extraPlayers?.join(', '));
      function changes(code) {
        const patch = e[code] || {}, box = section(row,code === 'fr'?'Français':'English',code === 'fr');
        const name = field(box,t('Nom','Name'),patch.name);
        const setup = field(box,t('Mise en place supplémentaire, une étape par ligne','Extra setup, one step per line'),patch.setup?.join('\n'),true);
        const turn = field(box,t('Étapes supplémentaires du tour, une par ligne','Extra turn steps, one per line'),patch.turn?.join('\n'),true);
        const scoring = field(box,t('Décompte supplémentaire','Extra scoring'),patch.scoring,true);
        const faq = pairs(box,'FAQ',patch.faq,false), reference = pairs(box,t('Règles détaillées','Rules in detail'),patch.reference,true);
        const replacements = repeated(box,t('Règles remplacées','Replaced rules'),Object.entries(patch.replace || {}),(group,pair=[])=>{
          const target=field(group,t('Rubrique (goal, flow, end, setup.0, turn.0…)','Section (goal, flow, end, setup.0, turn.0…)'),pair[0]);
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
      const fr=changes('fr'),en=changes('en');
      return () => ({id:key.value.trim(),source:url.value.trim(),...(extra.value.trim()?{extraPlayers:extra.value.split(',').map(Number)}:{}),fr:fr(),...(english.checked?{en:en()}:{})});
    });
    function read() {
      const result = {...game, publisher:publisher.value.trim(),source:source.value.trim(),complexity:Number(complexity.value),minutes:Number(minutes.value),
        players:/^\d+\+$/.test(players.value.trim()) ? Number(players.value.trim().slice(0,-1)) : players.value.split(',').map(Number),fr:french.read()};
      delete result.id;
      if(english.checked) result.en=translation.read(); else delete result.en;
      if(iconFile.value.trim()) result.icon=iconFile.value.trim(); else delete result.icon;
      for(const [key,items] of [['illustrations',figures()],['expansions',exts()]]) {
        if(items.length || Array.isArray(game[key])) result[key]=items; else delete result[key];
      }
      return result;
    }
    function remember() { drafts.set(key,{slug:slug.value,game:read(),baseline}); }
    form.addEventListener('input',remember);
    form.addEventListener('change',remember);
    const output = el(form,'div');
    output.className = 'editor-submit';
    const submit = el(output,'button',t('Télécharger la fiche JSON','Download guide JSON')); submit.type='submit';
    const status = el(output,'p'); status.setAttribute('role','status');
    el(output,'p',t('Proposez la fiche sans compte puis confirmez sur martinconstant.com. Pour joindre de nouvelles images, téléchargez le JSON et ajoutez-les dans www/art/ sur la même branche GitHub.','Submit without an account, then confirm on martinconstant.com. To include new artwork, download the JSON and add the images under www/art/ on the same GitHub branch.'));
    const repoLink=el(output,'a',t('Ouvrir le dossier sur GitHub','Open the folder on GitHub')); repoLink.href=repo+'/tree/main/games'; repoLink.target='_blank'; repoLink.rel='noopener noreferrer';
    function validated() {
        const filename=slug.value.trim();
        if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(filename)) throw Error(t('Nom de fichier : utilisez des lettres minuscules, des chiffres et des tirets.','Use lowercase letters, digits and hyphens for the file name.'));
        if(!editing && games.some(g=>g.id===filename)) throw Error(t('Ce jeu existe déjà. Utilisez « Modifier une fiche ».','This game exists. Use Edit a guide.'));
        const data=read();
        validateGameData(data);
        return {filename,data};
    }
    const confirm = el(output,'a',t('Confirmer sur martinconstant.com','Confirm on martinconstant.com'));
    confirm.hidden=true; confirm.target='_blank'; confirm.rel='noopener noreferrer';
    const send = button(output,t('Proposer sans compte GitHub','Submit without a GitHub account'),async () => {
      send.disabled=true; confirm.hidden=true;
      try {
        const {filename,data}=validated();
        const bundled = new Set(games.flatMap(validateGameData));
        const missing=validateGameData(data).find(name=>!bundled.has(name) && !Object.hasOwn(globalThis.premierTourArtwork || {},name));
        if(missing) throw Error(t('Ajoutez cette nouvelle image dans une PR GitHub avec le JSON : ','Add this new image in a GitHub PR with the JSON: ')+missing);
        const {id:oldId,...base}=baseline;
        const response=await fetch(propose,{method:'POST',credentials:'omit',body:new URLSearchParams({
          action:'prepare',slug:filename,game:JSON.stringify(data),base:editing?JSON.stringify(base):''
        })});
        if (!response.ok) throw Error(response.status===429?t('Limite de propositions atteinte. Réessayez plus tard.','Submission limit reached. Try later.'):t('Service indisponible. Vous pouvez télécharger le JSON.','Service unavailable. You can download the JSON.'));
        const {draft}=await response.json();
        if (!/^[a-f0-9]{48}$/.test(draft)) throw Error('Réponse invalide');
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
        status.textContent=t('Fichier prêt : ','File ready: ')+filename+'.json';
      } catch(error) { status.textContent=t('À corriger : ','Please check: ')+error.message; }
    };
  };
})();
