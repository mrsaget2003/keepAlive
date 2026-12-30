<p align="center">
  <img src="brand/banner.svg" alt="keepAlive" width="100%">
</p>

<p align="center">
  <strong>Tes services gratuits s'endorment. keepAlive garde l'œil ouvert.</strong><br>
  <a href="https://mrsaget2003.github.io/keepAlive/">Ouvrir la page</a>
</p>

Les offres gratuites mettent en pause ce qui ne sert pas : une base Supabase après une semaine calme, un cluster MongoDB après un mois. keepAlive leur rend visite à ta place, au rythme que tu choisis.

Tout tourne sur ton GitHub. Pas de serveur, pas d'abonnement, et ton ordinateur peut rester éteint.

<p align="center">
  <img src="brand/page.png" alt="L'écran Ajouter : deux grands yeux au-dessus d'une liste de services, et les réglages de Supabase à côté" width="760">
</p>

## L'utiliser

Ouvre [la page](https://mrsaget2003.github.io/keepAlive/). Pas besoin de compte pour commencer.

1. **Ajouter** : choisis un service, donne son adresse et règle son rythme. Les yeux du veilleur te répondent : ouverts, il reste éveillé ; mi-clos, c'est probable ; fermés, il s'endort entre deux visites.
2. **Ma ronde** : tes services t'attendent là. Ajoutes-en autant que tu veux.
3. **Connecter GitHub**, une seule fois et en deux étapes :
   - crée ta copie de keepAlive, en privé si tu y mets une clé Supabase ;
   - crée un jeton limité à cette copie. Les droits sont déjà remplis.

Tes services sont alors enregistrés, et leur première visite part aussitôt.

### Les réglages

| Réglage | Choix | Au départ |
| --- | --- | --- |
| Temps entre deux visites | 6 h, 12 h, 1 jour, 3 jours, 7 jours | 3 jours (1 jour pour Hugging Face, 6 h pour Streamlit) |
| Pings par visite | 1 à 30 | 10 |
| Intervalle entre deux pings | 0 à 60 secondes | 5 secondes |
| Durée d'une visite | calculée, 5 minutes au plus | 45 secondes |

### Les états

| | État | Ce que ça veut dire |
| :-: | --- | --- |
| <img src="brand/oeil-eveille.svg" alt="" width="36"> | Éveillé | Le service a répondu à la dernière visite. |
| <img src="brand/oeil-pause.svg" alt="" width="36"> | En pause | Il reste dans la liste, sans être visité. |
| <img src="brand/oeil-panne.svg" alt="" width="36"> | En panne | Il n'a pas répondu. La raison est écrite à côté. |

## Ajouter une base Supabase

1. Dans ton projet Supabase, ouvre **SQL Editor** et exécute [`supabase/supabase.sql`](supabase/supabase.sql). Il crée une petite table `keep_alive`, que tout le monde peut lire et que personne ne peut modifier.
2. Copie la clé **publishable** (ou **anon**) dans **Project Settings > API Keys**.
3. Dans la page, choisis **Supabase**, puis colle l'adresse du projet et la clé. L'adresse du dashboard marche aussi.

keepAlive refuse la clé secrète (`service_role` ou `sb_secret_`) : elle donne tous les droits sur ta base. Un projet déjà en pause doit d'abord être restauré dans le dashboard Supabase.

**MongoDB, Redis et les autres** ne se visitent pas directement. Ajoute à ton application une page, par exemple `/health`, qui lit la base, et donne son adresse.

## Qui reste éveillé ?

| Service gratuit | S'endort après | Fréquence à choisir |
| --- | --- | --- |
| [MongoDB Atlas](https://www.mongodb.com/docs/atlas/pause-terminate-cluster/) | 30 jours sans connexion | 7 jours suffisent |
| [Upstash Redis](https://upstash.com/docs/redis/help/faq) | environ 30 jours, puis suppression | 7 jours suffisent |
| [Supabase](https://supabase.com/docs/guides/platform/free-project-pausing) | 7 jours de faible activité | 1 jour conseillé ; 3 jours, probable mais **pas garanti** |
| [Hugging Face Spaces](https://huggingface.co/docs/huggingface_hub/en/guides/manage-spaces) | 48 heures | 1 jour |
| [Streamlit Cloud](https://docs.streamlit.io/deploy/streamlit-community-cloud/manage-your-app) | 12 heures | 6 heures, sans certitude : une simple requête ne suffit peut-être pas |
| [Render](https://render.com/docs/free) | 15 minutes | Aucune : il se rendort entre deux visites |

Délais relevés le 30 décembre 2026 dans la documentation de chaque service. Supabase parle de « quelques requêtes par jour » : c'est pour ça qu'une visite fait plusieurs pings.

## Comment ça marche

```mermaid
flowchart LR
  page["La page web"] -->|"modifie data/sites.json"| copie["Ta copie sur GitHub"]
  copie -->|"toutes les 6 h"| ronde["GitHub Actions fait la ronde"]
  ronde -->|"visite ceux dont c'est le tour"| services["Tes services"]
  ronde -->|"écrit le carnet"| copie
  copie -->|"affiche l'état"| page
```

- La ronde passe toutes les 6 heures et ne réveille que les services dus. Le planificateur de GitHub prend parfois du retard.
- Elle utilise environ 120 à 250 minutes GitHub Actions par mois avec les réglages de départ. Les visites longues et fréquentes en utilisent plus. Un compte gratuit en a 2 000 pour ses repos privés, et c'est gratuit pour les repos publics.
- Les résultats sont sur la branche `status`, dans un seul commit remplacé à chaque ronde.
- Si un service est en panne, la ronde passe au rouge dans l'onglet **Actions**. GitHub t'envoie un courriel si tes notifications sont activées.

### Ton jeton et tes clés

- Le jeton reste dans ton navigateur et ne part que vers `api.github.com`. La page ne charge aucun script externe. Il s'efface quand tu fermes l'onglet, sauf si tu coches « Rester connecté ».
- Il ne donne accès qu'à ta copie. Tu peux le [supprimer](https://github.com/settings/personal-access-tokens) à tout moment.
- **Dans une copie publique**, tout le monde peut lire ta liste, et la page refuse d'y mettre une clé Supabase. Tu peux garder un site hors de la liste avec un secret GitHub nommé `TARGETS` :

  ```json
  [{ "name": "Ma base", "url": "https://XXXX.supabase.co", "key": "sb_publishable_...", "every": 24 }]
  ```

- GitHub coupe les rondes d'un repo public après [60 jours sans activité](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). La page te le dit et propose de la relancer.

## Quand ça coince

| Message | Quoi faire |
| --- | --- |
| `table keep_alive absente` | Exécute `supabase/supabase.sql` dans ce projet. |
| `clé refusée` | Recopie la clé publishable du bon projet. |
| `projet en pause` | Restaure-le dans le dashboard Supabase. |
| `le service répond, mais cette page n'existe pas` | Donne l'adresse d'une page qui existe. |
| `Aucune réponse à temps` | Ouvre l'adresse dans ton navigateur. Si elle marche, clique sur **Réveiller**. |
| `Ce jeton n'a pas les droits` | Il lui faut **Contents** et **Actions** en « Read and write ». |

## Mettre la page en ligne

À faire une fois, dans le repo d'origine, qui doit être public :

1. **Settings > Pages > Source** : choisis **GitHub Actions**.
2. **Settings > General** : coche **Template repository**, pour que les autres puissent en faire une copie.
3. Pousse sur `main`, ou lance **Actions > Page web > Run workflow**.

Laisse `data/sites.json` vide dans ce repo : chaque copie part de son contenu. Mets ta propre liste dans une copie privée, comme tout le monde.

Si tu changes le nom du compte ou du repo, mets-le à jour dans `.github/workflows/site.yml`, en haut de `site/app.js` et dans les balises `og:` de `site/index.html`.

## Développer

Il faut [Node 22 ou plus](https://nodejs.org). Aucune dépendance à installer.

```sh
npm start                          # la page, en local
npm test                           # les tests
node keepalive.mjs --help          # gérer la liste depuis le terminal
```

```
site/            la page web
site/core.js     les règles, partagées par la page et la ronde
site/services.js les services proposés et leurs délais
site/icons.svg   les icônes Font Awesome utilisées
data/            ta liste et son schéma
lib/             visites, carnet, aperçu local
keepalive.mjs    les commandes
supabase/        le SQL à exécuter dans chaque projet Supabase
brand/           logo, icône, yeux
```

## La marque

Le nom s'écrit **keepAlive**. Ses deux premiers « e » sont des yeux : c'est tout le logo.

| Couleur | Code | Usage |
| --- | --- | --- |
| Lampe | `#FFC629` | Le bandeau |
| Nuit | `#17305C` | Lettres et texte |
| Paupière | `#E29A00` | Œil fermé |
| Corail | `#D9402B` | Panne, et rien d'autre |

Police : [Rubik](https://fonts.google.com/specimen/Rubik), en 400 et 500, sous [licence OFL](site/fonts/OFL.txt). Icônes : [Font Awesome Free](https://fontawesome.com), sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

L'image de partage `site/og.jpg` se refait en deux temps : `blender -b --factory-startup -P brand/og.py -- brand/og-yeux.png` calcule les yeux en 3D, puis `brand/og.html`, capturée en 1200 x 630, ajoute le logo et le titre.

Licence [MIT](LICENSE).
