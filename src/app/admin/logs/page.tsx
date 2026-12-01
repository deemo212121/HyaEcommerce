import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Activity log" };

type Log = {
  id: number;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  actor_id: string | null;
};

export default async function LogsPage({ searchParams }: PageProps<"/admin/logs">) {
  const sp = await searchParams;
  const sleeping = sp.sleeping === "1";
  const supabase = await createClient();
  const { data } = await supabase
    .from(sleeping ? "admin_activity_logs_sleeping" : "admin_activity_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200)
    .returns<Log[]>();
  const logs = data ?? [];
  const actorIds = [...new Set(logs.map((l) => l.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length
    ? await supabase.from("profiles").select("id, email, first_name").in("id", actorIds)
    : { data: [] };
  const actorName = (id: string | null) => {
    const a = actors?.find((x) => x.id === id);
    return a?.first_name || a?.email || "system";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Audit</p>
          <h1 className="font-display text-3xl">{sleeping ? "Sleeping activity (older than 7 days)" : "Activity log · last 7 days"}</h1>
        </div>
        <Link href={sleeping ? "/admin/logs" : "/admin/logs?sleeping=1"} className="btn-ghost">
          {sleeping ? "← Recent activity" : "☾ Sleeping history"}
        </Link>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[700px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-5 py-3">When</th>
              <th className="px-3 py-3">Who</th>
              <th className="px-3 py-3">Action</th>
              <th className="px-5 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap px-5 py-2.5 text-muted">{formatDate(l.created_at, true)}</td>
                <td className="px-3 py-2.5">{actorName(l.actor_id)}</td>
                <td className="px-3 py-2.5">
                  <span className="rounded bg-cream px-1.5 py-0.5 font-mono text-xs">{l.action}</span>
                  {l.entity === "order" && l.entity_id && (
                    <Link href={`/admin/orders/${l.entity_id}`} className="ml-2 text-xs text-rose-deep hover:underline">order →</Link>
                  )}
                  {l.entity === "product" && l.entity_id && (
                    <Link href={`/admin/products/${l.entity_id}`} className="ml-2 text-xs text-rose-deep hover:underline">product →</Link>
                  )}
                </td>
                <td className="max-w-md truncate px-5 py-2.5 font-mono text-xs text-muted">
                  {Object.keys(l.details ?? {}).length ? JSON.stringify(l.details) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 && <p className="p-8 text-center text-muted">No activity.</p>}
      </div>
    </div>
  );
}
