import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { Lead } from "@/lib/leads-data";
import { fetchAllLeads } from "@/lib/api-leads";
import { SesionVencidaError } from "@/lib/auth";

export function useAllLeads() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      setLeads(await fetchAllLeads());
    } catch (error) {
      if (error instanceof SesionVencidaError) return; // la pantalla de login ya se muestra
      console.error(error);
      toast.error(error instanceof Error ? error.message : "Error al cargar los leads.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    // Los leads nuevos (formulario, WhatsApp) aparecen solos cada 30 s.
    const t = window.setInterval(() => reload(true), 30_000);
    return () => window.clearInterval(t);
  }, [reload]);

  return { leads, setLeads, loading, reload };
}
