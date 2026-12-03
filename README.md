# Premier Tour

Premier Tour aide à lancer une première partie de jeu de société. Chaque fiche explique le but du jeu, la mise en place, le déroulé d’un tour et le décompte. Les exemples illustrés montrent les gestes à la table. Les joueurs peuvent consulter la FAQ et cocher leurs extensions pour adapter les règles.

## Ajouter ou modifier une fiche

1. Dans la ludothèque, choisissez **Créer une fiche** pour ajouter un jeu ou **Modifier une fiche** pour partir de la version existante. Vous pouvez aussi choisir **Modifier cette fiche** en bas de la règle que vous lisez.
2. Indiquez l’édition utilisée, l’éditeur, le lien vers sa règle officielle, les effectifs, la durée moyenne et la complexité. Rédigez la fiche en français. Si vous ajoutez l’anglais, traduisez aussi les questions, les légendes et les règles des extensions concernées.
3. Décrivez une première partie dans l’ordre où les joueurs en auront besoin. Un exemple comme « le 9 vert gagne contre le 13 jaune car la couleur demandée est le vert » aide à résoudre un premier pli. Une interaction rare entre trois cartes a plutôt sa place dans la FAQ.
4. Choisissez **Proposer ma fiche** pour l’envoyer à la relecture. Vous pouvez aussi choisir **Télécharger ma fiche** pour en garder une copie ou la proposer vous-même sur GitHub.

Le nom du fichier est créé automatiquement à partir du nom du jeu. Le formulaire propose les images de la ludothèque et permet de choisir à quelle étape les montrer. Lorsque le service de contribution est disponible, vous pouvez confirmer votre proposition sans compte GitHub.

## Contribuer directement dans le dépôt

Chaque jeu possède un fichier dans `games/`. Pour en ajouter un, vous pouvez copier une fiche existante sous un nom stable comme `mon-jeu.json`. Retirez le champ `featured` de la copie s’il est présent. Pour une correction, modifiez directement le fichier du jeu.

Sur une nouvelle branche, ajoutez ou remplacez le fichier puis ouvrez une pull request vers `main`. Indiquez le jeu, l’édition et ce qui change.

| Champ | Contenu |
| --- | --- |
| `players` | Effectifs acceptés. Par exemple, `[2, 4]` accepte deux ou quatre joueurs. L’entier `3` signifie trois joueurs ou plus. |
| `minutes`, `complexity` | Durée moyenne en minutes et complexité de 1 (facile) à 3 (avancée). |
| `publisher`, `source` | Nom de l’éditeur et adresse HTTPS de la règle officielle. |
| `fr`, `en` | Nom, type, présentation courte et règles. `setup` et `turn` contiennent une étape par entrée. `faq` contient des paires question-réponse. L’anglais est facultatif. |
| `illustrations` | Pour chaque image, indiquez le fichier, la légende dans chaque langue disponible et l’emplacement. Par exemple, `turn.0` place le schéma à la première étape d’un tour. |
| `expansions` | Pour chaque extension, indiquez son identifiant, sa source et les ajouts ou remplacements de règles qui s’appliquent lorsqu’elle est cochée. |

Pour une nouvelle illustration, ajoutez le fichier dans `www/art/` dans la même pull request. Utilisez un dessin original ou une image dont la licence autorise la redistribution, et joignez l’attribution requise. Vous pouvez prendre exemple sur les plis illustrés de [Skull King](games/skull-king.json) ou sur les extensions de [Faraway](games/faraway.json).

## Vérifier sa contribution

Avec Node.js 22 ou ultérieur, lancez ces commandes depuis la racine du dépôt.

```sh
npm test
npm run web
```

Ouvrez ensuite `dist/premier-tour.html`, recherchez le jeu et vérifiez la fiche dans ses langues disponibles. Si vous avez modifié une extension, essayez sa case dans les deux états. Les vérifications automatiques s’exécutent aussi sur la pull request.
