-- Workbench examples. The application supplies owner IDs through prepared statements.
USE connectly;
SET @owner_id = (SELECT MIN(user_id) FROM Contact);

CALL contact_count_by_category(@owner_id);

SELECT contact_id, name, category_name
FROM vw_contact_summary WHERE user_id = @owner_id AND email IS NULL ORDER BY name;

SELECT contact_id, name, updated_at
FROM Contact WHERE user_id = @owner_id AND updated_at < CURRENT_TIMESTAMP - INTERVAL 90 DAY
ORDER BY updated_at;

SELECT DATE(action_time) AS activity_day, COUNT(*) AS actions
FROM Activity_Log WHERE user_id = @owner_id
GROUP BY DATE(action_time) ORDER BY actions DESC, activity_day DESC;

SELECT cat.category_name
FROM Category cat
WHERE cat.user_id = @owner_id AND NOT EXISTS (
    SELECT 1 FROM Contact c WHERE c.user_id = @owner_id AND c.category_id = cat.category_id
);
