"use client";

import { useActionState } from "react";
import { unlock } from "./session";

export default function Login() {
  const [error, action, pending] = useActionState(unlock, "");
  return <form action={action} className="mt-6">
    <label htmlFor="password" className="block text-sm mb-2">管理员密码</label>
    <div className="flex gap-2">
      <input id="password" type="password" name="password" autoComplete="current-password"
        required className="border border-[#cfc2ad] rounded-md px-3 min-w-0 flex-1 bg-white text-[#30261e]" />
      <button disabled={pending} className="bg-[#963510] text-white rounded-md py-3 px-4">
        {pending ? "验证中…" : "登录阅读"}
      </button>
    </div>
    {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
  </form>;
}
