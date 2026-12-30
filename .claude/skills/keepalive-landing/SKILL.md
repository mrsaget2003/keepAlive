---
name: keepalive-landing
description: "Concevoir ou modifier les écrans de l'app web de keepAlive dans site/ : bandeau et grands yeux, onglets, choix du service, réglages, Infos, connexion à GitHub, publication sur Pages. Se déclenche sur : app, écran, page d'accueil, hero, onglet, choix des services, infos, connexion, GitHub Pages. Pour la liste, voir keepalive-dashboard."
---

# keepAlive : les écrans

Charger d'abord `keepalive-overview` (mots) et `keepalive-ui` (règles visuelles).

## Structure

Une mini-app, pas une page à faire défiler. L'adresse (`#ronde`) choisit l'écran, donc le bouton retour du navigateur marche.

| Écran | Rôle |
|---|---|
| `#ajouter`, `#ajouter/supabase` | Choisir un service, puis le régler. Côte à côte sur ordinateur, deux écrans de suite sur téléphone |
| `#ronde` | La liste : voir `keepalive-dashboard` |
| `#modifier/nom` | Le même formulaire, rempli |
| `#connexion` | Deux étapes, une à la fois |
| `#infos` | Les délais, puis les questions |

Le bandeau reste sur tous les écrans : titre, phrase, et les grands yeux qui disent la réponse (verdict du réglage, ou état de la ronde). Onglets dans le bandeau sur ordinateur, en bas sur téléphone.

Les services sont dans `site/services.js`, seule source pour la liste, les Infos et les verdicts. En ajouter un : délai vérifié dans sa documentation, icône dans `icons.svg`, ligne dans le README.

## Connexion

1. Tout se prépare **sans compte** : les services attendent dans `sessionStorage`, puis partent en un seul envoi.
2. Étape 1, copier le repo (lien prérempli). Étape 2, créer un jeton limité à cette copie (lien prérempli).
3. Le jeton va dans `sessionStorage`, ou `localStorage` si la personne coche « Rester connecté ».
4. Une clé Supabase est refusée si la copie est publique.

## Publication

L'image de partage est `site/og.jpg` (1200 x 630, moins de 300 Ko) : `brand/og.py` pour les yeux en 3D, `brand/og.html` pour le titre. Si le titre du bandeau change, la refaire.

`.github/workflows/site.yml` publie `site/` depuis le repo d'origine seulement. Pas d'étape de construction : ce qui est dans `site/` est ce qui est servi. Le lien de copie demande que le repo d'origine soit un « Template repository ».
