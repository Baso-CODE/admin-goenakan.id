import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { mayRevalidate, sameOrigin } from "@/lib/revalidate-security";

const reply = (message: string, status = 200) =>
  NextResponse.json({ message }, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req.headers.get("origin"), process.env.NEXTAUTH_URL, req.url, process.env.NODE_ENV === "production")) {
      return reply("Forbidden origin", 403);
    }
    const session = await getServerSession(authOptions);
    if (!session?.user?.accessToken) return reply("Unauthorized", 401);
    if (!mayRevalidate(session.user)) return reply("Forbidden", 403);
    const clientUrl = process.env.CLIENT_WEB_URL;
    const secret = process.env.REVALIDATE_SECRET;
    if (!clientUrl || !secret) return reply("Revalidation configuration is missing", 500);
    const url = new URL("/api/revalidate/app-settings", clientUrl);
    if (url.username || url.password || !["http:", "https:"].includes(url.protocol) ||
        (process.env.NODE_ENV === "production" && url.protocol !== "https:")) {
      return reply("Revalidation configuration is invalid", 500);
    }
    const response = await fetch(url, {
      method: "POST",
      headers: { "x-revalidate-secret": secret },
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) return reply("Failed to revalidate public cache", 502);
    return reply("Public app settings cache revalidated");
  } catch {
    console.error("Revalidation request failed");
    return reply("Failed to revalidate app settings", 500);
  }
}
