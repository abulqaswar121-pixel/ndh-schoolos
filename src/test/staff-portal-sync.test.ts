// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
describe("staff portal save synchronization", () => {
  it("updates linked roles atomically without changing login identity or another school", async () => {
    const db = new PGlite();
    try {
      await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '00000000-0000-4000-8000-000000000001'::uuid $$;
        CREATE FUNCTION public.is_school_admin(uuid,uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
        CREATE TABLE public.school_workspaces(school_id uuid PRIMARY KEY,snapshot jsonb);
        CREATE TABLE public.school_portal_accounts(school_id uuid,user_id uuid,staff_id text,role text);
        INSERT INTO public.school_workspaces VALUES('00000000-0000-4000-8000-000000000010','{"staff":[{"id":"staff","systemRole":"muallim"}]}');
        INSERT INTO public.school_portal_accounts VALUES ('00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000020','staff','muallim'),('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000020','staff','muallim');`);
      await db.exec(readFileSync("drizzle/migrations/0007_sync_staff_portal_roles.sql", "utf8"));
      await db.exec(`UPDATE public.school_workspaces SET snapshot='{"staff":[{"id":"staff","systemRole":"subject_teacher","phone":"08099990000"}]}' WHERE school_id='00000000-0000-4000-8000-000000000010'`);
      const result = await db.query<{ school_id: string; user_id: string; role: string }>("SELECT * FROM public.school_portal_accounts ORDER BY school_id");
      expect(result.rows[0]?.role).toBe("subject_teacher"); expect(result.rows[0]?.user_id).toBe("00000000-0000-4000-8000-000000000020"); expect(result.rows[1]?.role).toBe("muallim");
    } finally { await db.close(); }
  }, 20000);
});