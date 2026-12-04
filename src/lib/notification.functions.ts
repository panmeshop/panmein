import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getNotification = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context as any).supabase.rpc("get_notification");
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return {
      enabled: !!row?.enabled,
      banner: String(row?.banner ?? ""),
      version: Number(row?.version ?? 0),
    };
  });

export const getPanFinderGate = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context as any).supabase.rpc("get_panfinder_gate");
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return {
      enabled: row?.enabled == null ? true : !!row.enabled,
      message: String(row?.message ?? ""),
      version: Number(row?.version ?? 0),
    };
  });

export const getPanFinderVisible = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context as any).supabase.rpc("get_panfinder_visible");
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return {
      visible: row?.visible == null ? true : !!row.visible,
      version: Number(row?.version ?? 0),
    };
  });

export const getApiRoute = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context as any).supabase.rpc("get_api_route");
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return {
      route: String(row?.route ?? "A"),
      version: Number(row?.version ?? 0),
    };
  });

export const getSupportNumber = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context as any).supabase.rpc("get_support_number");
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return {
      number: String(row?.number ?? "+919394723921"),
      version: Number(row?.version ?? 0),
    };
  });

export const getApk = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context as any).supabase.rpc("get_apk");
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return {
      url: String(row?.url ?? ""),
      updatedAt: row?.updated_at ?? null,
    };
  });


