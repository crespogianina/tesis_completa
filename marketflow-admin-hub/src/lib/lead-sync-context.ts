import type { PanelChange, StreamStatus } from "@/lib/panel-events";
import { createContext, type Dispatch, type SetStateAction } from "react";
import type { Lead } from "@/lib/leads-data";

export type SyncHandler = () => Promise<unknown>;
export interface LeadSyncContextValue {
  leads: Lead[];
  loading: boolean;
  refreshing: boolean;
  online: boolean;
  error: Error | null;
  lastSyncedAt: number;
  newLeadIds: ReadonlySet<string>;
  markSeen: (id?: string) => void;
  setLeads: Dispatch<SetStateAction<Lead[]>>;
  syncAll: () => Promise<boolean>;
  invalidateLeads: () => Promise<void>;
  streamStatus: StreamStatus;
  register: (handler: SyncHandler, matches?: (change: PanelChange) => boolean) => () => void;
}
export const LeadSyncContext = createContext<LeadSyncContextValue | null>(null);
