# ClientFlow — Visual Workflow Automation Engine

## Security-First Declarative Design

ClientFlow never executes user-provided JavaScript (`eval`, `new Function`, or sandboxed VM scripts). Instead, every automation rule is stored as a strictly validated **JSON AST** (`src/lib/validation/workflow.ts`) and evaluated by a pure rule engine (`src/lib/workflows/evaluator.ts`).

### Prototype-Pollution Protection
`resolveFieldPath()` explicitly blocks `__proto__`, `constructor`, and `prototype` segments when reading nested payload properties.

## Supported Building Blocks

- **Triggers (`WorkflowEventType`)**: `LEAD_CREATED`, `LEAD_STATUS_CHANGED`, `DEAL_CREATED`, `DEAL_STAGE_CHANGED`, `CUSTOMER_CREATED`, `TASK_OVERDUE`.
- **Conditions (`AND` / `OR`)**: `equals`, `not_equals`, `contains`, `gt`, `gte`, `lt`, `in` across typed CRM fields (`lead.source`, `lead.status`, `lead.score`, `lead.estimatedValue`, `deal.value`, `deal.status`, `deal.stageName`, `customer.status`).
- **Sequential Actions**:
  - `ASSIGN_OWNER` (verifies target user belongs to the same organization)
  - `CREATE_TASK`
  - `SEND_NOTIFICATION`
  - `SEND_EMAIL` (via Resend abstraction)
  - `ADD_NOTE`

## Execution History & Retries

Every matching workflow run creates a `WorkflowExecution` record tracking `status` (`PENDING` → `RUNNING` → `SUCCESS` | `RETRYING` | `FAILED`), `stepResults`, `attemptCount`, `errorMessage`, and exponential backoff `nextRetryAt`. Failed or retrying runs can be retried from `/w/[orgSlug]/workflows`.
