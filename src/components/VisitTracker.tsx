"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { db } from "@/lib/supabase";

/** Contador de visitas próprio: anónimo, sem cookies nem dados pessoais. */
export default function VisitTracker() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path.startsWith("/admin") || navigator.webdriver || /bot|crawl|spider|preview/i.test(navigator.userAgent)) return;
    let visitor = "";
    try {
      visitor = localStorage.getItem("ep-vid") ?? "";
      if (!visitor) { visitor = crypto.randomUUID(); localStorage.setItem("ep-vid", visitor); }
    } catch { return; }
    let referrer: string | null = null;
    try {
      // origem só na primeira página da sessão, e só se vier de outro site
      if (!sessionStorage.getItem("ep-ref")) {
        sessionStorage.setItem("ep-ref", "1");
        const r = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
        if (r && r !== location.hostname.replace(/^www\./, "")) referrer = r;
      }
    } catch {}
    const device = window.matchMedia("(max-width: 767px)").matches ? "telemovel" : "computador";
    db().rpc("track_view", { p_visitor: visitor, p_path: path, p_referrer: referrer, p_device: device }).then(() => {}, () => {});
  }, [path]);
  return null;
}
