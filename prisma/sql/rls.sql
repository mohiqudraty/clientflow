-- =============================================================================
-- ClientFlow — PostgreSQL Row-Level Security (RLS) Defense-in-Depth Policies
-- =============================================================================
-- Purpose:
--   Adds database-enforced tenant isolation on top of ClientFlow's application-
--   layer scoped repositories. Inside interactive transactions, ClientFlow calls:
--     SELECT set_config('app.current_org_id', '<orgId>', true);
--
-- Notes:
--   - In PostgreSQL, table owners bypass RLS unless FORCE ROW LEVEL SECURITY
--     is enabled, or the application connects as a non-owner role.
--   - Apply this script AFTER running Prisma migrations when enforcing RLS
--     with a dedicated application DB role.
-- =============================================================================

DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'Membership',
    'Invitation',
    'Customer',
    'Lead',
    'Pipeline',
    'PipelineStage',
    'Deal',
    'Task',
    'Activity',
    'Note',
    'Workflow',
    'WorkflowTrigger',
    'WorkflowExecution',
    'Notification',
    'Subscription',
    'Invoice'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I
         USING (
           current_setting(''app.current_org_id'', true) IS NULL
           OR current_setting(''app.current_org_id'', true) = ''''
           OR "organizationId" = current_setting(''app.current_org_id'', true)
         )
         WITH CHECK (
           current_setting(''app.current_org_id'', true) IS NULL
           OR current_setting(''app.current_org_id'', true) = ''''
           OR "organizationId" = current_setting(''app.current_org_id'', true)
         );',
      tbl
    );
  END LOOP;
END $$;
