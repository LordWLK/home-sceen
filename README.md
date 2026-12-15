# écran maison · serveur

Un seul process Node sur le VPS : il récupère météo, agenda, sport et stats toutes les 5 minutes, interroge Spotify toutes les 30 secondes, et sert la page « arcades » à l'iPad en HTTP simple.

## 1 · prérequis sur le VPS

```bash
node -v        # il faut node 18 ou plus
git clone https://github.com/LordWLK/home-sceen.git ~/ecran-maison
cd ~/ecran-maison
npm install
cp config.example.json config.json
```

## 2 · calendrier iCloud

Sur Mac ou iPhone, app Calendrier : sélectionner le calendrier partagé avec Inès, ouvrir ses infos, cocher **Calendrier public**, copier l'URL (`webcal://p…icloud.com/published/…`).

Dans `config.json`, coller cette URL dans `icsUrl` en remplaçant `webcal://` par `https://`.

### plusieurs calendriers (maison + persos)

Pour afficher aussi les calendriers personnels, remplir `agendas` (qui prime sur `icsUrl`) :

```json
"agendas": [
  { "url": "https://…/published/…", "qui": "maison" },
  { "url": "https://…/published/…", "qui": "Antoine" },
  { "url": "https://…/published/…", "qui": "Inès" }
]
```

Chaque calendrier perso suit le même chemin (Calendrier public → URL `webcal://` → `https://`). Un calendrier en panne n'empêche pas les autres de s'afficher.

**Où s'affichent-ils ?** L'arche de l'accueil ne montre que le calendrier `maison`. Les calendriers perso apparaissent dans l'écran agenda (vue semaine), signés d'une pastille (olive Antoine, terracotta Inès, comme le ménage). Pour faire remonter ponctuellement un événement perso sur l'accueil, toucher sa carte dans la vue semaine : il s'épingle (« · à l'accueil ») et apparaît dans l'arche avec son suffixe `· antoine` ; le retoucher l'en retire. Les épingles survivent aux redémarrages (`epingles.json`).

Note : un calendrier public est lisible par quiconque a l'URL. Elle est illisible sans la connaître, même logique que le chemin secret de la page.

## 3 · spotify (une fois, depuis ton PC)

1. Sur developer.spotify.com/dashboard : créer une app, type Web API.
2. Dans ses réglages, ajouter la redirect URI exactement : `http://127.0.0.1:8888/callback`
3. Sur ton PC :

```bash
node auth-spotify.js TON_CLIENT_ID TON_CLIENT_SECRET
```

4. Ouvrir l'URL affichée, accepter, récupérer le `refresh_token` dans le terminal.
5. Reporter `clientId`, `clientSecret` et `refreshToken` dans `config.json` sur le VPS.

Compte Premium requis pour le contrôle de lecture.

## 4 · sport

Trois sources, mélangées puis triées par date (les 4 prochaines échéances s'affichent dans l'arche centrale) :

- **foot** (losc, milan, liverpool, équipe de france) : clé gratuite sur football-data.org à coller dans `footballDataKey`. Les équipes suivies sont dans `equipesFoot` (id football-data + nom affiché). Vérifier les ids une fois :

```bash
curl -H "X-Auth-Token: TA_CLE" https://api.football-data.org/v4/teams/521   # Lille OSC
curl -H "X-Auth-Token: TA_CLE" https://api.football-data.org/v4/teams/98    # AC Milan
curl -H "X-Auth-Token: TA_CLE" https://api.football-data.org/v4/teams/64    # Liverpool FC
curl -H "X-Auth-Token: TA_CLE" https://api.football-data.org/v4/teams/773   # France
```

  Limite de l'offre gratuite : pas de matchs amicaux, et l'équipe de France n'apparaît que pendant les grands tournois (euro, coupe du monde).

- **nba** (suns, knicks) : api publique espn, sans clé. `nba` liste les équipes suivies (abréviation espn + nom affiché). Hors saison, la source se tait toute seule.

- **ufc** : api publique espn, sans clé. Les événements numérotés (UFC 324…) s'affichent toujours ; les fight nights seulement si un combattant de `ufcFrancais` est à la carte. Noms en minuscules et sans accents, la liste est libre (par défaut : gane, saint denis, imavov, fiorot, ziam, gomis, charriere, lapilus).

Si aucune source ne répond, le serveur affiche le contenu de `events.json`, à éditer à la main.

## 4 bis · ciné (arche terracotta)

L'arche « ciné » affiche les 3 films à l'affiche les mieux notés (moyenne presse + spectateurs AlloCiné) dans les cinémas configurés. Par défaut, les 4 salles UGC de la métropole lilloise :

```json
"cinemas": [
  { "allocine": "P0086", "nom": "ugc lille" },
  { "allocine": "P0047", "nom": "majestic" },
  { "allocine": "P0022", "nom": "métropole" },
  { "allocine": "W5965", "nom": "ugc villeneuve" }
]
```

Pour changer de salles : sur allocine.fr, ouvrir la page horaires du cinéma voulu, le code est dans l'URL (`salle_gen_csalle=XXXX.html`).

L'affiche est rafraîchie toutes les 6 h (scraping poli d'allociné ; si la structure de leurs pages change, la source logge `[maj] ciné en échec` et garde son dernier contenu). Liste vide = arche sobre, rien ne casse.

## 5 · stats yum.ines

Le pendentif terracotta en haut de l'écran affiche les abonnés Instagram du compte configuré dans `instagram` (lecture du profil public toutes les 6 h, historique local pour le « +X sur 7 jours »). Masqué tant que rien n'est configuré ou que la source échoue. Si un endpoint dédié existe un jour, le renseigner dans `statsUrl` : il devient prioritaire.

Instagram bloque l'IP du VPS : c'est `abonnesManuel` qui fait foi. Pour le mettre à jour, une ligne sur le VPS, qui redémarre aussi le service :

```bash
bash outils/abonnes.sh 14250
```

Pendant les sept jours suivants, le pendentif affiche aussi l'écart avec l'ancienne valeur (« +X sur 7 jours »).

## 5 bis · chauffage (thermostat netatmo)

Le thermostat Netatmo se pilote par l'API officielle, avec une app personnelle créée une fois :

1. Sur [dev.netatmo.com](https://dev.netatmo.com), se connecter avec le compte de l'app Netatmo, puis « My apps » → « Create ». Remplir nom, description, nom et e-mail du responsable des données (soi-même), accepter les conditions, enregistrer. La page de l'app affiche le **client ID** et le **client secret**.
2. En bas de la même page, « Token generator » : cocher **read_thermostat** et **write_thermostat**, puis « Generate Token » et accepter. Copier le **refresh token**.
3. Sur le VPS :

```bash
cd /root/ecran-maison && git pull origin main && bash outils/netatmo.sh
```

   Le script demande les trois valeurs (saisie masquée), les range dans `config.json` sous `netatmo`, redémarre le service et lance `debug-netatmo.js`, qui résume maisons, pièces, modules, état et programme du jour.

Netatmo invalide l'ancien jeton à chaque renouvellement : le jeton courant vit dans `netatmo-jeton.json` (gitignoré), jamais dans `config.json`. Ne pas supprimer ce fichier. Si la chaîne casse (`invalid_grant`), régénérer un jeton à l'étape 2 et relancer `outils/netatmo.sh`.

Sur l'iPad, la température de la maison s'affiche sous la météo. Toucher la météo ouvre le menu « météo & maison », dont la carte chauffage mène à l'écran des pièces : une petite arche par pièce équipée (thermostat ou vannes), qui passe en terracotta quand la pièce chauffe. Toucher une pièce ouvre son détail (dehors, la pièce avec sa consigne −/+, son programme du jour). Le lien « programme » en haut à droite ouvre le programme maison.

Le serveur interroge Netatmo toutes les 5 minutes et accepte depuis l'écran : consigne manuelle d'une pièce (bornée par `chauffage.consigneMin` et `consigneMax`, 15 et 23 par défaut, élargie jusqu'au plus chaud du programme de la pièce ; durée réglée dans l'app Netatmo), retour au programme (une pièce ou toute la maison), absent, hors-gel.

### programme maison

Un planning pièce par pièce est préparamétré dans `programme.js` (réveil 8 h en semaine, 9 h 30 le week-end, chauffe une heure avant ; chambre, bureaux, salle de bain, pièce de vie). Les pièces Netatmo sont reconnues par leur nom. Rien ne part chez Netatmo avant d'appuyer sur « appliquer ce programme » sur l'écran programme : le serveur crée alors le planning « Programme maison » et l'active. L'ancien planning n'est pas touché, un lien permet d'y revenir.

Ensuite, toucher une plage d'une barre permet de régler son début, sa fin (au quart d'heure, sur la vue « en semaine » : le week-end suit avec son réveil) et sa température (−/+). Les boutons −/+ du réveil décalent tous les débuts de matinée d'un quart d'heure. Netatmo accepte 12 combinaisons de températures par planning : si une retouche en demande plus, l'écran le dit et propose des heures proches qui passent. Une retouche part tout de suite chez Netatmo. Elle est gardée dans `programme-maison.json` (gitignoré) ; supprimer ce fichier ou toucher « reprendre le programme d'origine » revient au programme de `programme.js`.

Pour voir à blanc, avant d'appliquer, dans quelle ligne tombe chaque pièce : `node debug-netatmo.js` (fin de la sortie). Pour que les vannes allument la chaudière quand le thermostat est déjà à température, activer la priorité au confort thermique dans l'appli Netatmo.

## 5 ter · appli téléphone

Une version légère de l'écran pour smartphone, avec six onglets : maison, agenda, chauffage, ménage, sport et ciné. Sur l'iPhone, dans Safari :

1. Ouvrir `http://<ip-du-vps>:8017/<chemin-secret>/m/`.
2. Partager, puis « Sur l'écran d'accueil ».
3. L'appli s'ouvre ensuite en plein écran depuis son icône, à la maison comme en 4G.

Dans l'onglet chauffage, « programme › » (en haut à droite) ouvre le programme maison, comme sur l'iPad : réveil en semaine et le week-end, une barre de 24 h par pièce, et en touchant une pièce la liste de ses plages. Toucher une plage règle son début, sa fin et sa température.

Comme pour l'iPad, le chemin secret est la seule protection : quiconque le connaît peut régler le chauffage. Passer toute la maison en absent ou en hors-gel, revenir à l'ancien planning ou reprendre le programme d'origine demande un second appui.

## 6 · chemin secret et lancement

Personnaliser `basePath` dans `config.json` (garder un truc improbable). Puis :

```bash
node server.js
# → écran maison prêt : http://<ip-du-vps>:8017/maison-x7k2p/
```

Test depuis un navigateur : la page doit s'afficher avec la vraie météo.

## 7 · lancement automatique (systemd)

L'unité est fournie dans `deploy/ecran-maison.service` :

```bash
sudo cp deploy/ecran-maison.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now ecran-maison
```

Adapter `WorkingDirectory` et le chemin de node (`which node`) si besoin. Vérifier que le port 8017 est ouvert dans le pare-feu Hostinger.

## 8 · réglages iPad

1. Safari → ouvrir `http://<ip-du-vps>:8017/maison-x7k2p/`
2. Partager → **Sur l'écran d'accueil**, puis lancer depuis l'icône (plein écran).
3. Réglages : verrouillage automatique sur **jamais**, luminosité auto désactivée, notifications coupées.
4. Optionnel : Accès guidé (Réglages → Général → Accessibilité) pour verrouiller l'iPad sur cette app.

## endpoints

- `GET {basePath}/` : la page
- `GET {basePath}/musique/etat` : état lecture (JSON)
- `GET {basePath}/musique/pause` : lecture / pause
- `GET {basePath}/musique/suivant` : piste suivante
- `GET {basePath}/musique/pochette` : pochette proxifiée (l'iPad la lit en HTTP chez nous)
- `GET {basePath}/chauffage/consigne?t=20.5&piece=<id>` : consigne manuelle d'une pièce, au demi-degré, bornée
- `GET {basePath}/chauffage/programme[?piece=<id>]`, `/absent`, `/horsgel` : modes du chauffage
- `GET {basePath}/chauffage/planning/appliquer`, `/plage?g=&j=&i=&de=&a=&t=`, `/reveil?j=&h=`, `/ancien`, `/origine` : programme maison
