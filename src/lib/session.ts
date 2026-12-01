import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "briefly_session";

export async function getSessionId(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(COOKIE_NAME)?.value;

  if (existing && /^[0-9a-f-]{36}$/i.test(existing)) {
    return existing;
  }

  const sessionId = randomUUID();

  cookieStore.set(COOKIE_NAME, sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });

  return sessionId;
}
