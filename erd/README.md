# ERD and relational model

| File | What it is |
| --- | --- |
| `erd_chen.jpeg` | Chen-notation ER diagram of the 11 business entities (the group's original design) |
| `erd_full.png` / `erd_full.mmd` | Crow's-foot ER diagram of **all 14 tables**, including the login tables `user_group`, `app_user` and `audit_log`. `.mmd` is the editable Mermaid source |
| `relational_model.md` | Every table with primary keys, foreign keys, constraints and defaults |

The Chen diagram does not show the three system tables added for the login system, so use `erd_full.png` when you
need the complete picture.
