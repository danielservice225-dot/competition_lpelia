# Installation PHP + MySQL — LPELIA Robotics

Le formulaire public et le tableau de bord admin utilisent maintenant l'API PHP située dans `api/index.php`. Les données ne sont plus stockées dans le navigateur : elles sont partagées via MySQL.

## Fichiers ajoutés

- `database.sql` : tables MySQL et classes/groupes autorisés.
- `api/index.php` : inscription publique, disponibilités, connexion admin, liste, ajout et suppression.
- `api/config.example.php` : modèle de configuration.
- `api/.htaccess` : bloque l'accès HTTP aux fichiers de configuration.
- `api/config.php` : fichier à créer directement sur l'hébergement, jamais à publier sur GitHub.

## Installation sur InfinityFree

1. Créer le compte d'hébergement et le compte MySQL depuis le panneau InfinityFree.
2. Ouvrir phpMyAdmin depuis le panneau d'hébergement.
3. Sélectionner la base MySQL créée, ouvrir l'onglet **Importer**, choisir `database.sql` et lancer l'import.
4. Dans le gestionnaire de fichiers InfinityFree, ouvrir le dossier `htdocs`.
5. Envoyer le contenu du dossier `competition_lpelia` dans `htdocs` : les dossiers `image` et `api`, les pages HTML, ainsi que `database.sql`.
6. Dans `htdocs/api`, copier `config.example.php` et renommer la copie en `config.php`.
7. Modifier `config.php` avec les identifiants MySQL exacts affichés dans InfinityFree :
   - `db_host` : hostname MySQL (souvent différent de `localhost`).
   - `db_name` : nom complet de la base.
   - `db_user` et `db_pass` : identifiants MySQL.
8. Remplacer `admin_password_hash` par un hash PHP généré avec :
   ```php
   echo password_hash('TON_MOT_DE_PASSE_ADMIN', PASSWORD_DEFAULT);
   ```
   Exécuter cette ligne sur un environnement PHP local ou un fichier temporaire privé, copier le hash obtenu dans `config.php`, puis supprimer le fichier temporaire. Ne jamais mettre le mot de passe administrateur en clair dans GitHub.
9. Vérifier que le site est servi en HTTPS, puis tester une inscription et la page `admin.html`.

## Important

- GitHub Pages et Cloudflare Pages ne peuvent pas exécuter ce PHP. Le site doit être servi depuis l'hébergement PHP.
- Ne jamais envoyer `api/config.php` sur GitHub. Le fichier est ignoré par le `.gitignore` du projet.
- La connexion administrateur utilise le mot de passe défini dans `admin_password_hash`. Pour le réinitialiser, générer un nouveau hash avec `password_hash` et remplacer la valeur dans `api/config.php`.
- Le code admin historique `LPELIA2026` n'est plus utilisé : le mot de passe est désormais vérifié côté serveur avec `password_verify`.
- Les anciennes inscriptions enregistrées dans le `localStorage` d'un navigateur ne sont pas transférées automatiquement vers MySQL. Exporter l'ancien CSV et conserver une copie avant de basculer.
- Avant l'ouverture au public, faire un test complet sur mobile et ordinateur et conserver une sauvegarde de la base.
