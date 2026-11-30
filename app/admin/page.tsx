"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import LogoutButton from "@/components/LogoutButton";

interface Doctor {
  id: number;
  name: string;
  specialty: string;
  category?: string;
  branch: string;
  fee: number;
  slots: string[];
}

interface Appointment {
  id: number;
  patient_name: string;
  phone: string;
  doctor_name: string;
  specialty: string;
  appointment_time: string;
  status: "pending" | "confirmed";
  created_at?: string;
}

type NavTab = "appointments" | "patients" | "doctors" | "billing" | "analytics" | "settings";

export default function ClinicAdminDashboard() {
  const [darkMode, setDarkMode] = useState<boolean>(true);

  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [staffEmail, setStaffEmail] = useState<string>("");
  const [staffPassword, setStaffPassword] = useState<string>("");
  const [staffName, setStaffName] = useState<string>("موظف العيادة");
  const [loginError, setLoginError] = useState<string>("");
  const [loggingIn, setLoggingIn] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<NavTab>("appointments");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("مدى / Apple Pay");
  const [patientName, setPatientName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "confirmed">("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<string>("Pro Clinic - 799 ر.س/شهرياً");

  const currentDoctor =
    doctors.find((doc) => doc.id === selectedDoctorId) || doctors[0] || null;

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const fetchDoctors = async () => {
    const { data, error } = await supabase
      .from("doctors")
      .select("*")
      .order("id", { ascending: true });

    if (!error && data && data.length > 0) {
      const normalized: Doctor[] = data.map((d) => ({
        ...d,
        slots: Array.isArray(d.slots) && d.slots.length > 0 ? d.slots : ["10:00 ص", "04:00 م"],
      }));
      setDoctors(normalized);
      setSelectedDoctorId((prev) => prev ?? normalized[0].id);
      setSelectedTime((prev) => prev || normalized[0].slots[0]);
    }
  };

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        showToast("error", "خطأ في جلب البيانات: " + error.message);
      } else {
        setAppointments(data || []);
      }
    } catch {
      showToast("error", "تعذر الاتصال بقاعدة البيانات.");
    }
    setLoading(false);
  };

  useEffect(() => {
    let mounted = true;

    const initSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;

      const user = data.session?.user;
      if (user) {
        setIsAuthenticated(true);
        setStaffName(user.email?.split("@")[0] || "موظف العيادة");
        await Promise.all([fetchDoctors(), fetchAppointments()]);
      } else {
        setIsAuthenticated(false);
        setLoading(false);
      }
      setAuthChecking(false);
    };

    initSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        setIsAuthenticated(true);
        setStaffName(session.user.email?.split("@")[0] || "موظف العيادة");
        fetchDoctors();
        fetchAppointments();
      } else {
        setIsAuthenticated(false);
        setAppointments([]);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffEmail.trim() || !staffPassword || loggingIn) return;

    setLoggingIn(true);
    setLoginError("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email: staffEmail.trim(),
      password: staffPassword,
    });

    if (error) {
      setLoginError("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
    } else if (data.user) {
      setIsAuthenticated(true);
      setStaffName(data.user.email?.split("@")[0] || "موظف العيادة");
      setStaffPassword("");
      await Promise.all([fetchDoctors(), fetchAppointments()]);
    }

    setLoggingIn(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsAuthenticated(false);
  };

  const handleDoctorChange = (doctorId: number) => {
    setSelectedDoctorId(doctorId);
    const nextDoc = doctors.find((d) => d.id === doctorId);
    if (nextDoc && nextDoc.slots.length > 0) {
      setSelectedTime(nextDoc.slots[0]);
    }
  };

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentDoctor || !patientName.trim() || !phone.trim() || submitting) return;

    setSubmitting(true);
    const cleanName = patientName.trim();
    const cleanPhone = phone.trim();
    const chosenTime = selectedTime || currentDoctor.slots[0] || "10:00 ص";

    const { data, error } = await supabase
      .from("appointments")
      .insert([
        {
          patient_name: cleanName,
          phone: cleanPhone,
          doctor_name: currentDoctor.name,
          specialty: currentDoctor.specialty,
          appointment_time: chosenTime,
          status: "pending",
        },
      ])
      .select()
      .single();

    if (error) {
      showToast("error", "تعذر حفظ الموعد: " + error.message);
    } else {
      if (data) setAppointments((prev) => [data, ...prev]);
      else await fetchAppointments();
      showToast("success", `تم تسجيل موعد ${cleanName} (${paymentMethod}).`);
      setPatientName("");
      setPhone("");
    }
    setSubmitting(false);
  };

  const handleConfirm = async (id: number) => {
    setActionId(id);
    const { error } = await supabase
      .from("appointments")
      .update({ status: "confirmed" })
      .eq("id", id);

    if (error) showToast("error", error.message);
    else {
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: "confirmed" } : a))
      );
      showToast("success", "تم تأكيد الموعد بنجاح.");
    }
    setActionId(null);
  };

  const handleDelete = async (id: number) => {
    setActionId(id);
    const { error } = await supabase.from("appointments").delete().eq("id", id);

    if (error) showToast("error", error.message);
    else {
      setAppointments((prev) => prev.filter((a) => a.id !== id));
      showToast("success", "تم إلغاء الموعد.");
    }
    setActionId(null);
  };

  const confirmedCount = appointments.filter((a) => a.status === "confirmed").length;
  const pendingCount = appointments.filter((a) => a.status === "pending").length;
  const estimatedRevenue = appointments.reduce((sum, apt) => {
    const doc = doctors.find((d) => d.name === apt.doctor_name);
    return sum + (doc ? doc.fee : 250);
  }, 0);

  const filteredAppointments = appointments.filter((apt) => {
    const matchesStatus = filterStatus === "all" || apt.status === filterStatus;
    const matchesSearch =
      apt.patient_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      apt.phone.includes(searchQuery) ||
      apt.doctor_name.includes(searchQuery);
    return matchesStatus && matchesSearch;
  });

  const uniquePatients = Array.from(
    new Map(
      appointments.map((apt) => [
        apt.phone,
        {
          name: apt.patient_name,
          phone: apt.phone,
          visits: appointments.filter((a) => a.phone === apt.phone).length,
          lastDoctor: apt.doctor_name,
        },
      ])
    ).values()
  );

  const pageBg = darkMode ? "bg-[#09090b] text-zinc-100" : "bg-[#f8fafc] text-slate-900";
  const sidebarBg = darkMode
    ? "bg-[#0e0e11] border-zinc-800/80"
    : "bg-white border-slate-200";
  const cardBg = darkMode
    ? "bg-[#111114] border-zinc-800"
    : "bg-white border-slate-200/90 shadow-xs";
  const subSurface = darkMode
    ? "bg-[#09090b] border-zinc-800 text-white"
    : "bg-slate-50 border-slate-200 text-slate-900";
  const mutedText = darkMode ? "text-zinc-400" : "text-slate-500";
  const headingText = darkMode ? "text-white" : "text-slate-900";

  if (authChecking) {
    return (
      <div dir="rtl" className={`min-h-screen ${pageBg} flex items-center justify-center p-6`}>
        <div className={`text-sm ${mutedText}`}>جاري التحقق من صلاحية الدخول...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div dir="rtl" className={`min-h-screen ${pageBg} flex items-center justify-center p-6 transition-colors`}>
        <div className={`w-full max-w-md ${cardBg} border rounded-3xl p-8 space-y-6`}>
          <div className="flex items-center justify-between">
            <div>
              <h1 className={`text-xl font-bold ${headingText}`}>دخول موظفي العيادة</h1>
              <p className={`text-xs mt-1 ${mutedText}`}>
                سجّلي الدخول بحساب الموظف المسجل في النظام
              </p>
            </div>
            <Link href="/" className="text-xs text-teal-600 font-semibold hover:underline">
              العودة للموقع ←
            </Link>
          </div>

          {loginError && (
            <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 text-xs font-semibold">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className={`block text-xs mb-1 ${mutedText}`}>البريد الإلكتروني</label>
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="staff@clinic.sa"
                className={`w-full rounded-xl border px-4 py-3 text-sm ${subSurface}`}
              />
            </div>

            <div>
              <label className={`block text-xs mb-1 ${mutedText}`}>كلمة المرور</label>
              <input
                type="password"
                required
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full rounded-xl border px-4 py-3 text-sm ${subSurface}`}
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-sm cursor-pointer transition"
            >
              {loggingIn ? "جاري التحقق..." : "تسجيل الدخول"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className={`min-h-screen ${pageBg} flex transition-colors duration-200`}>
      <aside className={`hidden lg:flex w-72 flex-col justify-between ${sidebarBg} border-l p-5 transition-colors`}>
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center font-black text-white text-lg">
                C
              </div>
              <div>
                <div className={`font-bold text-base ${headingText}`}>ClinicaOS</div>
                <div className={`text-[11px] ${mutedText}`}>لوحة إدارة العيادة</div>
              </div>
            </div>
            <LogoutButton />
          </div>

          <div className="space-y-1">
            {(
              [
                ["appointments", "المواعيد والاستقبال"],
                ["patients", "ملفات المرضى"],
                ["doctors", "الأطباء والعيادات"],
                ["billing", "الفواتير وطرق الدفع"],
                ["analytics", "التقارير والإيرادات"],
                ["settings", "إعدادات العيادة"],
              ] as [NavTab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm text-right transition cursor-pointer ${
                  activeTab === key
                    ? darkMode
                      ? "bg-zinc-800/90 text-white font-semibold border border-zinc-700/70"
                      : "bg-teal-50 text-teal-800 font-bold border border-teal-200"
                    : darkMode
                    ? "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={`p-3.5 rounded-2xl border space-y-2.5 ${subSurface}`}>
          <div className={`text-xs font-semibold ${headingText}`}>{staffName}</div>
          <Link
            href="/"
            className="block text-center w-full py-2 rounded-xl bg-teal-600/15 text-teal-600 border border-teal-600/30 text-xs font-bold"
          >
            فتح موقع المريض العام ↗
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className={`w-full py-2 rounded-xl border text-xs cursor-pointer ${
              darkMode
                ? "bg-zinc-900 text-zinc-400 border-zinc-800"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
            }`}
          >
            تسجيل الخروج
          </button>
        </div>
      </aside>

      <main className="flex-1 p-5 md:p-8 max-w-6xl mx-auto w-full space-y-6">
        <header
          className={`flex flex-wrap items-center justify-between gap-4 border-b pb-5 ${
            darkMode ? "border-zinc-800" : "border-slate-200"
          }`}
        >
          <div>
            <h1 className={`text-2xl font-bold ${headingText}`}>
              لوحة تحكم الاستقبال والإدارة
            </h1>
            <p className={`text-xs mt-1 ${mutedText}`}>
              أي حجز يتم من صفحة المريض يظهر هنا فوراً
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                darkMode
                  ? "bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-amber-300"
                  : "bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-2xs"
              }`}
            >
              {darkMode ? "☀️ الوضع الفاتح" : "🌙 الوضع الداكن"}
            </button>

            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition"
            >
              زيارة موقع العيادة ↗
            </Link>

            <button
              type="button"
              onClick={() => {
                fetchDoctors();
                fetchAppointments();
              }}
              className={`px-3.5 py-2 rounded-xl border text-xs cursor-pointer ${
                darkMode
                  ? "bg-[#141418] border-zinc-800 text-zinc-300"
                  : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              تحديث ↻
            </button>
          </div>
        </header>

        {toast && (
          <div
            className={`px-4 py-3 rounded-xl border text-sm ${
              darkMode
                ? "bg-emerald-950/60 border-emerald-700/60 text-emerald-200"
                : "bg-teal-50 border-teal-300 text-teal-800"
            }`}
          >
            {toast.text}
          </div>
        )}

        {activeTab === "appointments" && (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className={`${cardBg} border rounded-2xl p-5`}>
                <div className={`text-xs ${mutedText}`}>إجمالي المواعيد</div>
                <div className={`text-3xl font-bold mt-1 ${headingText}`}>
                  {appointments.length}
                </div>
              </div>
              <div className={`${cardBg} border rounded-2xl p-5`}>
                <div className={`text-xs ${mutedText}`}>مواعيد مؤكدة</div>
                <div className="text-3xl font-bold text-teal-600 mt-1">
                  {confirmedCount}
                </div>
              </div>
              <div className={`${cardBg} border rounded-2xl p-5`}>
                <div className={`text-xs ${mutedText}`}>بانتظار التأكيد</div>
                <div className="text-3xl font-bold text-amber-500 mt-1">
                  {pendingCount}
                </div>
              </div>
              <div className={`${cardBg} border rounded-2xl p-5`}>
                <div className={`text-xs ${mutedText}`}>الإيرادات المتوقعة</div>
                <div className={`text-3xl font-bold mt-1 ${headingText}`}>
                  {estimatedRevenue.toLocaleString()}{" "}
                  <span className={`text-xs ${mutedText}`}>ر.س</span>
                </div>
              </div>
            </section>

            {currentDoctor && (
              <section className={`${cardBg} border rounded-2xl p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className={`font-bold text-sm ${headingText}`}>
                    إضافة حجز سريع من الاستقبال
                  </h2>
                  <span className="text-xs text-teal-600 font-semibold">
                    {currentDoctor.name} • {currentDoctor.fee} ر.س
                  </span>
                </div>

                <form onSubmit={handleBooking} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <select
                    value={currentDoctor.id}
                    onChange={(e) => handleDoctorChange(Number(e.target.value))}
                    className={`rounded-xl border px-3 py-2.5 text-xs ${subSurface}`}
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                    className={`rounded-xl border px-3 py-2.5 text-xs ${subSurface}`}
                  >
                    {currentDoctor.slots.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="اسم المريض"
                    className={`rounded-xl border px-3 py-2.5 text-xs ${subSurface}`}
                  />

                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="05xxxxxxxx"
                    className={`rounded-xl border px-3 py-2.5 text-xs ${subSurface}`}
                  />

                  <button
                    type="submit"
                    disabled={submitting}
                    className="py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs cursor-pointer transition"
                  >
                    {submitting ? "جاري الحفظ..." : "+ إضافة موعد"}
                  </button>
                </form>
              </section>
            )}

            <section className={`${cardBg} border rounded-2xl overflow-hidden`}>
              <div
                className={`p-5 border-b flex flex-wrap items-center justify-between gap-3 ${
                  darkMode ? "border-zinc-800" : "border-slate-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <h2 className={`font-bold ${headingText}`}>سجل المواعيد الواردة</h2>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="بحث بالاسم أو الجوال..."
                    className={`rounded-xl border px-3 py-1.5 text-xs ${subSurface}`}
                  />
                </div>
                <div className={`flex gap-1.5 p-1 rounded-xl border text-xs ${subSurface}`}>
                  {(["all", "pending", "confirmed"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFilterStatus(st)}
                      className={`px-3 py-1 rounded-lg cursor-pointer ${
                        filterStatus === st
                          ? darkMode
                            ? "bg-zinc-800 text-white font-semibold"
                            : "bg-teal-600 text-white font-bold"
                          : mutedText
                      }`}
                    >
                      {st === "all" ? "الكل" : st === "pending" ? "بالانتظار" : "مؤكد"}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className={`p-8 text-center text-sm ${mutedText}`}>جاري التحميل...</div>
              ) : filteredAppointments.length === 0 ? (
                <div className={`p-8 text-center text-sm ${mutedText}`}>
                  لا توجد مواعيد حالياً.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead
                      className={`text-xs border-b ${
                        darkMode
                          ? "bg-[#09090b] text-zinc-400 border-zinc-800"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      <tr>
                        <th className="py-3 px-5">المريض</th>
                        <th className="py-3 px-5">الجوال</th>
                        <th className="py-3 px-5">الطبيب</th>
                        <th className="py-3 px-5">الوقت</th>
                        <th className="py-3 px-5">الحالة</th>
                        <th className="py-3 px-5 text-left">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody
                      className={`divide-y ${
                        darkMode ? "divide-zinc-800/70" : "divide-slate-100"
                      }`}
                    >
                      {filteredAppointments.map((apt) => {
                        const isConfirmed = apt.status === "confirmed";
                        const busy = actionId === apt.id;
                        return (
                          <tr
                            key={apt.id}
                            className={darkMode ? "hover:bg-zinc-900/50" : "hover:bg-slate-50"}
                          >
                            <td className={`py-3.5 px-5 font-semibold ${headingText}`}>
                              {apt.patient_name}
                            </td>
                            <td className={`py-3.5 px-5 font-mono text-xs ${mutedText}`}>
                              {apt.phone}
                            </td>
                            <td className="py-3.5 px-5">
                              <div className={headingText}>{apt.doctor_name}</div>
                              <div className={`text-xs ${mutedText}`}>{apt.specialty}</div>
                            </td>
                            <td className="py-3.5 px-5 text-teal-600 font-semibold">
                              {apt.appointment_time}
                            </td>
                            <td className="py-3.5 px-5">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs border font-medium ${
                                  isConfirmed
                                    ? "bg-teal-500/10 text-teal-600 border-teal-500/30"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                }`}
                              >
                                {isConfirmed ? "مؤكد" : "بانتظار التأكيد"}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-left space-x-2 space-x-reverse">
                              {!isConfirmed && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleConfirm(apt.id)}
                                  className="px-3 py-1 rounded-lg bg-teal-600/15 text-teal-600 border border-teal-600/30 text-xs font-bold cursor-pointer"
                                >
                                  تأكيد
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDelete(apt.id)}
                                className="px-3 py-1 rounded-lg bg-rose-500/10 text-rose-600 border border-rose-500/30 text-xs font-bold cursor-pointer"
                              >
                                حذف
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === "patients" && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {uniquePatients.map((p) => (
              <div key={p.phone} className={`p-5 rounded-2xl border space-y-1 ${cardBg}`}>
                <div className={`font-bold ${headingText}`}>{p.name}</div>
                <div className={`text-xs font-mono ${mutedText}`}>{p.phone}</div>
                <div className="text-xs text-teal-600 font-semibold">
                  الزيارات: {p.visits} • {p.lastDoctor}
                </div>
              </div>
            ))}
          </section>
        )}

        {activeTab === "doctors" && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {doctors.map((doc) => (
              <div key={doc.id} className={`p-5 rounded-2xl border space-y-2 ${cardBg}`}>
                <div className={`font-bold ${headingText}`}>{doc.name}</div>
                <div className={`text-xs ${mutedText}`}>{doc.specialty}</div>
                <div className="text-xs text-teal-600 font-semibold">
                  {doc.fee} ر.س • {doc.branch}
                </div>
              </div>
            ))}
          </section>
        )}

        {activeTab === "billing" && (
          <section className={`border rounded-2xl p-6 space-y-4 ${cardBg}`}>
            <h2 className={`font-bold ${headingText}`}>باقات اشتراك العيادة</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                "Starter - 399 ر.س/شهرياً",
                "Pro Clinic - 799 ر.س/شهرياً",
                "Enterprise - 1,499 ر.س/شهرياً",
              ].map((plan) => (
                <button
                  key={plan}
                  type="button"
                  onClick={() => setSelectedPlan(plan)}
                  className={`p-5 rounded-2xl border text-right cursor-pointer ${
                    selectedPlan === plan
                      ? "bg-teal-500/10 border-teal-500 font-bold"
                      : subSurface
                  }`}
                >
                  <div className="text-sm">{plan}</div>
                </button>
              ))}
            </div>
          </section>
        )}

        {activeTab === "analytics" && (
          <section className={`border rounded-2xl p-6 ${cardBg}`}>
            <div className={`text-sm ${mutedText}`}>إجمالي الإيرادات المتوقعة</div>
            <div className="text-3xl font-bold text-teal-600 mt-2">
              {estimatedRevenue.toLocaleString()} ر.س
            </div>
          </section>
        )}

        {activeTab === "settings" && (
          <section className={`border rounded-2xl p-6 space-y-3 max-w-lg ${cardBg}`}>
            <h2 className={`font-bold ${headingText}`}>إعدادات العيادة</h2>
            <p className={`text-xs ${mutedText}`}>
              مجمع عيادات النخبة التخصصي — متصل بـ Supabase
            </p>
          </section>
        )}
      </main>
    </div>
  );
}