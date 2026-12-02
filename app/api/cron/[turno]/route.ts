import { timingSafeEqual } from "node:crypto";
import { runEvening, runMorning } from "@/lib/push/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/** Many people, one push each: well within Vercel Hobby's limit. */
export const maxDuration = 60;

/** Vercel Cron's own header: "Bearer <CRON_SECRET>". Nobody else may start a round of pushes. */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * The notification rounds (vercel.json › crons, in UTC): "manha" at 8h in São Paulo (Lembrete de
 * estudo, Provas e entregas) and "noite" at 20h (Atividade do grupo).
 */
export async function GET(request: Request, { params }: { params: Promise<{ turno: string }> }) {
  if (!authorized(request)) return Response.json({ error: "nao_autorizado" }, { status: 401 });
  const { turno } = await params;
  if (turno !== "manha" && turno !== "noite") return Response.json({ error: "turno" }, { status: 404 });
  try {
    const admin = createSupabaseAdmin();
    const report = turno === "manha" ? await runMorning(admin) : await runEvening(admin);
    return Response.json(report);
  } catch (error) {
    console.error(`[lanima] cron ${turno}:`, error);
    return Response.json({ error: "falhou" }, { status: 500 });
  }
}
