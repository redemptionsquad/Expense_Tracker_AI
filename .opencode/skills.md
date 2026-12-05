# Skills Index — ExpenseTracker AI

Human-readable index of the reusable skills available to agents. The actual skill definitions live as OpenCode-discoverable files under `.opencode/skills/<id>/SKILL.md`. Load one by ID (e.g. `@frontend-design`) or let the agent auto-select it.

> **Note**: This file is documentation only. OpenCode discovers skills from `.opencode/skills/<id>/SKILL.md`, not from this index.

## Available skills

| ID | File | Purpose |
|----|------|---------|
| `frontend-design` | [`.opencode/skills/frontend-design/SKILL.md`](skills/frontend-design/SKILL.md) | Distinctive, intentional UI design — palette, typography, layout, motion, and writing guidance that avoids templated/AI-generated defaults. For `frontend/`. |
| `backend-api` | [`.opencode/skills/backend-api/SKILL.md`](skills/backend-api/SKILL.md) | Express 5 backend engineering — native MongoDB driver, Zod validation, JWT user scoping, statement deduplication, MoM aggregation. For `backend/`. |
| `database` | [`.opencode/skills/database/SKILL.md`](skills/database/SKILL.md) | MongoDB data layer — schemas, aggregation, index strategy, multi-tenant isolation, BSON/sign conventions. For `backend/config/` and `backend/models/`. |
| `testing` | [`.opencode/skills/testing/SKILL.md`](skills/testing/SKILL.md) | End-to-end verification — smoke checks, 8 core E2E scenarios, Playwright MCP usage, defect reporting. For full-stack QA. |

## Related (not skills)

- **Agent personas**: `.opencode/agents/` — `frontend.md`, `backend.md`, `database.md`, `tester.md`, `taskflow.md`. These define *who* does the work; skills define *how* to do a specific class of task.
- **Project guidelines**: `AGENTS.md` — architecture, personas, and cross-cutting rules.

## Adding a new skill

1. Create `.opencode/skills/<kebab-case-id>/SKILL.md`.
2. Add frontmatter with `name` and a clear `description` (the description is what the model sees when deciding to load it).
3. Put supporting files (`references/`, `scripts/`, templates) beside `SKILL.md`; paths inside the skill are relative to that directory.
4. Add a row to the table above.

## Structure

```text
.opencode/
├── skills.md                     # this index (documentation)
├── skills/
│   ├── frontend-design/
│   │   └── SKILL.md              # ID: frontend-design
│   ├── backend-api/
│   │   └── SKILL.md              # ID: backend-api
│   ├── database/
│   │   └── SKILL.md              # ID: database
│   └── testing/
│       └── SKILL.md              # ID: testing
└── agents/
    ├── frontend.md
    ├── backend.md
    ├── database.md
    ├── tester.md
    └── taskflow.md
```
