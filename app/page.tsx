"use client";

import { useEffect, useState } from "react";
import {
  Search,
  Database,
  Zap,
  Users,
  Activity,
  BarChart3,
  Sparkles,
  Scale,
  Ruler,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

export default function Dashboard() {
  const [overview, setOverview] = useState<any>(null);
  const [searchId, setSearchId] = useState("236.0");
  const [userResult, setUserResult] = useState<any>(null);
  const [queryTime, setQueryTime] = useState<string>("");
  const [loading, setLoading] = useState(false);

  // State Input Antropometri untuk Rekomendasi Personal
  const [beratBadan, setBeratBadan] = useState<number>(65); // kg
  const [tinggiBadan, setTinggiBadan] = useState<number>(170); // cm
  const [usia, setUsia] = useState<number>(22); // tahun
  const [aktivitas, setAktivitas] = useState<number>(1.375); // Ringan-Sedang

  useEffect(() => {
    fetch("/api/summary")
      .then((res) => res.json())
      .then((data) => setOverview(data));

    fetchUser("236.0");
  }, []);

  const fetchUser = async (id: string) => {
    if (!id) return;
    setLoading(true);
    const res = await fetch(`/api/summary?userId=${id}`);
    const json = await res.json();
    setUserResult(json.data);
    setQueryTime(json.executionTimeMs);
    setLoading(false);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchUser(searchId);
  };

  // --- LOGIKA PRESCRIPTIVE ANALYTICS BERBASIS POLA DIET HISTORIS MONGODB + BB/TB ---
  const hitungRekomendasi = () => {
    if (!userResult) return null;

    // 1. Ambil Data Historis Makronutrisi User dari MongoDB
    const histKarbo = userResult.summary_nutrisi.avg_karbo_gram || 0;
    const histLemak = userResult.summary_nutrisi.avg_lemak_gram || 0;
    const histProtein = userResult.summary_nutrisi.avg_protein_gram || 0;
    const aktualKalori = userResult.summary_nutrisi.avg_kalori || 0;

    // Hitung kontribusi kalori tiap makro di data historis
    const kalDariKarbo = histKarbo * 4;
    const kalDariProtein = histProtein * 4;
    const kalDariLemak = histLemak * 9;
    const totalKalMakro = kalDariKarbo + kalDariProtein + kalDariLemak || 1;

    const persenKarboHist = Math.round((kalDariKarbo / totalKalMakro) * 100);
    const persenProteinHist = Math.round((kalDariProtein / totalKalMakro) * 100);
    const persenLemakHist = Math.round((kalDariLemak / totalKalMakro) * 100);

    // 2. Deteksi Tipe Pola Diet Historis User di MyFitnessPal
    let polaDietTerdeteksi = "Balanced Diet (Seimbang)";
    let rasioTarget = { karbo: 0.5, protein: 0.25, lemak: 0.25 };

    if (persenKarboHist <= 25) {
      polaDietTerdeteksi = "Low-Carb / Ketogenic Pattern";
      rasioTarget = { karbo: 0.2, protein: 0.3, lemak: 0.5 };
    } else if (persenProteinHist >= 28) {
      polaDietTerdeteksi = "High-Protein Pattern";
      rasioTarget = { karbo: 0.4, protein: 0.35, lemak: 0.25 };
    } else if (persenLemakHist >= 40) {
      polaDietTerdeteksi = "High-Fat / Calorie-Dense Pattern";
      rasioTarget = { karbo: 0.45, protein: 0.25, lemak: 0.3 };
    }

    // 3. Hitung IMT & Kebutuhan Kalori (TDEE) berdasarkan BB & TB saat ini
    const tinggiMeter = tinggiBadan > 0 ? tinggiBadan / 100 : 1.7;
    const imt = beratBadan / (tinggiMeter * tinggiMeter);
    let kategoriIMT = "Normal";
    let koreksiKaloriIMT = 0;

    if (imt < 18.5) {
      kategoriIMT = "Underweight";
      koreksiKaloriIMT = 300;
    } else if (imt >= 25 && imt < 30) {
      kategoriIMT = "Overweight";
      koreksiKaloriIMT = -300;
    } else if (imt >= 30) {
      kategoriIMT = "Obesitas";
      koreksiKaloriIMT = -500;
    }

    const bmr = 10 * beratBadan + 6.25 * tinggiBadan - 5 * usia + 5;
    const tdeeDasar = Math.round(bmr * aktivitas);
    const targetKalori = Math.max(1200, tdeeDasar + koreksiKaloriIMT);

    // 4. Hitung Target Gram Makro yang Disesuaikan dengan Pola Diet Historis + BB/TB
    const targetKarbo = Math.round((targetKalori * rasioTarget.karbo) / 4);
    const targetProtein = Math.round((targetKalori * rasioTarget.protein) / 4);
    const targetLemak = Math.round((targetKalori * rasioTarget.lemak) / 9);

    // 5. Bangun Narasi Rekomendasi Personal
    const selisihKalori = Math.round(aktualKalori - targetKalori);
    const statusPola = `Pola Historis: ${polaDietTerdeteksi} (${persenKarboHist}% Karbo : ${persenProteinHist}% Protein : ${persenLemakHist}% Lemak)`;
    let warnaStatus = "emerald";
    let saranUtama = "";

    if (selisihKalori < -250) {
      warnaStatus = "amber";
      saranUtama = `Berdasarkan riwayat MyFitnessPal (${userResult.total_hari_dicatat} hari), user cenderung menerapkan ${polaDietTerdeteksi}, namun asupan kalorinya (${aktualKalori} kkal) masih kurang ${Math.abs(
        selisihKalori
      )} kkal dari kebutuhan ideal BB/TB saat ini. Disarankan menaikkan porsi makan secara bertahap dengan tetap mempertahankan rasio pola dietnya.`;
    } else if (selisihKalori > 250) {
      warnaStatus = "rose";
      saranUtama = `Berdasarkan riwayat MyFitnessPal (${userResult.total_hari_dicatat} hari), user menerapkan ${polaDietTerdeteksi} dengan rata-rata ${aktualKalori} kkal/hari (surplus +${selisihKalori} kkal untuk kategori IMT ${kategoriIMT}). Disarankan memangkas porsi ${persenLemakHist >= 40 ? "lemak harian" : "karbohidrat sederhana"
        } menuju target ${targetKalori} kkal/hari.`;
    } else {
      saranUtama = `Pola ${polaDietTerdeteksi} yang tercatat selama ${userResult.total_hari_dicatat} hari di MyFitnessPal sudah selaras dengan kebutuhan energi BB (${beratBadan} kg) dan TB (${tinggiBadan} cm) saat ini.`;
    }

    return {
      imt: imt.toFixed(1),
      kategoriIMT,
      targetKalori,
      targetKarbo,
      targetProtein,
      targetLemak,
      selisihKalori,
      statusPola,
      saranUtama,
      warnaStatus,
    };
  };

  const rekomendasi = hitungRekomendasi();

  // Data Grafik Perbandingan Aktual (MongoDB) vs Rekomendasi Ideal
  const macroChartData =
    userResult && rekomendasi
      ? [
        {
          name: "Karbohidrat (g)",
          aktual: userResult.summary_nutrisi.avg_karbo_gram,
          ideal: rekomendasi.targetKarbo,
        },
        {
          name: "Lemak (g)",
          aktual: userResult.summary_nutrisi.avg_lemak_gram,
          ideal: rekomendasi.targetLemak,
        },
        {
          name: "Protein (g)",
          aktual: userResult.summary_nutrisi.avg_protein_gram,
          ideal: rekomendasi.targetProtein,
        },
      ]
      : [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-3xl font-bold text-emerald-400">
              MyFitnessPal Big Data & Prescriptive Analytics
            </h1>
            <p className="text-slate-400 mt-1">
              NoSQL Materialized View (MongoDB) + Rekomendasi Pola Intake Berbasis Riwayat Diet
            </p>
          </div>
          {overview && (
            <div className="mt-4 md:mt-0 bg-slate-900 border border-emerald-500/30 px-4 py-2 rounded-lg flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              <span className="text-sm text-slate-300">
                Load View Time:{" "}
                <strong className="text-emerald-400">
                  {overview.executionTimeMs} ms
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* Kartu Ringkasan Populasi */}
        {overview && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 p-5 rounded-xl border border-slate-800">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Users className="w-4 h-4 text-blue-400" /> Total Pengguna Terindeks
              </div>
              <p className="text-2xl font-bold mt-2">
                {overview.totalUsers?.toLocaleString()} User
              </p>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl border border-slate-800">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Activity className="w-4 h-4 text-emerald-400" /> Rata-rata Kalori Populasi
              </div>
              <p className="text-2xl font-bold mt-2">
                {overview.stats?.avgKalori?.toFixed(1)} kkal
              </p>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl border border-slate-800">
              <div className="text-slate-400 text-sm">Rata-rata Makronutrisi</div>
              <p className="text-sm mt-2 text-slate-300">
                Karbo: <strong>{overview.stats?.avgKarbo?.toFixed(1)}g</strong> |{" "}
                Protein: <strong>{overview.stats?.avgProtein?.toFixed(1)}g</strong>
              </p>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl border border-slate-800">
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Database className="w-4 h-4 text-purple-400" /> Total Log Harian Teragregasi
              </div>
              <p className="text-2xl font-bold mt-2">
                {overview.stats?.totalHari?.toLocaleString()} Hari
              </p>
            </div>
          </div>
        )}

        {/* Pencarian User + Input Parameter Antropometri */}
        <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 space-y-6">
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 border-b border-slate-800 pb-5">
            <div>
              <h2 className="text-xl font-semibold text-white">
                Profil Historis User & Kalkulator Rekomendasi Intake
              </h2>
              <p className="text-sm text-slate-400">
                Tarik riwayat nutrisi dari MongoDB (O(1) Lookup) dan sesuaikan dengan BB & TB saat ini.
              </p>
            </div>

            <form onSubmit={handleSearch} className="flex gap-2 w-full md:w-auto">
              <input
                type="text"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="User ID (misal: 236.0)"
                className="bg-slate-950 border border-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 rounded-lg font-medium flex items-center gap-2 transition cursor-pointer"
              >
                <Search className="w-4 h-4" /> Cari
              </button>
            </form>
          </div>

          {/* Form Input BB, TB, Usia, Aktivitas */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-950 p-4 rounded-xl border border-slate-800">
            <div>
              <label className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                <Scale className="w-3.5 h-3.5 text-emerald-400" /> Berat Badan (kg)
              </label>
              <input
                type="number"
                value={beratBadan}
                onChange={(e) => setBeratBadan(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                <Ruler className="w-3.5 h-3.5 text-blue-400" /> Tinggi Badan (cm)
              </label>
              <input
                type="number"
                value={tinggiBadan}
                onChange={(e) => setTinggiBadan(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Usia (Tahun)</label>
              <input
                type="number"
                value={usia}
                onChange={(e) => setUsia(Number(e.target.value) || 0)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Tingkat Aktivitas</label>
              <select
                value={aktivitas}
                onChange={(e) => setAktivitas(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value={1.2}>Sedentari (Jarang Olahraga)</option>
                <option value={1.375}>Ringan (1-3x/minggu)</option>
                <option value={1.55}>Sedang (3-5x/minggu)</option>
                <option value={1.725}>Berat (6-7x/minggu)</option>
              </select>
            </div>
          </div>

          {/* Hasil Rekomendasi & Grafik Perbandingan */}
          {userResult && rekomendasi ? (
            <div className="space-y-6">
              {/* Box Rekomendasi Utama */}
              <div className="bg-gradient-to-r from-slate-950 to-slate-900 p-5 rounded-xl border border-emerald-500/40 space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-emerald-400" />
                    <h3 className="font-semibold text-lg text-white">
                      Rekomendasi Pola Intake Harian (User {userResult.user_id})
                    </h3>
                  </div>
                  <span className="text-xs bg-emerald-950 text-emerald-300 px-3 py-1 rounded-full border border-emerald-700">
                    NoSQL Lookup: {queryTime} ms
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-slate-950/80 p-4 rounded-lg border border-slate-800">
                    <div className="text-xs text-slate-400">Indeks Massa Tubuh (IMT)</div>
                    <div className="text-2xl font-bold text-white mt-1">
                      {rekomendasi.imt}{" "}
                      <span className="text-xs font-normal text-emerald-400">
                        ({rekomendasi.kategoriIMT})
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-950/80 p-4 rounded-lg border border-slate-800">
                    <div className="text-xs text-slate-400">
                      Aktual Historis vs Target Ideal
                    </div>
                    <div className="text-lg font-bold mt-1">
                      <span className="text-amber-400">
                        {userResult.summary_nutrisi.avg_kalori}
                      </span>{" "}
                      /{" "}
                      <span className="text-emerald-400">
                        {rekomendasi.targetKalori} kkal
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-950/80 p-4 rounded-lg border border-slate-800">
                    <div className="text-xs text-slate-400">Target Makronutrisi Harian</div>
                    <div className="text-xs mt-2 flex flex-wrap gap-1.5 text-slate-200">
                      <span className="bg-blue-950/80 border border-blue-800 px-2 py-1 rounded">
                        Karbo: <strong>{rekomendasi.targetKarbo}g</strong>
                      </span>
                      <span className="bg-rose-950/80 border border-rose-800 px-2 py-1 rounded">
                        Lemak: <strong>{rekomendasi.targetLemak}g</strong>
                      </span>
                      <span className="bg-emerald-950/80 border border-emerald-800 px-2 py-1 rounded">
                        Protein: <strong>{rekomendasi.targetProtein}g</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Kesimpulan & Saran Tindakan */}
                <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 flex items-start gap-3">
                  {rekomendasi.warnaStatus === "emerald" ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-sm text-emerald-300">
                      {rekomendasi.statusPola}
                    </div>
                    <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                      {rekomendasi.saranUtama}
                    </p>
                  </div>
                </div>
              </div>

              {/* Grafik Perbandingan Aktual vs Ideal + JSON */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-slate-950 p-5 rounded-lg border border-slate-800">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-300">
                      <BarChart3 className="w-4 h-4 text-emerald-400" />
                      Perbandingan Aktual (MongoDB) vs Target Ideal (Gram)
                    </div>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={macroChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} />
                        <Tooltip
                          cursor={{ fill: "#1e293b", opacity: 0.4 }}
                          contentStyle={{
                            backgroundColor: "#0f172a",
                            borderColor: "#334155",
                            borderRadius: "8px",
                          }}
                          itemStyle={{ color: "#f8fafc", fontWeight: "bold" }}
                          labelStyle={{ color: "#94a3b8", marginBottom: "4px" }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                        <Bar
                          dataKey="aktual"
                          name="Rata-rata Aktual (MongoDB)"
                          fill="#f59e0b"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="ideal"
                          name="Rekomendasi Ideal (Pola Diet + BB/TB)"
                          fill="#10b981"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Struktur Dokumen NoSQL */}
                <div className="bg-slate-950 p-5 rounded-lg border border-slate-800 flex flex-col justify-between">
                  <div className="text-xs text-slate-400 mb-2">
                    Sumber Data: Koleksi MongoDB (<code>user_summary_view</code>)
                  </div>
                  <pre className="bg-slate-900 p-4 rounded-lg text-xs font-mono text-slate-300 overflow-x-auto flex-1">
                    {JSON.stringify(userResult, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-slate-500">
              Data User ID tidak ditemukan. Coba ID lain seperti 236.0, 238.0, atau 254.0.
            </div>
          )}
        </div>

        {/* Tabel Sampel Dokumen View */}
        {overview?.sampleUsers && (
          <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
            <div className="p-5 border-b border-slate-800">
              <h3 className="font-semibold">
                Sampel 10 Dokumen di Koleksi NoSQL (Klik baris untuk simulasi rekomendasi)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-950 text-slate-400">
                  <tr>
                    <th className="p-4">User ID</th>
                    <th className="p-4">Total Hari</th>
                    <th className="p-4">Avg Kalori</th>
                    <th className="p-4">Avg Karbo (g)</th>
                    <th className="p-4">Avg Lemak (g)</th>
                    <th className="p-4">Avg Protein (g)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {overview.sampleUsers.map((u: any) => (
                    <tr
                      key={u._id}
                      onClick={() => {
                        setSearchId(u.user_id);
                        fetchUser(u.user_id);
                      }}
                      className="hover:bg-slate-800/70 cursor-pointer transition"
                    >
                      <td className="p-4 font-mono text-emerald-400">
                        {u.user_id}
                      </td>
                      <td className="p-4">{u.total_hari_dicatat}</td>
                      <td className="p-4">{u.summary_nutrisi.avg_kalori}</td>
                      <td className="p-4">
                        {u.summary_nutrisi.avg_karbo_gram}
                      </td>
                      <td className="p-4">
                        {u.summary_nutrisi.avg_lemak_gram}
                      </td>
                      <td className="p-4">
                        {u.summary_nutrisi.avg_protein_gram}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}