CREATE TABLE public.school_workspace_backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  revision bigint NOT NULL,
  snapshot jsonb NOT NULL,
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX school_workspace_backups_school_idx ON public.school_workspace_backups (school_id, created_at DESC);
GRANT ALL ON public.school_workspace_backups TO service_role;
ALTER TABLE public.school_workspace_backups ENABLE ROW LEVEL SECURITY;
INSERT INTO public.school_workspace_backups (school_id, revision, snapshot, reason)
SELECT school_id, revision, snapshot, 'Before 2026/2027 First Term roster replacement'
FROM public.school_workspaces WHERE school_id = 'ada37bfc-18ca-4f13-9490-ffb284856e46';