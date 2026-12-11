-- MySQL 8.0.16+. Run once against a new database.
CREATE DATABASE IF NOT EXISTS connectly CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE connectly;

CREATE TABLE `User` (
    user_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL,
    password VARCHAR(60) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_email UNIQUE (email),
    CONSTRAINT ck_user_email CHECK (REGEXP_LIKE(email, '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
    CONSTRAINT ck_user_password CHECK (REGEXP_LIKE(password, '^[$]2[aby][$][0-9]{2}[$][./A-Za-z0-9]{53}$', 'c'))
) ENGINE=InnoDB;

CREATE TABLE Category (
    category_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(80) NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    CONSTRAINT uq_category_name UNIQUE (user_id, category_name),
    CONSTRAINT uq_category_owner UNIQUE (category_id, user_id),
    CONSTRAINT fk_user_category FOREIGN KEY (user_id) REFERENCES `User` (user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE Contact (
    contact_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(10) NOT NULL,
    email VARCHAR(254) NULL,
    address VARCHAR(255) NULL,
    notes TEXT NULL,
    is_favourite BOOLEAN NOT NULL DEFAULT FALSE,
    birthday DATE NULL,
    photo_url VARCHAR(255) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    user_id INT UNSIGNED NOT NULL,
    category_id INT UNSIGNED NOT NULL,
    CONSTRAINT uq_contact_phone UNIQUE (user_id, phone),
    CONSTRAINT ck_contact_phone CHECK (REGEXP_LIKE(phone, '^[6-9][0-9]{9}$')),
    CONSTRAINT ck_contact_email CHECK (email IS NULL OR REGEXP_LIKE(email, '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
    CONSTRAINT ck_contact_favourite CHECK (is_favourite IN (0, 1)),
    INDEX ix_contact_user_name (user_id, name),
    INDEX ix_contact_category (category_id),
    INDEX ix_contact_user_birthday (user_id, birthday),
    INDEX ix_contact_category_owner (category_id, user_id),
    INDEX ix_contact_user_created (user_id, created_at),
    -- InnoDB processes the User cascades in constraint-name order.
    CONSTRAINT fk_user_a_contact FOREIGN KEY (user_id) REFERENCES `User` (user_id) ON DELETE CASCADE,
    CONSTRAINT fk_contact_category FOREIGN KEY (category_id, user_id)
        REFERENCES Category (category_id, user_id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE Activity_Log (
    log_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    contact_id INT UNSIGNED NOT NULL,
    contact_name VARCHAR(100) NOT NULL,
    action ENUM('INSERT', 'UPDATE', 'DELETE') NOT NULL,
    action_time TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX ix_activity_user_time (user_id, action_time, log_id),
    CONSTRAINT fk_user_activity FOREIGN KEY (user_id) REFERENCES `User` (user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE VIEW vw_contact_summary AS
SELECT c.*, cat.category_name
FROM Contact c
JOIN Category cat ON cat.category_id = c.category_id AND cat.user_id = c.user_id;

DELIMITER $$
CREATE PROCEDURE contact_count_by_category(IN owner_id INT UNSIGNED)
READS SQL DATA
BEGIN
    SELECT cat.category_id, cat.category_name, COUNT(c.contact_id) AS contact_count
    FROM Category cat
    LEFT JOIN Contact c ON c.category_id = cat.category_id AND c.user_id = cat.user_id
    WHERE cat.user_id = owner_id
    GROUP BY cat.category_id, cat.category_name
    ORDER BY contact_count DESC, cat.category_name;
END$$

CREATE TRIGGER user_default_categories AFTER INSERT ON `User` FOR EACH ROW
BEGIN
    INSERT INTO Category (category_name, user_id) VALUES
        ('Family', NEW.user_id), ('Friends', NEW.user_id), ('Work', NEW.user_id),
        ('College', NEW.user_id), ('Other', NEW.user_id);
END$$

CREATE TRIGGER contact_validate_birthday BEFORE INSERT ON Contact FOR EACH ROW
BEGIN
    IF NEW.birthday > CURRENT_DATE() THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Birthday cannot be in the future.';
    END IF;
END$$

CREATE TRIGGER contact_before_update BEFORE UPDATE ON Contact FOR EACH ROW
BEGIN
    IF NEW.birthday > CURRENT_DATE() THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Birthday cannot be in the future.';
    END IF;
    SET NEW.updated_at = CURRENT_TIMESTAMP(6);
END$$

CREATE TRIGGER contact_log_insert AFTER INSERT ON Contact FOR EACH ROW
BEGIN
    INSERT INTO Activity_Log (user_id, contact_id, contact_name, action)
    VALUES (NEW.user_id, NEW.contact_id, NEW.name, 'INSERT');
END$$

CREATE TRIGGER contact_log_update AFTER UPDATE ON Contact FOR EACH ROW
BEGIN
    INSERT INTO Activity_Log (user_id, contact_id, contact_name, action)
    VALUES (NEW.user_id, NEW.contact_id, NEW.name, 'UPDATE');
END$$

CREATE TRIGGER contact_log_delete AFTER DELETE ON Contact FOR EACH ROW
BEGIN
    INSERT INTO Activity_Log (user_id, contact_id, contact_name, action)
    VALUES (OLD.user_id, OLD.contact_id, OLD.name, 'DELETE');
END$$
DELIMITER ;
