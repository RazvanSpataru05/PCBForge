UPDATE users
SET role_id = (SELECT id FROM roles WHERE name = 'admin')
WHERE email = :'email';

SELECT u.id, u.email, r.name AS role
FROM users u
JOIN roles r ON r.id = u.role_id
WHERE u.email = :'email';
