# DML

| File | Purpose |
| --- | --- |
| `data.sql` | Sample data for the 11 business tables (6 plants, 14 units, 12 employees, 180 production rows, 180 weather rows, 3 customers, 3 contracts, 3 invoices ...) |
| `seed_users.sql` | The 5 user groups and 5 demo users (one per group) for the login system |
| `update_data.sql` | 15 UPDATE statements |
| `delete_data.sql` | 7 DELETE statements, ordered so that child rows go before parent rows |

Load order: `data.sql` first, then `seed_users.sql`. The update and delete scripts can run any time after that.
Insert, update and delete are also done from the web app (Manage data screens).

> The old `insert_data.sql` belonged to the first draft design (tables `site`, `equipment`, ...) and no longer matches the schema.
> It was moved to `archive/draft-v1/`.
