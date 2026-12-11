-- Run as a MySQL administrator after schema.sql. Store the generated password in .env.
CREATE USER 'connectly_app'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE ON connectly.`User` TO 'connectly_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON connectly.Category TO 'connectly_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON connectly.Contact TO 'connectly_app'@'localhost';
GRANT SELECT ON connectly.Activity_Log TO 'connectly_app'@'localhost';
GRANT SELECT ON connectly.vw_contact_summary TO 'connectly_app'@'localhost';
GRANT EXECUTE ON PROCEDURE connectly.contact_count_by_category TO 'connectly_app'@'localhost';
