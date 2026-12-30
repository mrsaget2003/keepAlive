---
name: keepalive-overview
description: "Référence de keepAlive : ce que c'est, comment ça marche, ce qui est promis ou non, le vocabulaire et le ton. À charger AVANT d'écrire un texte visible : page web, README, message d'erreur, description. Se déclenche sur : copy, texte, slogan, README, FAQ, « c'est quoi keepAlive », ton, voix."
---

# keepAlive : vue d'ensemble

**Une phrase.** keepAlive rend visite aux services gratuits qui s'endorment, depuis le GitHub de chacun.
**Pour qui.** Des personnes qui ont plusieurs petits projets sur des offres gratuites.
**Concept.** Un veilleur fait sa ronde et ouvre les yeux de ceux qui dorment.

## Comment ça marche

| Pièce | Rôle |
|---|---|
| `site/` | La page web, sur GitHub Pages. Statique, sans serveur |
| `data/sites.json` | La liste, dans la copie de chaque personne |
| `.github/workflows/keepalive.yml` | La ronde : toutes les 6 heures, ne visite que les sites dus |
| Branche `status` | Le carnet des visites, un seul commit remplacé à chaque ronde |
| `site/core.js` | Les règles, partagées par la page et le robot : ne jamais les recopier ailleurs |

Le README est la source pour les délais des services. Un délai se vérifie dans la documentation du service, puis la date change.

## Vocabulaire

- **Visite** : un passage chez un service, avec N pings espacés de S secondes.
- **Ronde** : le passage de GitHub, qui fait les visites dues.
- **Fréquence** : le temps entre deux visites. **Intervalle** : le temps entre deux pings.
- États : éveillé, en pause, en panne, visite en cours. Ne pas en inventer d'autres.

## Ce qu'on ne promet pas

- Supabase demande « quelques requêtes par jour » : moins souvent, c'est « probable, pas garanti ».
- Render s'endort après 15 minutes : keepAlive ne le garde pas éveillé.
- L'heure exacte : le planificateur de GitHub prend du retard.
- Jamais « 100 % », « garanti », « temps réel », ni faux chiffre, ni faux témoignage.

## Voix

Tutoiement, phrases courtes, casse de phrase, un peu d'humour dans l'image du veilleur, jamais dans une erreur. Une erreur dit ce qui s'est passé et quoi faire. Le nom s'écrit **keepAlive**.
