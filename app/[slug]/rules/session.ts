"use server";

import { cookies } from "next/headers";
import { verifyAdmin } from "@/lib/auth";
import { readerCookie, signReader, lifetime } from "@/lib/reader-session";

export async function unlock(_: string, form: FormData) {
  const password = form.get("password");
  if (typeof password !== "string" || !verifyAdmin(password).ok) return "密码有误或私人阅读尚未配置";
  (await cookies()).set(readerCookie, signReader(Date.now() + lifetime * 1000, password), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/", maxAge: lifetime,
  });
  return "";
}

export async function logout() {
  (await cookies()).delete(readerCookie);
}
