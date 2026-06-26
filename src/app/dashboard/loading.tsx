import { Loader2 } from "lucide-react";

export default function DashboardLoading() {
  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center text-muted-foreground">
      <Loader2 className="h-8 w-8 animate-spin text-neon-blue" />
      <div className="mt-3 text-sm">Securing channel…</div>
    </div>
  );
}
