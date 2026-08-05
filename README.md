# Sillon — démo déployable

Version déployable de la maquette Sillon :
- authentification et collection réelles (Supabase, gratuit),
- scan de code-barre réel par la caméra (ZXing) + recherche automatique du disque sur Discogs,
- classement "Par ambiance" local et gratuit, plus un classement IA (Anthropic) optionnel et payant.

Ce guide part du principe que tu n'as encore jamais utilisé git, GitHub ou Vercel. Chaque étape est à suivre dans l'ordre.

---

## Étape 1 — Installer les outils sur ton ordinateur

Si ce n'est pas déjà fait :
- **Node.js** (version 18 ou plus) : télécharge-le sur [nodejs.org](https://nodejs.org), installe-le normalement.
- **Git** : télécharge-le sur [git-scm.com](https://git-scm.com), installe-le normalement.
- Un terminal : sur Mac, l'app "Terminal" ; sur Windows, "PowerShell" ou "Git Bash" installé avec Git.

Vérifie que tout est bien installé en tapant dans le terminal :

```bash
node -v
git -v
```

Chaque commande doit afficher un numéro de version (pas une erreur).

## Étape 2 — Créer le projet Supabase (gratuit)

1. Va sur [supabase.com](https://supabase.com), crée un compte, puis clique "New project".
2. Choisis un nom, un mot de passe pour la base de données (note-le quelque part), une région proche de la Belgique (Europe).
3. Une fois le projet créé (ça prend une minute), ouvre le menu **SQL Editor > New query**, colle tout le contenu du fichier `supabase/schema.sql` de ce dossier, et clique "Run". Ça crée la table `vinyls` et les règles de sécurité (chacun ne voit et ne modifie que ses propres disques).
4. Va dans **Authentication > Providers**, clique sur **Email**, et désactive **Confirm email**. Ça permet de se connecter tout de suite après la création d'un compte, sans devoir cliquer un lien reçu par mail (pratique pour tester, à remettre en production plus tard si tu ouvres l'app à d'autres personnes).
5. Va dans **Settings > API** : garde cette page ouverte, tu auras besoin de l'**URL du projet** et de la clé **anon public** juste après.

## Étape 3 — Créer un token Discogs (gratuit)

1. Va sur [discogs.com](https://discogs.com), crée un compte si tu n'en as pas.
2. Une fois connecté, va sur [discogs.com/settings/developers](https://www.discogs.com/settings/developers).
3. Clique "Generate new token". Copie ce token quelque part, tu en auras besoin à l'étape 6.

## Étape 4 — Configurer et tester le projet en local

Ouvre un terminal dans le dossier `sillon-app` (celui que tu as téléchargé), puis :

```bash
cp .env.example .env
```

Ouvre le fichier `.env` avec un éditeur de texte et remplis :
- `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (récupérés à l'étape 2.5)

Puis installe les dépendances et lance le serveur de test local :

```bash
npm install
npm run dev
```

Le terminal affiche une adresse du type `http://localhost:5173`. Ouvre-la dans ton navigateur. La connexion, la création de compte et l'ajout manuel de disques fonctionnent déjà. Le scan caméra fonctionne aussi en local (le navigateur autorise la caméra sur `localhost`), mais la recherche Discogs et le classement IA ont besoin du déploiement (étape 6) pour marcher, car ce sont des fonctions serveur qui n'existent pas avec `npm run dev` seul.

Arrête le serveur avec `Ctrl+C` quand tu as fini de regarder.

## Étape 5 — Mettre le code sur GitHub

1. Va sur [github.com](https://github.com), crée un compte si besoin.
2. Clique sur le "+" en haut à droite, "New repository". Donne-lui un nom (ex. `sillon-app`), laisse-le "Public" ou "Private" comme tu préfères, ne coche aucune case d'initialisation (pas de README, pas de .gitignore, ce projet en a déjà). Clique "Create repository".
3. GitHub affiche une page avec des commandes. Dans le terminal, toujours dans le dossier `sillon-app` :

```bash
git init
git add .
git commit -m "Première version de Sillon"
git branch -M main
git remote add origin https://github.com/<ton-compte>/sillon-app.git
git push -u origin main
```

Remplace `<ton-compte>` par ton nom d'utilisateur GitHub. Il te demandera peut-être de te connecter (suis les instructions à l'écran). Une fois terminé, rafraîchis la page GitHub : ton code y est.

## Étape 6 — Déployer sur Vercel (gratuit)

1. Va sur [vercel.com](https://vercel.com), clique "Sign Up", choisis "Continue with GitHub" pour lier directement ton compte.
2. Une fois connecté, clique "Add New… > Project". Vercel te propose la liste de tes dépôts GitHub, choisis `sillon-app`, clique "Import".
3. Vercel détecte automatiquement qu'il s'agit d'un projet Vite. **Avant de cliquer "Deploy"**, déplie la section **Environment Variables** et ajoute une par une :
   - `VITE_SUPABASE_URL` → l'URL notée à l'étape 2
   - `VITE_SUPABASE_ANON_KEY` → la clé notée à l'étape 2
   - `DISCOGS_TOKEN` → le token créé à l'étape 3
   - `ANTHROPIC_API_KEY` → optionnelle, uniquement si tu veux garder le bouton "Classer avec l'IA (Anthropic, payant)" en plus du classement par ambiance gratuit (clé créée sur [console.anthropic.com](https://console.anthropic.com), Settings > API Keys)
4. Clique "Deploy". Après une minute ou deux, Vercel te donne une adresse du type `sillon-app.vercel.app`. C'est le lien à envoyer à ton ami.

Chaque `git push` sur `main` redéploiera automatiquement la nouvelle version, tu n'as rien d'autre à faire ensuite.

## Utiliser le scan une fois déployé

Le scan caméra ne fonctionne que sur une adresse en `https://` (ce que Vercel fournit automatiquement) ou sur `localhost`. Sur mobile, le navigateur demandera l'autorisation d'utiliser la caméra la première fois, il faut l'accepter. Vise le code-barre EAN au dos de la pochette ; dès qu'il est reconnu, l'app cherche automatiquement le disque sur Discogs et préremplit le formulaire. Si le disque n'est pas trouvé (pressage rare, code-barre absent de la base), il suffit de compléter les champs à la main, le code-barre reste enregistré tel quel.

## Si tu préfères Netlify plutôt que Vercel

Le principe est identique (mêmes variables d'environnement, même commande `npm run build`), mais Netlify ne reconnaît pas le dossier `api/` tel quel : il faut déplacer `api/classify.js` et `api/discogs.js` vers `netlify/functions/`, et les appeler depuis l'app sur `/.netlify/functions/classify` et `/.netlify/functions/discogs` au lieu de `/api/...`. Dis-le-moi si tu pars sur cette option, je t'adapte les fichiers concernés.

## Limites encore présentes dans ce prototype

- Le scan reconnaît les codes-barres EAN-13/UPC classiques. Certains vinyls anciens ou pressages indépendants n'ont pas de code-barre exploitable : dans ce cas, direction l'encodage manuel.
- Les photos sont stockées telles quelles dans la base Postgres (colonne texte, en base64) pour rester simple. Ça fonctionne pour une démo mais n'est pas la bonne architecture à grande échelle : la vraie app native devra utiliser Supabase Storage (voir le plan technique, section 3ter).
- La partie "Communauté" (amis, pépites) reste une simulation avec des données fictives, elle n'est pas connectée à de vrais autres comptes.
- Le classement "Par ambiance" est un moteur de règles écrit à la main (`MOOD_RULES` dans `src/App.jsx`), pas une IA entraînée : à enrichir toi-même si tu veux plus de nuances.
