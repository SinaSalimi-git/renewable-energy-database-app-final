-- =====================================================================
-- User groups and demo users for the login system.
-- Run after ddl/schema.sql and dml/data.sql.
-- Passwords are stored as bcrypt hashes (pgcrypto crypt/gen_salt), never as plain text.
-- The demo passwords below are for the class demo only: change them for real use.
-- =====================================================================

INSERT INTO user_group (group_name, description) VALUES
('admin',      'Manages the system: full access, including users and the audit log'),
('manager',    'Plant managers: full access to all business data, reports and invoicing'),
('engineer',   'Engineers: maintain units, maintenance jobs, production and weather logs'),
('technician', 'Technicians: record maintenance work, production and weather logs'),
('customer',   'Customers: read-only access to their own contracts and invoices');

INSERT INTO app_user (username, password_hash, group_id, employee_id, customer_id) VALUES
('admin',     crypt('Admin#2026',    gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'admin'),      NULL, NULL),
('manager1',  crypt('Manager#2026',  gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'manager'),    2,    NULL),  -- Elena Georgiou
('engineer1', crypt('Engineer#2026', gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'engineer'),   12,   NULL),  -- Chris Andreou
('tech1',     crypt('Tech#2026',     gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'technician'), 5,    NULL),  -- Ali Demir
('customer1', crypt('Customer#2026', gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'customer'),   NULL, 2);    -- Hotel Aphrodite
