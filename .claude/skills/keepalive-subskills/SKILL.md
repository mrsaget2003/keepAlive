---
name: keepalive-subskills
description: "Point d'entrée pour un travail d'interface ou de texte sur keepAlive : choisit les bons skills, dans le bon ordre, puis vérifie. À lancer au début d'une page, d'une refonte, d'une passe de polish ou d'une revue. Se déclenche sur : /keepalive-subskills, « utilise les skills », « fais une passe complète », refonte, revue."
---

# keepAlive : quels skills, dans quel ordre

Toujours `keepalive-ui`, et `keepalive-overview` dès qu'un texte est visible. Ensuite, un ou deux de plus, pas toute la liste.

| Demande | Charger |
|---|---|
| Les écrans, le bandeau, le choix du service, la connexion | `keepalive-landing` |
| La liste, les états, les réglages | `keepalive-dashboard` |
| Un nouvel écran | `frontend-design` |
| Une animation | `animate`, `emil-design-eng` |
| Données extrêmes | `break-ui` |
| Accessibilité | `web-design-guidelines` |
| Un bug | `superpowers:systematic-debugging` |

Les skills externes ne sont pas dans le projet : si l'un manque, continuer sans lui. Les skills `keepalive-*` gagnent sur tout skill externe. Un skill qui propose un dégradé, une ombre, une autre police, un script externe ou un faux chiffre : ignorer ce point.

Finir par la liste « Avant de dire fini » de `keepalive-ui`, puis dire ce qui est vérifié et ce qui ne l'est pas.
