USE connectly;
SET @owner_id = (SELECT MIN(user_id) FROM Contact);
EXPLAIN FORMAT=JSON SELECT contact_id, name FROM Contact IGNORE INDEX (ix_contact_user_name)
WHERE user_id = @owner_id AND name LIKE 'A%' ORDER BY name;
EXPLAIN FORMAT=JSON SELECT contact_id, name FROM Contact
WHERE user_id = @owner_id AND name LIKE 'A%' ORDER BY name;
