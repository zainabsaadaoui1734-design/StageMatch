# StageMatch

StageMatch est un site statique en HTML, CSS et JavaScript, organisé autour de trois espaces distincts : étudiant, entreprise et université. Le thème clair crème/blanc/brun, les accents orangés, les pages existantes et les logos chauds sont conservés.

Les exemples de stages, profils, formations et chiffres sont fictifs. Ils ne sont pas importés dans Supabase. Les clés localStorage de la maquette d’origine (`stagematch-profile`, `stagematch-favorites`, `stagematch-applications`) ne sont pas reconnues comme des comptes réels. Aucun mot de passe n’y est enregistré.

## Lancer la maquette

Ouvrez un terminal dans ce dossier et lancez `python -m http.server 8000 --bind 127.0.0.1`, puis ouvrez `http://localhost:8000`. Pour utiliser Auth, offres, favoris, candidatures et CV, renseignez l’URL et la clé publishable dans `js/supabase-config.js`, puis appliquez les migrations dans l’ordre décrit dans [SUPABASE_VERCEL_GUIDE.md](SUPABASE_VERCEL_GUIDE.md). Ne mettez jamais de clé secret/service_role dans le navigateur.

## Fichiers ajoutés

- `js/supabase-config.js` : emplacements des valeurs publiques du projet.
- `js/supabase-stagematch.js` : client Supabase, Auth, règles d’espace, lecture des offres, favoris, dépôt PDF et suivi étudiant.
- `supabase/migrations/001_initial_schema.sql` : schéma initial, Auth trigger, contraintes, vue d’offres publiques et politiques RLS.
- `supabase/migrations/002_private_cv_storage.sql` : bucket privé des CV et politiques Storage.
- `SUPABASE_VERCEL_GUIDE.md` : guide pédagogique pour configurer, tester et publier.
- `.gitignore` : ignore les fichiers locaux et secrets usuels.

L’inscription et la connexion restent désactivées tant que Supabase n’est pas configuré. L’IA n’est pas raccordée. Les écrans de création/gestion d’offres entreprise et de données universitaires avec consentement restent à terminer ; le guide en dresse la liste.
