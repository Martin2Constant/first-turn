# Premier Tour

Premier Tour helps people play their first game with the box open on the table. Each guide covers the objective, setup, turn order and scoring. Illustrated examples explain common moves, and players can select the expansions they own to see the rules that apply.

## Add or edit a guide

1. In the game library, choose **Create a guide** to add a game or **Edit a guide** to update one. From an open guide, choose **Edit this guide** at the bottom of the page.
2. Identify the edition you used. Enter the publisher, a link to its official rules, the supported player counts, the average playing time and the complexity. Write the guide in French. If you include an English translation, translate the FAQ, captions and expansion rules too.
3. Explain each decision when a new player first needs to make it. For instance, “The green 9 beats the yellow 13 because green was led” helps someone resolve their first trick. A rare interaction between three cards belongs in the FAQ.
4. Choose **Submit my guide** to send it for review, or **Download my guide** to keep a copy or submit it yourself on GitHub.

The editor creates the filename from the game name. You can choose an illustration from the library and select the step where it should appear. When the contribution service is available, you can submit a guide for review without a GitHub account.

## Contribute through GitHub

Each game has one JSON file in `games/`. To add a game, copy an existing guide to a new file such as `my-game.json`. Remove the `featured` field from the copy if it is present. To correct an existing game, edit its file and keep the filename so existing links keep working.

Make your changes on a new branch and open a pull request against `main`. Include the game name, edition and a short description of what you changed.

| Field | What to enter |
| --- | --- |
| `players` | Supported player counts. For example, `[2, 4]` means two or four players. The integer `3` means three or more. |
| `minutes`, `complexity` | Average playing time in minutes and rules complexity from 1 (easy) to 3 (advanced). |
| `publisher`, `source` | Publisher name and HTTPS link to the official rules. |
| `fr`, `en` | Game name, genre, short description and rules. Use one entry per step in `setup` and `turn`. Each `faq` entry contains a question and its answer. English is optional. |
| `fr.specialRules`, `en.specialRules` | Optional rules with their conditions of use. Each entry contains a heading followed by one or more paragraphs. See Spicy for an example. |
| `illustrations` | For each image, supply its filename, a caption in each available language and its position. For example, `turn.0` places an illustration after the first step of a turn. |
| `expansions` | For each expansion, supply its ID, rules source and the instructions to add or replace when a player selects it. |
| `table` | Optional setup questions for **My game**. Every guide gets a play aid. Add `changes` for instructions that depend on player count. Each entry specifies `players`, the step in `at` (for example `setup.0`), and the replacement in each guide language. See Rebel Princess for deals, Feed the Kraken for journey choices and Root for factions unlocked by expansions. |

Include new images in `www/art/` in the same pull request. Use your own artwork or an image licensed for redistribution and include any required attribution. The [Skull King guide](games/skull-king.json) shows how to illustrate tricks. The [Faraway guide](games/faraway.json) shows how to add expansion rules.

For a turn step that only applies at certain player counts, use `table.turnPlayers` as in Jungle Speed. Root lists each faction’s standard setup position in `order`. Its bilingual `steps` can depend on setup method, player count or the presence of another faction. Advanced setup follows the order in which players pick their factions.

For a scenario or mission, add an entry to `table.choice.options` with a stable ID, a label in each language and the setup, turn or victory instructions it changes. Sky Team shows how to offer a choice at a fixed player count. Bomb Busters shows how to change a mission’s deal by player count. Set an option’s `players` or `expansion` to limit when it appears.

For an official printable pack, add the publisher’s French and English PDF links under its expansion ID in `table.choice.downloads`. Set each mission’s `page` to the page containing its sheet. Players can open the PDF from the guide before enabling the pack, or jump to the relevant page from their selected mission.

## Check your contribution

Run these commands from the repository root with Node.js 22 or later.

```sh
npm test
npm run web
```

Open `dist/first-turn.html`, find the game and check the guide in each available language. If you edited an expansion, check the guide with the expansion both selected and cleared. The catalog checks also run on pull requests.
