import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const voices = new Set(["nigerian-male", "kenyan-male", "south-african-male"]);
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 4;
const requests = new Map<string, number[]>();
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const USED_COOKIE = "copiwrite_tts_used";

function validUseCookie(value: string, secret: string) {
  const expected = createHmac("sha256", secret).update(USED_COOKIE).digest();
  let provided: Buffer;
  try {
    provided = Buffer.from(value, "hex");
  } catch {
    return false;
  }
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

function limited(ip: string) {
  const now = Date.now();
  const recent = (requests.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  recent.push(now);
  requests.set(ip, recent);
  return recent.length > MAX_REQUESTS;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ message: "Request origin is not allowed." }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ message: "Send text as JSON." }, { status: 415 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) {
    return NextResponse.json({ message: "You have reached the demo limit. Please try again in 10 minutes." }, { status: 429 });
  }

  const apiKey = process.env.TTS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ message: "Voice generation is being set up. Please try again later." }, { status: 503 });
  }
  const previousUse = request.cookies.get(USED_COOKIE)?.value;
  if (previousUse && validUseCookie(previousUse, apiKey)) {
    return NextResponse.json(
      { message: "Your free voice sample has been used. Get the full Blueprint to create more." },
      { status: 402 },
    );
  }

  const payload = await request.json().catch(() => null);
  const input = typeof payload?.input === "string" ? payload.input.trim() : "";
  const voice = typeof payload?.voice === "string" ? payload.voice : "nigerian-male";
  const speed = typeof payload?.speed === "number" ? payload.speed : 1;
  if (!input || input.length > 500 || !voices.has(voice) || speed < 0 || speed > 2) {
    return NextResponse.json({ message: "Enter up to 500 characters and choose a supported voice." }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch("https://tts.copiwrite.com/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ input, voice, speed, response_format: "mp3" }),
      cache: "no-store",
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    return NextResponse.json({ message: "Voice generation timed out. Please try again." }, { status: 504 });
  }

  if (!upstream.ok) {
    console.error("TTS provider returned HTTP", upstream.status);
    return NextResponse.json({ message: "Voice generation failed. Please try again." }, { status: 502 });
  }
  const audio = await upstream.arrayBuffer();
  if (!audio.byteLength || audio.byteLength > MAX_AUDIO_BYTES) {
    return NextResponse.json({ message: "The generated audio could not be processed." }, { status: 502 });
  }
  const response = new Response(audio, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(audio.byteLength),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
  const usedToken = createHmac("sha256", apiKey).update(USED_COOKIE).digest("hex");
  response.headers.append(
    "Set-Cookie",
    `${USED_COOKIE}=${usedToken}; Path=/api/tts; Max-Age=31536000; HttpOnly; SameSite=Lax${request.nextUrl.protocol === "https:" ? "; Secure" : ""}`,
  );
  return response;
}
