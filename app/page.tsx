"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";

interface Doctor {
  id: number;
  name: string;
  specialty: string;
  category: "derma" | "dental" | "cosmetic" | string;
  experience: string;
  rating: string;
  branch: string;
  fee: number;
  image: string;
  slots: string[];
}

interface ServiceItem {
  id: number;
  title: string;
  description: string;
  tag: string;
  sort_order: number;
}

interface ClinicSettings {
  clinic_name_ar: string;
  clinic_name_en: string;
  promo_text: string;
  promo_code: string;
  hero_badge: string;
  hero_title: string;
  hero_subtitle: string;
  hero_image: string;
  footer_desc: string;
  branch_1: string;
  branch_2: string;
  working_hours: string;
  unified_phone: string;
  whatsapp_url: string;
}

const DEFAULT_SETTINGS: ClinicSettings = {
  clinic_name_ar: "عيادات النخبة",
  clinic_name_en: "ELITE MEDICAL CLINICS",
  promo_text: "خصم 25% على باقات الليزر والهيدرافيشل عند الحجز الإلكتروني",
  promo_code: "ELITE25",
  hero_badge: "رعاية طبية وتجميلية بمعايير عالمية",
  hero_title: "جمالك وصحتك بأيدي نخبة الاستشاريين وأحدث التقنيات",
  hero_subtitle:
    "نوفر لك تجربة طبية متكاملة في الجلدية والليزر، طب وتجميل الأسنان، والعناية بالبشرة مع إمكانية الحجز الفوري واختيار طبيبك المفضل في ثوانٍ.",
  hero_image:
    "https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=1200&q=80",
  footer_desc:
    "وجهتك الأولى للرعاية الطبية والتجميلية بأعلى معايير الجودة والخصوصية.",
  branch_1: "فرع التحلية — طريق الأمير محمد بن عبدالعزيز",
  branch_2: "فرع العليا — طريق الملك فهد",
  working_hours: "السبت - الخميس: 9:00 صباحاً حتى 10:00 مساءً",
  unified_phone: "920000000",
  whatsapp_url: "https://wa.me/966500000000",
};

export default function ClinicPublicWebsite() {
  const [settings, setSettings] = useState<ClinicSettings>(DEFAULT_SETTINGS);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loadingServices, setLoadingServices] = useState<boolean>(true);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<
    "all" | "derma" | "dental" | "cosmetic"
  >("all");
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("مدى / Apple Pay");
  const [patientName, setPatientName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [receipt, setReceipt] = useState<{
    patientName: string;
    doctorName: string;
    specialty: string;
    time: string;
    fee: number;
  } | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      const { data, error } = await supabase
        .from("clinic_settings")
        .select("*")
        .eq("id", 1)
        .single();

      if (!error && data) {
        setSettings({ ...DEFAULT_SETTINGS, ...data });
      }
    };

    const loadServices = async () => {
      setLoadingServices(true);
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true });

      if (!error && data) {
        setServices(data);
      }
      setLoadingServices(false);
    };

    const loadDoctors = async () => {
      setLoadingDoctors(true);
      const { data, error } = await supabase
        .from("doctors")
        .select("*")
        .order("id", { ascending: true });

      if (!error && data && data.length > 0) {
        const normalized: Doctor[] = data.map((d) => ({
          ...d,
          slots:
            Array.isArray(d.slots) && d.slots.length > 0
              ? d.slots
              : ["10:00 ص", "04:00 م"],
        }));
        setDoctors(normalized);
        setSelectedDoctorId(normalized[0].id);
        setSelectedTime(normalized[0].slots[0]);
      }
      setLoadingDoctors(false);
    };

    loadSettings();
    loadServices();
    loadDoctors();
  }, []);

  const currentDoctor =
    doctors.find((doc) => doc.id === selectedDoctorId) || doctors[0] || null;

  const filteredDoctors =
    selectedCategory === "all"
      ? doctors
      : doctors.filter((doc) => doc.category === selectedCategory);

  const handleSelectDoctorAndScroll = (doc: Doctor) => {
    setSelectedDoctorId(doc.id);
    setSelectedTime(doc.slots[0] || "");
    const bookingSection = document.getElementById("booking-section");
    if (bookingSection) {
      bookingSection.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentDoctor || !patientName.trim() || !phone.trim() || submitting) return;

    setSubmitting(true);
    setErrorMsg("");

    const cleanName = patientName.trim();
    const cleanPhone = phone.trim();
    const chosenTime = selectedTime || currentDoctor.slots[0] || "10:00 ص";

    const { error } = await supabase.from("appointments").insert([
      {
        patient_name: cleanName,
        phone: cleanPhone,
        doctor_name: currentDoctor.name,
        specialty: currentDoctor.specialty,
        appointment_time: chosenTime,
        status: "pending",
      },
    ]);

    if (error) {
      setErrorMsg("تعذر إتمام الحجز حالياً: " + error.message);
    } else {
      setReceipt({
        patientName: cleanName,
        doctorName: currentDoctor.name,
        specialty: currentDoctor.specialty,
        time: chosenTime,
        fee: currentDoctor.fee,
      });
      setPatientName("");
      setPhone("");
    }

    setSubmitting(false);
  };

  const firstLetter =
    (settings.clinic_name_en || settings.clinic_name_ar || "C")
      .trim()
      .charAt(0)
      .toUpperCase() || "C";

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#f8fafc] text-slate-800 selection:bg-teal-500 selection:text-white"
    >
      {/* شريط العروض العلوي */}
      <div className="bg-teal-700 text-white text-xs py-2.5 px-4 text-center font-medium">
        <span>{settings.promo_text} • كود العرض: </span>
        <span className="bg-white/15 px-2.5 py-0.5 rounded-full font-bold mx-1">
          {settings.promo_code}
        </span>
      </div>

      {/* شريط التنقل الرئيسي */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-teal-600 flex items-center justify-center font-black text-white text-xl shadow-md shadow-teal-600/20">
              {firstLetter}
            </div>
            <div>
              <div className="font-extrabold text-slate-900 text-lg tracking-tight">
                {settings.clinic_name_ar}
              </div>
              <div className="text-[11px] text-teal-600 font-semibold">
                {settings.clinic_name_en}
              </div>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#hero" className="text-teal-700 font-bold">
              الرئيسية
            </a>
            <a href="#services" className="hover:text-teal-700 transition">
              الخدمات والأقسام
            </a>
            <a href="#doctors" className="hover:text-teal-700 transition">
              الأطباء
            </a>
            <a href="#booking-section" className="hover:text-teal-700 transition">
              حجز موعد
            </a>
            <a href="#branches" className="hover:text-teal-700 transition">
              الفروع وتواصل معنا
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href="#booking-section"
              className="px-5 py-2.5 rounded-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm transition shadow-sm"
            >
              احجز الآن
            </a>
            <Link
              href="/admin"
              className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition"
            >
              بوابة الموظفين
            </Link>
          </div>
        </div>
      </header>

      {/* القسم الرئيسي */}
      <section id="hero" className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-14 md:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-teal-600"></span>
              {settings.hero_badge}
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 leading-[1.2]">
              {settings.hero_title}
            </h1>

            <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-xl">
              {settings.hero_subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#booking-section"
                className="px-7 py-3.5 rounded-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm transition shadow-md shadow-teal-600/20"
              >
                احجز موعدك الآن
              </a>
              <a
                href="#doctors"
                className="px-7 py-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-semibold text-sm transition"
              >
                تعرّف على الأطباء
              </a>
              <a
                href="#branches"
                className="px-6 py-3.5 rounded-full bg-white hover:bg-teal-50 text-teal-700 border border-teal-200 font-semibold text-sm transition"
              >
                الفروع ↗
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-100 max-w-lg">
              <div>
                <div className="text-2xl font-extrabold text-slate-900">
                  +{doctors.length || 3}
                </div>
                <div className="text-xs text-slate-500">أطباء واستشاريون</div>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-teal-600">+40,000</div>
                <div className="text-xs text-slate-500">مراجع سعيد</div>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-slate-900">4.9/5</div>
                <div className="text-xs text-slate-500">تقييم المراجعين</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="relative rounded-3xl overflow-hidden border border-slate-200 shadow-lg group">
              <img
                src={settings.hero_image}
                alt={settings.clinic_name_ar}
                className="w-full h-[380px] sm:h-[450px] object-cover group-hover:scale-105 transition duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/15 to-transparent" />

              <div className="absolute bottom-5 right-5 left-5 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-md">
                <div>
                  <div className="text-xs text-teal-700 font-bold">حجز إلكتروني فوري</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    جلدية • أسنان • ليزر • تجميل
                  </div>
                </div>
                <a
                  href="#booking-section"
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition"
                >
                  اختر موعدك ←
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* قسم الخدمات */}
      <section
        id="services"
        className="max-w-7xl mx-auto px-5 md:px-8 py-16 md:py-20 space-y-10"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-teal-700">أقسامنا الطبية</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              خدمات طبية وتجميلية متكاملة
            </h2>
          </div>
          <p className="text-sm text-slate-600 max-w-md">
            نستخدم أحدث الأجهزة المعتمدة عالمياً لضمان أعلى درجات الأمان والدقة في كل جلسة.
          </p>
        </div>

        {loadingServices ? (
          <div className="py-10 text-center text-sm text-slate-500">
            جاري تحميل الخدمات والأقسام من قاعدة البيانات...
          </div>
        ) : services.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            لا توجد خدمات مضافة حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {services.map((srv) => (
              <div
                key={srv.id}
                className="group bg-white hover:border-teal-400 border border-slate-200/90 rounded-3xl p-6 transition duration-300 flex flex-col justify-between space-y-6 shadow-xs hover:shadow-md"
              >
                <div className="space-y-3">
                  <span className="inline-block text-[11px] font-bold px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                    {srv.tag}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-teal-700 transition">
                    {srv.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {srv.description}
                  </p>
                </div>
                <a
                  href="#booking-section"
                  className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 group-hover:translate-x-[-4px] transition"
                >
                  احجز استشارة في القسم ←
                </a>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* قسم الأطباء */}
      <section
        id="doctors"
        className="bg-white border-y border-slate-200/80 py-16 md:py-20"
      >
        <div className="max-w-7xl mx-auto px-5 md:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-teal-700">فريقنا الطبي</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                نخبة الأطباء والاستشاريين
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["all", "جميع التخصصات"],
                  ["derma", "الجلدية والليزر"],
                  ["dental", "الأسنان"],
                  ["cosmetic", "التجميل"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedCategory(key)}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                    selectedCategory === key
                      ? "bg-teal-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loadingDoctors ? (
            <div className="py-12 text-center text-sm text-slate-500">
              جاري تحميل قائمة الأطباء من قاعدة البيانات...
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              لا يوجد أطباء في هذا القسم حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {filteredDoctors.map((doc) => (
                <div
                  key={doc.id}
                  className="bg-[#f8fafc] border border-slate-200/90 rounded-3xl overflow-hidden group hover:border-teal-400 hover:shadow-md transition"
                >
                  <div className="relative h-64 overflow-hidden bg-slate-200">
                    <img
                      src={doc.image}
                      alt={doc.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-white/95 backdrop-blur text-xs font-bold text-amber-600 shadow-xs">
                      ★ {doc.rating}
                    </div>
                    <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-teal-600 text-white text-xs font-bold shadow-xs">
                      {doc.branch}
                    </div>
                  </div>

                  <div className="p-6 bg-white space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{doc.name}</h3>
                      <p className="text-xs text-teal-700 font-semibold mt-0.5">
                        {doc.specialty}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">{doc.experience}</p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <div>
                        <span className="text-xs text-slate-500">الكشف: </span>
                        <span className="font-bold text-slate-900">{doc.fee} ر.س</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectDoctorAndScroll(doc)}
                        className="px-4 py-2 rounded-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition cursor-pointer"
                      >
                        احجز مع الطبيب
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* قسم الحجز الإلكتروني المباشر */}
      <section
        id="booking-section"
        className="max-w-6xl mx-auto px-5 md:px-8 py-16 md:py-24 space-y-8"
      >
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-bold text-teal-700">الحجز الإلكتروني</span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900">
            احجز موعدك الآن بكل سهولة
          </h2>
          <p className="text-sm text-slate-600">
            اختر الطبيب والوقت المناسب لك وسيصلك تأكيد الحجز مباشرة من الاستقبال.
          </p>
        </div>

        {receipt && (
          <div className="bg-teal-50 border border-teal-300 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-teal-800 font-bold text-base">
                تم تسجيل طلب حجزك بنجاح يا {receipt.patientName} ✓
              </div>
              <p className="text-xs sm:text-sm text-slate-700">
                الطبيب:{" "}
                <span className="font-bold text-slate-900">{receipt.doctorName}</span> •
                الموعد: <span className="font-bold text-teal-700">{receipt.time}</span> •
                الرسوم: {receipt.fee} ر.س
              </p>
            </div>
            <Link
              href="/admin"
              className="px-5 py-2.5 rounded-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs whitespace-nowrap text-center transition"
            >
              معاينة في لوحة الاستقبال ↗
            </Link>
          </div>
        )}

        {errorMsg && (
          <div className="bg-rose-50 border border-rose-300 text-rose-800 px-4 py-3 rounded-2xl text-sm">
            {errorMsg}
          </div>
        )}

        {currentDoctor ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 shadow-xs">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-900">
                  1. اختر الطبيب
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {doctors.map((doc) => {
                    const active = doc.id === currentDoctor.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => {
                          setSelectedDoctorId(doc.id);
                          setSelectedTime(doc.slots[0] || "");
                        }}
                        className={`p-4 rounded-2xl border text-right transition cursor-pointer ${
                          active
                            ? "bg-teal-50 border-teal-600 text-slate-900"
                            : "bg-[#f8fafc] border-slate-200 text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <div className="font-bold text-sm">{doc.name}</div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {doc.specialty}
                        </div>
                        <div className="text-xs font-bold text-teal-700 mt-2">
                          {doc.fee} ر.س
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-900">
                  2. اختر الوقت المتاح ({currentDoctor.name})
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {currentDoctor.slots.map((slot) => {
                    const selected = slot === selectedTime;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedTime(slot)}
                        className={`py-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          selected
                            ? "bg-teal-600 text-white border-teal-600 shadow-xs"
                            : "bg-[#f8fafc] text-slate-700 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleBooking}
              className="lg:col-span-5 space-y-4 bg-[#f8fafc] border border-slate-200/90 rounded-2xl p-6"
            >
              <h3 className="font-bold text-slate-900 text-base">3. بيانات المراجع</h3>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="مثال: سارة عبدالله"
                  className="w-full rounded-xl bg-white border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  رقم الجوال
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="05xxxxxxxx"
                  className="w-full rounded-xl bg-white border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  طريقة الدفع المفضلة
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full rounded-xl bg-white border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                >
                  <option value="مدى / Apple Pay">مدى / Apple Pay</option>
                  <option value="بطاقة ائتمانية">بطاقة ائتمانية</option>
                  <option value="الدفع عند الوصول للعيادة">
                    الدفع عند الوصول للعيادة
                  </option>
                  <option value="تأمين طبي">تأمين طبي</option>
                </select>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm">
                <span className="text-slate-600 font-medium">رسوم الكشف:</span>
                <span className="font-extrabold text-teal-700 text-base">
                  {currentDoctor.fee} ر.س
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-full bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-extrabold text-sm transition cursor-pointer shadow-sm"
              >
                {submitting ? "جاري تأكيد الحجز..." : "تأكيد حجز الموعد"}
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center text-sm text-slate-500">
            جاري تجهيز نموذج الحجز...
          </div>
        )}
      </section>

      {/* قسم الفروع والتذييل */}
      <footer id="branches" className="bg-white border-t border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-5 md:px-8 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div className="space-y-3">
            <div className="font-extrabold text-slate-900 text-lg">
              {settings.clinic_name_ar}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {settings.footer_desc}
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-bold text-slate-900">فروعنا</div>
            {settings.branch_1 && (
              <p className="text-xs text-slate-600">• {settings.branch_1}</p>
            )}
            {settings.branch_2 && (
              <p className="text-xs text-slate-600">• {settings.branch_2}</p>
            )}
          </div>
          <div className="space-y-2">
            <div className="font-bold text-slate-900">ساعات العمل والتواصل</div>
            <p className="text-xs text-slate-600">{settings.working_hours}</p>
            <p className="text-xs text-teal-700 font-bold">
              الرقم الموحد: {settings.unified_phone}
            </p>
          </div>
        </div>
      </footer>

      {/* أزرار تواصل سريعة عائمة */}
      <div className="fixed bottom-6 left-6 z-50 flex flex-col gap-3">
        <a
          href={settings.whatsapp_url}
          target="_blank"
          rel="noreferrer"
          title="تواصل واتساب"
          className="w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center justify-center shadow-lg transition"
        >
          WA
        </a>
        <a
          href={`tel:${settings.unified_phone}`}
          title="اتصال مباشر"
          className="w-12 h-12 rounded-full bg-teal-600 hover:bg-teal-700 text-white font-black flex items-center justify-center shadow-lg transition"
        >
          ☎
        </a>
      </div>
    </div>
  );
}