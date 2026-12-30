---
name: keepalive-ui
description: "Règles visuelles de keepAlive, à appliquer à CHAQUE travail d'interface dans site/ et brand/ : couleurs, logo aux yeux, Rubik, espacements, états, mouvement, mobile, accessibilité, sécurité de la page et vérification. Se déclenche sur : UI, design, écran, page, composant, bouton, champ, icône, logo, mobile, animation, polish, refonte, revue d'interface."
---

# keepAlive : règles d'interface

Les jetons vivent dans `site/style.css`, les fichiers de marque dans `brand/`.

**Direction : éveillé, drôle, exact.** L'audace est à un seul endroit : les deux grands yeux du bandeau. Tout le reste est calme.

## Couleur

| Jeton | Valeur | Usage |
|---|---|---|
| `--lampe` | `#FFC629` | Le bandeau, un seul par écran ; le bouton principal |
| `--nuit` | `#17305C` | Lettres, anneau de l'œil, onglet actif sur le bandeau |
| `--paupiere` | `#E29A00` | Œil fermé, rien d'autre |
| Corail | `#D9402B` | Panne, rien d'autre ; `--alerte` pour le texte |

Toujours les variables CSS. Ni dégradé, ni ombre, ni verre. Thèmes clair et sombre à vérifier.

## L'œil

- C'est la lettre « e » : un anneau, une barre, une ouverture. Le gabarit est `<template id="oeil">`.
- L'état se lit à la **forme** : ouvert, mi-clos (pas garanti), fermé (pause, endormi), barré (panne).
- Fichiers `brand/oeil-*.svg` : sans fond, anneau clair en thème sombre.
- Un œil veut toujours dire quelque chose. Jamais en motif décoratif.

## Icônes

- Font Awesome Free, servi en local dans `site/icons.svg` : `<svg class="icone" aria-hidden="true"><use href="icons.svg#nom"/></svg>`. Jamais de CDN ni de kit.
- Pour en ajouter une : copier son `viewBox` et son `path` dans un `<symbol>`. `npm test` signale une icône absente. Garder la ligne de licence et le crédit dans Infos.
- Une seule taille, la couleur du texte, jamais de pastille derrière. Un bouton sans texte a un `aria-label` et un `title`.
- Font Awesome n'a ni Supabase, ni MongoDB, ni Redis, ni Render : prendre une icône qui décrit le service, pas un faux logo.

## Texte, formes, espacements

- Rubik 400 et 500, servie en local. Corps 16 px, rien sous 12 px.
- Pas de majuscules espacées, pas de petit libellé au-dessus d'un titre, pas de mot coloré dans un titre.
- Rayons : 12 px pour boutons et champs, 20 px pour le panneau de réglages. Pas de carte dans une carte ; les listes n'ont pas de cartes.
- `tabular-nums` pour les chiffres qui changent.

## États et mouvement

- Prévoir : vide, chargement, erreur, long texte, déconnecté, repo public.
- Boutons de 48 px, liens d'action de 44 px. Un retrait demande une confirmation sur place.
- Changer d'onglet n'est pas animé. Seule la paupière bouge d'elle-même, et seulement pour dire un changement ; les pupilles suivent la souris et le focus. `transform` seulement, repli sous `prefers-reduced-motion`.

## Sécurité de la page

La page manipule un jeton GitHub. Donc : aucun script, style, police ou mesure d'audience externe ; la CSP de `index.html` ne s'assouplit pas ; les données s'écrivent avec `textContent`, jamais `innerHTML` ; le jeton ne part que vers `api.github.com`.

## Avant de dire « fini »

1. `npm test`, puis `npm start` et des captures à 360, 390 et 1280 px, en clair et en sombre, **regardées**.
2. Aucun défilement horizontal, tout au clavier, contraste de 4,5:1, console sans erreur.
3. Retirer un élément. Si rien ne manque, il ne revient pas.
