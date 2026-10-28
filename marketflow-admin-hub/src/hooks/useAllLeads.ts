import { useLeadSync } from "@/hooks/useLeadSync";

export function useAllLeads() {
  const sync = useLeadSync();
  return { ...sync, reload: sync.syncAll };
}
