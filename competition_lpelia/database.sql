-- Base de données LPELIA Robotics
-- Importer ce fichier dans phpMyAdmin (onglet SQL).
CREATE TABLE IF NOT EXISTS competition_classes (
  class_name VARCHAR(10) NOT NULL PRIMARY KEY,
  capacity SMALLINT UNSIGNED NOT NULL DEFAULT 5
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO competition_classes (class_name, capacity) VALUES
  ('1BT', 5), ('2BT', 5), ('3BT', 5), ('1BTS', 5), ('2BTS', 5)
ON DUPLICATE KEY UPDATE capacity = VALUES(capacity);

CREATE TABLE IF NOT EXISTS participants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reference_code VARCHAR(24) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  student_class VARCHAR(10) NOT NULL,
  student_group VARCHAR(20) NOT NULL,
  equipment VARCHAR(160) NULL,
  added_by_admin TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_participants_class (student_class),
  INDEX idx_participants_email (email),
  INDEX idx_participants_phone (phone),
  CONSTRAINT fk_participants_class FOREIGN KEY (student_class)
    REFERENCES competition_classes(class_name)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
