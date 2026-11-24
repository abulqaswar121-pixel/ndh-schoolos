CREATE OR REPLACE FUNCTION public.sync_staff_portal_roles() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.snapshot->'staff' IS NOT DISTINCT FROM OLD.snapshot->'staff' THEN RETURN NEW; END IF;
  IF NOT public.is_school_admin(NEW.school_id, auth.uid()) THEN RETURN NEW; END IF;
  UPDATE public.school_portal_accounts a SET role = st->>'systemRole'
  FROM jsonb_array_elements(NEW.snapshot->'staff') st
  WHERE a.school_id = NEW.school_id AND a.staff_id = st->>'id' AND a.role <> 'parent'
    AND st->>'staffCategory' IS DISTINCT FROM 'non_teaching'
    AND st->>'systemRole' IN ('admin','exam_officer','class_teacher','subject_teacher','bursar','secretary','muallim')
    AND a.role IS DISTINCT FROM st->>'systemRole';
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sync_staff_portal_roles() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER sync_staff_portal_roles_after_save AFTER UPDATE OF snapshot ON public.school_workspaces FOR EACH ROW EXECUTE FUNCTION public.sync_staff_portal_roles();