import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";

/** Atualiza já as páginas da loja depois de uma alteração no painel (só administradores). */
export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ ok: false }, { status: 401 });
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: isAdmin } = await sb.rpc("is_admin");
  if (!isAdmin) return Response.json({ ok: false }, { status: 403 });
  revalidatePath("/", "layout"); // todas as páginas (produto, listagens, início, pesquisa)
  return Response.json({ ok: true });
}
