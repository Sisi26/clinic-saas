"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

export default function LogoutButton() {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      await supabase
        .from("shift_logs")
        .update({ logout_at: new Date().toISOString() })
        .eq("staff_id", user.id)
        .is("logout_at", null);
    }

    await supabase.auth.signOut();
    setLoggingOut(false);
    router.push("/login");
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loggingOut}
      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-50سس0 disabled:opacity-50 text-white text-sm font-medium transition"
    >
      {loggingOut ? "جاري الخروج..." : "تسجيل خروج"}
    </button>
  );
}