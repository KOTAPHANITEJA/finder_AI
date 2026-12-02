import { makeCheck, StudyError } from "../../../lib/diagnostic.mjs";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request) {
  if (!request.headers.get("content-type")?.includes("application/json"))
    return Response.json({ error: "Send a JSON request." }, { status: 415 });
  let data;
  try {
    const raw = await request.text();
    if (raw.length > 90000)
      return Response.json(
        { error: "Notes exceed the request limit." },
        { status: 413 },
      );
    data = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  try {
    return Response.json(await makeCheck(data));
  } catch (e) {
    if (e instanceof StudyError)
      return Response.json({ error: e.message }, { status: e.status });
    const status = e?.statusCode;
    const message =
      status === 401 || status === 403
        ? "Gemini rejected the server key. Check GOOGLE_GENERATIVE_AI_API_KEY in the project environment settings."
        : status === 429
          ? "The provider rate or billing limit was reached. Check the account quota and retry."
          : "Gemini could not complete the diagnostic. Check the connection or model settings and retry.";
    return Response.json({ error: message }, { status: 503 });
  }
}
