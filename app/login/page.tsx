"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      setErrorMsg("بيانات الدخول غير صحيحة، تأكدي من البريد وكلمة المرور.");
      setLoading(false);
      return;
    }

    // تسجيل بداية الجلسة/الوردية بدون أي قفل تلقائي وقت انتهاء الدوام
    const { error: shiftError } = await supabase.from("shift_logs").insert({
      staff_id: data.user.id,
      login_at: new Date().toISOString(),
    });

    if (shiftError) {
      console.error("Shift log insert error:", shiftError.message);
    }

    setLoading(false);
    router.push("/admin");
    router.refresh();
  };

  return (
    <div dir="rtl" className="min-h-screen flex items-center justify-center bg-slate-950 text-white p-4">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
      >
        <h1 className="text-xl font-bold text-center">تسجيل دخول الموظفين / الأمن</h1>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-950/60 border border-red-700 text-red-200 text-sm">
            {errorMsg}
          </div>
        )}

        <div>
          <label className="block text-sm mb-1 text-slate-300">البريد الإلكتروني</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="security@clinic.com"
            className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white outline-none focus:border-sky-400"
          />
        </div>

        <div>
          <label className="block text-sm mb-1 text-slate-300">كلمة المرور</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white outline-none focus:border-sky-400"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 font-semibold transition"
        >
          {loading ? "جاري الدخول..." : "تسجيل الدخول"}
        </button>
      </form>
    </div>
  );
}