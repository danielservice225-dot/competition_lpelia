<?php
declare(strict_types=1);

/*
 * Copier ce fichier sous le nom config.php sur l'hébergement.
 * Remplacer les valeurs par les identifiants MySQL affichés dans InfinityFree.
 * Ne jamais publier le vrai fichier config.php sur GitHub.
 */
return [
    'db_host' => 'sqlXXX.infinityfree.com',
    'db_name' => 'if0_XXXXXXXX_lpelia',
    'db_user' => 'if0_XXXXXXXX',
    'db_pass' => 'REMPLACER_PAR_LE_MOT_DE_PASSE_MYSQL',
    // Générer un hash avec password_hash('TON_MOT_DE_PASSE_ADMIN', PASSWORD_DEFAULT)
    'admin_password_hash' => 'REMPLACER_PAR_UN_HASH_PASSWORD_HASH',
];
