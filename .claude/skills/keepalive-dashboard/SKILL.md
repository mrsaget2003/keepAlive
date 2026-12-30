---
name: keepalive-dashboard
description: "Construire ou modifier « Ma ronde », la liste des sites dans la page web de keepAlive : états, réglages, actions, attente d'une visite, lecture du carnet. Se déclenche sur : liste, dashboard, ronde, état, statut, réveiller, pause, réglages, carnet, status.json."
---

# keepAlive : « Ma ronde »

Charger aussi `keepalive-ui`. **À retenir : dire d'abord si tout le monde est éveillé, puis qui demande une action.**

## Une ligne

Œil, nom, ce qui s'est passé et quand, puis l'adresse (si elle dit plus que le nom) et les réglages. Actions : Réveiller, Mettre en pause, Modifier, Retirer.

- Une phrase de résumé dans le bandeau et les grands yeux dans le même état, pas de tuiles de chiffres.
- Un service préparé avant la connexion est dans la même liste, avec Modifier et Retirer seulement.
- Un état inconnu se dit (« Pas encore visité »), il ne se devine pas.
- La raison d'une panne vient de `lib/ping.mjs`, déjà écrite pour être lue.

## Données

- La liste vient de `data/sites.json`, l'état de `status.json` sur la branche `status`. Une visite dont l'adresse a changé ne compte plus.
- Toute modification passe par `hub.change` : relire, modifier, enregistrer, recommencer en cas de conflit. Jamais d'écriture depuis une copie gardée en mémoire.
- Une visite est finie quand la date du carnet **change**. Ne pas comparer avec l'horloge du navigateur.

## Réglages

`every`, `pings`, `gap` : valeurs, limites et défauts dans `site/core.js`. Une visite dure 5 minutes au plus. Pour ajouter une fréquence, elle doit être un multiple de 6 heures, et le schéma `data/sites.schema.json` suit.

## Finir

Essayer : liste vide, un seul site, nom très long, jeton expiré, conflit, repo public avec clé, ronde désactivée par GitHub, GitHub injoignable.
