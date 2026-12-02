export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    { live: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
