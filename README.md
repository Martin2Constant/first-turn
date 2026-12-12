# Premier Tour

Premier Tour helps people play their first game with the box open on the table. Each guide covers the objective, setup, turn order and scoring. Illustrated examples explain common moves, and players can select the expansions they own to see the rules that apply.

## Ajouter ou corriger un jeu

Consultez les [points de règles et livrets vérifiés par jeu](REGLES.md) pour identifier l’édition avant de proposer une correction.

1. Dans la ludothèque, choisissez **Créer une fiche** ou **Modifier une fiche**. Sur une fiche ouverte, **Modifier cette fiche** se trouve sous le titre. Si plusieurs éditions existent, vérifiez d’abord la boîte et le livret utilisés. Les boutons FR et EN changent uniquement la langue de lecture.
2. Rédigez en français. Saisissez les effectifs possibles séparés par des virgules (`2, 4` exclut 3), ou un minimum suivi de `+`. Écrivez une étape par ligne et au moins une question avec sa réponse. Pour une traduction, vérifiez aussi les légendes, les cartes spéciales et les extensions.
3. Le formulaire modifie la fiche de base, y compris les textes communs à plusieurs éditions. Pour une règle propre à une autre boîte, une mission ou un changement d’ordre des étapes, modifiez le [fichier JSON du jeu](games/) sur GitHub. Les renvois utilisent la position des étapes.
4. **Télécharger ma fiche** garde une copie du JSON sur votre appareil. Faites-le avant de fermer l’onglet. **Proposer ma fiche** prépare l’envoi. Cliquez ensuite sur **Confirmer sur martinconstant.com** pour demander la relecture. Avec une image personnelle, joignez le JSON et l’image dans la même demande sur GitHub.

## Add or edit a guide

1. In the game library, choose **Create a guide** or **Edit a guide**. From an open guide, choose **Edit this guide** below the title. The editor changes the base guide. Other editions inherit shared rules. Use GitHub for edition overrides, missions and changes to numbered steps.
2. Identify the edition you used. Enter the publisher, a link to its official rules, the supported player counts, the average playing time and the complexity. Write the guide in French. If you include an English translation, translate the FAQ, captions and expansion rules too.
3. Explain each decision when a new player first needs to make it. For instance, “The green 9 beats the yellow 13 because green was led” helps someone resolve their first trick. A rare interaction between three cards belongs in the FAQ.
4. **Submit my guide** prepares a draft. Follow **Confirm on martinconstant.com** to request review. **Download my guide** saves a JSON copy. Download before closing the tab or when the service is unavailable. Submit custom images and JSON together through GitHub.

The editor creates the filename from the game name. You can choose an illustration from the library and select the step where it should appear. When the contribution service is available, you can submit a guide for review without a GitHub account.

## Contribute through GitHub

Each game has one JSON file in `games/`. Use the editor export or start with the minimal example below. Replace the example values and URL. Filenames use lowercase ASCII letters or digits separated by single hyphens, such as `my-game.json`. Keep an existing filename and all published option and expansion IDs stable. When copying a guide, remove `featured`, unrelated artwork, editions, expansions and table rules.

```json
{
  "players": [2, 3, 4],
  "minutes": 15,
  "complexity": 1,
  "publisher": "Éditeur",
  "source": "https://example.org/regles.pdf",
  "fr": {
    "name": "La course",
    "type": "Parcours",
    "pitch": "Qui atteindra la case 20 ?",
    "goal": "Atteignez la case 20 en premier.",
    "setup": ["Placez un pion par personne au départ.", "Préparez un dé à six faces."],
    "flow": "Tirez au sort la première personne puis jouez dans le sens horaire.",
    "turn": ["Lancez le dé.", "Avancez votre pion du nombre obtenu."],
    "end": "La première personne qui atteint ou dépasse la case 20 gagne.",
    "faq": [["Faut-il tomber exactement sur 20 ?", "Non, dépasser suffit."]]
  }
}
```

Make your changes on a new branch and open a pull request against `main`. Include the game name, edition and a short description of what you changed.

| Field | What to enter |
| --- | --- |
| `players` | Supported player counts. For example, `[2, 4]` means two or four players. The integer `3` means three or more. |
| `minutes`, `complexity` | Average playing time in minutes and rules complexity from 1 (easy) to 3 (advanced). |
| `publisher`, `source` | Publisher name and HTTPS link to the official rules. |
| `edition`, `editions` | Box label and optional alternative editions. See below. |
| `fr`, `en` | Game name, genre, short description and rules. Use one entry per step in `setup` and `turn`. Each `faq` entry contains a question and its answer. English is optional. |
| `fr.specialRules`, `en.specialRules` | Optional rules with their conditions of use. Each entry contains a heading followed by one or more paragraphs. See Spicy for an example. |
| `illustrations` | For each image, supply its filename, a caption in each available language and its position. For example, `turn.0` places an illustration after the first step of a turn. |
| `expansions` | For each expansion, supply its ID, rules source and the instructions to add or replace when a player selects it. |
| `table` | Optional setup questions for **My game**. Every guide gets a play aid. Add `changes` for instructions that depend on player count. Each entry specifies `players`, the step in `at` (for example `setup.0`), and the replacement in each guide language. See Rebel Princess for deals, Feed the Kraken for journey choices and Root for factions unlocked by expansions. |

Include new images in `www/art/` in the same pull request. Use lowercase letters, digits and hyphens followed by `.png`, `.jpg`, `.webp` or `.svg`. Use your own artwork or an image licensed for redistribution and include any required attribution. An illustration targets `goal`, `setup` (after the whole section), `flow`, `turn.0` or another numbered turn step, or `end`. See [Skull King](games/skull-king.json) and [Faraway](games/faraway.json).

### Editions and numbered rules

See the [rulebook index](REGLES.md) for sources and differences between boxes. The library remembers the last box selected for each game on this device. Search also matches edition labels.

Use edition tabs when French or English boxes have different rules. Use `table.choice` for a mode within a box and `expansions` for add-ons. Check the publisher’s booklet, setup, scoring and tie-breaks. Include a visible box identifier such as the card range. Keep the base edition at the top level and add an `edition` label. Each entry in `editions` needs its own stable `id`, `edition`, `publisher` and HTTPS `source`. See [Rebel Princess](games/rebel-princess.json) and [Dixit](games/dixit.json).

An alternative inherits missing fields. Within `fr` and `en`, override only the sections that change. A supplied array or `table` replaces the entire base value. Use `expansions: []` and `table: {}` to clear incompatible configuration in the alternative. A link ending in `#rebel-princess?edition=deluxe` opens the Deluxe rules in the reader’s chosen language.

Indices start at zero. After inserting, removing or reordering steps, check both languages, illustrations, `replace`, `table.changes`, `choice.options[].changes`, `turnPlayers`, `specialCards.step` and faction indices. Check inherited editions too. An index can remain valid while pointing at the wrong text. Root also uses [custom setup logic](www/root-setup.js) and the detailed faction view in [table.js](www/table.js).

For a turn step that only applies at certain player counts, use `table.turnPlayers` as in Jungle Speed. Root lists each faction’s standard setup position in `order`. Its bilingual `steps` can depend on setup method, player count or the presence of another faction. Advanced setup follows the order in which players pick their factions.

For a scenario or mission, add an entry to `table.choice.options` with a stable ID, a label in each language and the setup, turn or victory instructions it changes. Sky Team shows how to offer a choice at a fixed player count. Bomb Busters shows how to change a mission’s deal by player count. Set an option’s `players` or `expansion` to limit when it appears.

For an official printable pack, add the publisher’s French and English PDF links under its expansion ID in `table.choice.downloads`. Set each mission’s `page` to the page containing its sheet. Players can open the PDF from the guide before enabling the pack, or jump to the relevant page from their selected mission.

## Check your contribution

Run these commands from the repository root with Node.js 22 or later.

```sh
npm test
npm run web
```

Open `dist/first-turn.html`. Check the guide and **My game** in each available language. Try each edition, minimum and maximum player counts, and every changed mode. Select and clear changed expansions. Compare the actual setup, example, end condition and tie-break to the booklet. Reload a configured game aid and switch language.

To run the browser tests locally with Google Chrome installed, use `npm ci` then `npm run test:browser`. CI installs Chromium and runs both suites on pull requests. Browser tests simulate the submission service and mobile updates.
