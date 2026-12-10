const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const clean = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 60).replace(/[^\p{L}\p{N} .'-]/gu, "") : "");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const city = clean(body.city) || "Jakarta";
    const country = clean(body.country) || "Indonesia";
    const date = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null;
    const [y, m, d] = (date ?? new Date().toISOString().slice(0, 10)).split("-");

    const url = new URL(`https://api.aladhan.com/v1/timingsByCity/${d}-${m}-${y}`);
    url.searchParams.set("city", city);
    url.searchParams.set("country", country);
    url.searchParams.set("method", "20");

    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return json({ error: "Kota tidak ditemukan atau layanan jadwal sedang sibuk." }, 502);
    const payload = await res.json();
    const t = payload?.data?.timings;
    if (!t) return json({ error: "Jadwal tidak tersedia untuk kota ini." }, 404);

    const pick = (k: string) => String(t[k] ?? "").slice(0, 5);
    return json({
      city,
      hijri: payload.data.date?.hijri ? `${payload.data.date.hijri.day} ${payload.data.date.hijri.month?.en ?? ""} ${payload.data.date.hijri.year}` : "",
      timings: {
        Subuh: pick("Fajr"),
        Terbit: pick("Sunrise"),
        Dzuhur: pick("Dhuhr"),
        Ashar: pick("Asr"),
        Maghrib: pick("Maghrib"),
        Isya: pick("Isha"),
      },
    });
  } catch (_e) {
    return json({ error: "Gagal mengambil jadwal sholat. Coba lagi sebentar." }, 500);
  }
});
