import type { Intent } from "./leads-data";

export function intentBadgeClass(intent: Intent) {
  switch (intent) {
    case "HOT":
      return "bg-red-500 hover:bg-red-500/90 text-white border-transparent";
    case "WARM":
      return "bg-yellow-400 hover:bg-yellow-400/90 text-yellow-950 border-transparent";
    case "COLD":
      return "bg-green-500 hover:bg-green-500/90 text-white border-transparent";
    case "SIN CLASIFICAR":
      return "bg-muted text-muted-foreground hover:bg-muted border-transparent";
  }
}
