# Guide StageMatch — Supabase et Vercel

Ce dossier reste un site statique en HTML, CSS et JavaScript. Supabase fournit les comptes, la base PostgreSQL et le stockage privé. Le dépôt fourni ne contient ni compte Supabase, ni clé, ni déploiement Vercel.

## État de départ et données de démonstration

La maquette source ne possédait pas de serveur ni de configuration Supabase. Elle utilisait `stagematch-profile`, `stagematch-favorites` et `stagematch-applications` dans `localStorage`. Ces valeurs sont locales et non vérifiées. Elles ne sont jamais importées automatiquement dans Supabase. Les six offres, les profils affichés dans les espaces et les chiffres universitaires sont des exemples. Le script d’initialisation SQL ne crée aucune offre ou formation fictive.

Le logo chaleureux, les pages et les styles de la maquette sont conservés. Les inscriptions et connexions utilisent Supabase lorsqu’il est configuré. Tant que les deux valeurs publiques ne sont pas renseignées, l’écran explique que le service n’est pas configuré et ne crée pas de faux compte. L’assistant reste un conseil préparé dans le navigateur ; aucune IA n’est connectée.

## 1. Créer Supabase et relever les valeurs publiques

1. Ouvrez [supabase.com](https://supabase.com/) et créez un compte, puis un projet. Choisissez un mot de passe de base de données et conservez-le dans un gestionnaire de mots de passe.
2. Dans le tableau de bord du projet, ouvrez **Project Settings → API** (ou **Connect**, selon la version du tableau de bord).
3. Copiez la **Project URL** et la clé publique **publishable**. Les clés publishable peuvent apparaître dans le navigateur. La sécurité vient des politiques RLS et Storage.
4. Ouvrez `js/supabase-config.js` et renseignez `url` et `publishableKey`. N’y collez jamais une clé `secret`/`service_role`, un mot de passe ou une clé d’IA.

## 2. Créer le schéma SQL

Ces scripts sont une **installation initiale pour un projet Supabase neuf** :

1. Dans Supabase, ouvrez **SQL Editor → New query**.
2. Ouvrez `supabase/migrations/001_initial_schema.sql`, copiez son contenu dans la requête et exécutez-le. Il crée les tables, contraintes, fonctions Auth, index et politiques RLS.
3. Créez une seconde requête avec `supabase/migrations/002_private_cv_storage.sql`, puis exécutez-la pour le bucket privé `private-cvs` et ses politiques.
4. Dans **Table Editor**, vérifiez les tables `profiles`, `student_profiles`, `organizations`, `offers`, `applications`, `favorites`, `training_resources` et `university_student_links`. Dans chaque table, vérifiez que RLS est activé.

**Base Supabase déjà existante : arrêtez-vous avant d’exécuter ces scripts.** Ils ne suppriment pas de tables, mais ils ne sont pas une migration de mise à niveau complète et des noms de fonctions ou politiques peuvent déjà exister. Faites d’abord une sauvegarde, examinez le schéma et demandez une migration adaptée. N’utilisez jamais « désactiver RLS » pour contourner une erreur.

Le rôle demandé à l’inscription est enregistré une seule fois par un déclencheur Auth et ne peut ensuite être modifié depuis le navigateur. Un compte peut choisir son espace lors de sa création ; aucun rôle administrateur n’existe dans le formulaire. Une organisation universitaire reste de type `universite` et ne possède aucune politique de création d’offres.

## 3. Configurer Auth et les confirmations d’e-mail

1. Dans **Authentication → URL Configuration**, définissez temporairement `http://localhost:8000` comme **Site URL**.
2. Ajoutez `http://localhost:8000/connexion.html` dans **Redirect URLs**. Pour Vercel, ajoutez ensuite l’URL réelle attribuée au site, notamment son chemin `/connexion.html`.
3. Dans **Authentication → Providers → Email**, gardez l’authentification e-mail activée et choisissez si les adresses doivent être confirmées. Le formulaire affiche le résultat renvoyé par Supabase.
4. Le service d’e-mail intégré est soumis aux limites Supabase. Si les messages n’arrivent pas ou si le projet est destiné à de vrais utilisateurs, configurez un SMTP dans les réglages Auth et testez-le avec des adresses de test.

## 4. Stockage privé des CV

Le deuxième script crée le bucket `private-cvs`, privé, PDF seulement, avec une limite de 5 Mo. L’interface vérifie aussi le MIME `application/pdf` et cette taille. Chaque chemin commence par l’identifiant Auth de son propriétaire. Les politiques permettent au propriétaire de consulter son fichier et à une entreprise uniquement de lire le CV cité dans une candidature à l’une de ses offres. Aucune URL publique n’est créée ; une URL signée doit rester de courte durée.

Testez les politiques avec un compte étudiant et un compte entreprise distincts. N’utilisez pas de CV réel pendant les essais. Les comptes et données de test doivent être supprimés selon vos règles de conservation lorsque les essais sont terminés.

## 5. Ouvrir le site en local

Dans PowerShell, ouvrez le dossier `stagematch`, lancez `python -m http.server 8000 --bind 127.0.0.1`, puis ouvrez [http://localhost:8000](http://localhost:8000). Si `python` n’est pas reconnu, installez Python ou utilisez un autre serveur HTTP local. Fermez le serveur avec Ctrl+C.

Le protocole `file://` n’offre pas une origine web stable et peut casser la session, les redirections Auth et certaines requêtes réseau.

## 6. Parcours de vérification avec des comptes de test

1. Créez un étudiant avec une adresse que vous contrôlez et confirmez l’e-mail si l’option est active.
2. Connectez-vous, vérifiez l’espace etudiant, les favoris et l’absence d’import automatique des anciennes données locales.
3. Créez un compte entreprise séparé. Ajoutez une offre publiée via le tableau Supabase et vérifiez qu’elle devient visible publiquement. Les écrans de gestion d’offres de la maquette doivent encore être raccordés avant une utilisation réelle.
4. Avec l’étudiant de test, envoyez un petit PDF sans données personnelles et vérifiez la candidature dans la base.
5. Vérifiez avec l’entreprise propriétaire qu’elle ne voit que les candidatures de ses offres et peut ouvrir uniquement le CV attaché.
6. Testez un second étudiant, une seconde entreprise, un compte université, un mauvais type de fichier, un fichier de plus de 5 Mo, une session déconnectée, une URL de redirection inconnue et l’absence de lignes publiées.
7. Vérifiez les journaux/erreurs dans les outils développeur du navigateur et les journaux Supabase. Ne capturez ni mot de passe, jeton, clé secrète ni document CV.

Les politiques RLS protègent les requêtes même si quelqu’un modifie une URL ou l’interface. Une université ne reçoit pas d’accès automatique aux CV ni aux candidatures. Le lien étudiant-université exige une ligne avec consentement ; aucun tableau de bord d’association n’est encore fourni.

## 7. Assistant et données de formation

Aucune clé de fournisseur IA n’est configurée. L’assistant actuel est une démonstration locale et ne lit ni CV ni messages sur un serveur. Pour une vraie IA, une Edge Function Supabase devra être conçue, recevoir les secrets via `supabase secrets set NOM_DU_SECRET=...`, puis être déployée avec la CLI Supabase. N’envoyez pas de données personnelles à un fournisseur sans action et consentement explicites. La fonction n’est pas incluse car aucun fournisseur ni clé n’est configuré.

Les ressources du prototype ne sont pas vérifiées en continu. Vérifiez le tarif, la langue, le certificat et la disponibilité sur la page officielle. Le modèle `training_resources` distingue `free`, `paid` et `verify` et garde la date de dernière vérification.

## 8. Publier sur Vercel

1. Examinez le dossier racine `stagematch` et son `.gitignore`. Les chemins vers les fichiers HTML, CSS, JS et images sont relatifs.
2. Dans GitHub, créez ou choisissez un dépôt privé/public selon votre besoin et ajoutez le dossier. Ne publiez aucun CV, export de base, `.env`, mot de passe ou clé secrète. La clé publishable Supabase n’est pas un secret, mais RLS reste obligatoire.
3. Dans Vercel, choisissez **Add New → Project**, importez le dépôt, puis définissez `stagematch` comme Root Directory si le dépôt contient aussi d’autres dossiers. Choisissez **Other** / site statique, sans commande de build ni sortie compilée.
4. Déployez d’abord une prévisualisation. Ouvrez les URL `.html`, les images, les styles et les scripts et vérifiez le rendu mobile.
5. Copiez le domaine Vercel réellement attribué. Ajoutez-le dans Supabase **Authentication → URL Configuration → Redirect URLs**, notamment le chemin `/connexion.html`, puis retestez une confirmation d’e-mail.
6. Les mises à jour ultérieures passent par modification, commit et push GitHub ; Vercel crée alors un nouveau déploiement. Aucun déploiement n’a été fait depuis cette session.

## Fonctions restantes à raccorder

La première étape technique comprend la configuration du client, Auth, le schéma RLS/Storage, la lecture des offres publiées, les favoris, le dépôt PDF et la création/lecture des candidatures côté étudiant. Les écrans entreprise pour créer/modifier/publier les offres et traiter les candidatures, les indicateurs universitaires anonymisés avec consentement, le matching explicable, la réinitialisation de mot de passe, la gestion complète du CV et les ressources d’exemple vers base restent à construire avant une mise en production. Les valeurs Vercel/Supabase réelles restent à renseigner.

StageMatch ne prend aucune décision automatique de recrutement, ne traite aucun paiement, n’a pas d’IA réelle configurée et ne garantit ni admission ni embauche. Les exemples de la maquette ne sont pas des données réelles.
