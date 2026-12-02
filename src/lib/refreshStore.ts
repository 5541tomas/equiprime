import { db } from "./supabase";

/** Pede à loja para mostrar já as alterações feitas no painel (em vez de esperar até 5 min). */
export async function refreshStore() {
  try {
    const { data } = await db().auth.getSession();
    const token = data.session?.access_token;
    if (!token) return false;
    const r = await fetch("/api/revalidate", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    return r.ok;
  } catch {
    return false;
  }
}
