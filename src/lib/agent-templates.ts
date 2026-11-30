import type { Specialist } from "./agent-orchestrator";

export const PPT_THEMES = [
  { id: "kendai", name: "KendAI Futuristic", description: "Teknologi · AI · inovasi", bg: "0B1425", title: "F8FAFC", body: "DCE7F7", accent: "67E8F9", layout: "stripe" },
  { id: "academic", name: "Academic Classic", description: "Seminar · sidang · konferensi", bg: "FFFFFF", title: "172B4D", body: "334155", accent: "1D4ED8", layout: "top" },
  { id: "minimal", name: "Minimal Clean", description: "Kuliah · laporan · profesional", bg: "F8FAFC", title: "111827", body: "374151", accent: "0F766E", layout: "line" },
  { id: "executive", name: "Executive Navy", description: "Proposal · rapat · strategi", bg: "142B45", title: "FFFFFF", body: "E2E8F0", accent: "FBBF24", layout: "top" },
  { id: "creative", name: "Creative Violet", description: "Pendidikan · ide · kreativitas", bg: "F5F3FF", title: "312E81", body: "37306B", accent: "7C3AED", layout: "stripe" },
] as const;
export type PptThemeId = typeof PPT_THEMES[number]["id"];
export function getPptTheme(id: PptThemeId = "kendai") { return PPT_THEMES.find(t => t.id === id) ?? PPT_THEMES[0]; }

type Starter = { name: string; description: string; sections: string[]; prompt: string };
export const AGENT_STARTERS: Record<Exclude<Specialist,"slides">,Starter[]> = {
 academic: [
  {name:"Proposal Penelitian",description:"Kerangka penelitian",sections:["Latar belakang","Rumusan masalah","Metodologi"],prompt:"Susun draf proposal penelitian dengan latar belakang, rumusan masalah, tujuan, tinjauan pustaka, metode, dan rencana kerja. Tanyakan topik dan data yang belum tersedia."},
  {name:"Skripsi / Tesis",description:"Struktur bab ilmiah",sections:["Pendahuluan","Landasan teori","Metode"],prompt:"Susun kerangka bab skripsi atau tesis sesuai topik yang saya berikan. Jangan mengarang data atau hasil penelitian."},
  {name:"Disertasi",description:"Kontribusi dan kebaruan",sections:["Masalah","Kontribusi","Desain riset"],prompt:"Bantu merancang kerangka disertasi, kontribusi potensial, landasan teori dan desain penelitian. Bedakan dugaan kebaruan dari bukti literatur."},
 ],
 journal: [
  {name:"Artikel IMRaD",description:"Struktur manuskrip",sections:["Introduction","Methods","Results & Discussion"],prompt:"Susun kerangka manuskrip IMRaD dari bahan yang saya berikan. Biarkan hasil kosong bila data belum tersedia."},
  {name:"Peer Review",description:"Checklist penelaahan",sections:["Kekuatan","Kelemahan","Revisi"],prompt:"Telaah manuskrip yang saya lampirkan berdasarkan relevansi, metode, bukti dan transparansi. Berikan revisi prioritas; jika manuskrip belum tersedia, minta lampiran."},
  {name:"Abstrak Ilmiah",description:"Ringkasan terstruktur",sections:["Tujuan","Metode","Temuan"],prompt:"Bantu menyusun abstrak berdasarkan isi manuskrip yang saya berikan. Jangan mengarang metode, data atau temuan."},
 ],
 research: [
  {name:"Literature Review",description:"Peta literatur",sections:["Topik","Sumber","Batasan"],prompt:"Carikan literatur relevan untuk topik publik yang saya isi, rangkum metadata, dan jelaskan keterbatasan bukti."},
  {name:"Research Gap",description:"Arah penelitian potensial",sections:["Tema","Pertanyaan","Bukti diperlukan"],prompt:"Identifikasi kandidat research gap berdasarkan metadata yang ditemukan. Nyatakan bukti teks lengkap yang dibutuhkan sebelum mengklaim gap."},
  {name:"Research Matrix",description:"Rencana telaah artikel",sections:["Referensi","Metode","Bukti"],prompt:"Buat rancangan matriks telaah literatur berdasarkan metadata yang tersedia, dengan kolom metode, hasil, keterbatasan dan bukti yang belum diketahui tetap kosong."},
 ],
 personal: [
  {name:"Rencana Skripsi",description:"Tahapan dan tenggat",sections:["Target","Tugas","Evaluasi"],prompt:"Susun rencana tugas skripsi dari tahap saya saat ini. Gunakan tenggat usulan hanya jika saya memberikan target waktu."},
  {name:"Jadwal Penelitian",description:"Milestone proyek",sections:["Persiapan","Pengumpulan","Analisis"],prompt:"Buat checklist proyek penelitian, prioritas, dependensi dan jadwal sesuai tenggat yang saya berikan."},
  {name:"Produktivitas Mingguan",description:"Rencana kerja akademik",sections:["Prioritas","Aktivitas","Review"],prompt:"Bantu saya merancang agenda akademik mingguan berdasarkan tugas dan waktu yang tersedia."},
 ],
 studio: [
  {name:"Poster Akademik",description:"Naskah dan hierarki poster",sections:["Judul","Pesan utama","Komposisi"],prompt:"Rancang naskah dan brief desain poster akademik berdasarkan topik saya. Jangan mengarang hasil atau sumber."},
  {name:"Infografis Pendidikan",description:"Alur informasi visual",sections:["Konsep","Poin utama","Visual"],prompt:"Susun konsep infografis pendidikan dengan pesan ringkas, struktur visual, palet, dan prompt ilustrasi. Gunakan data statistik hanya jika saya memberikannya."},
  {name:"Ilustrasi Konseptual",description:"Brief gambar edukatif",sections:["Subjek","Komposisi","Prompt"],prompt:"Susun brief dan prompt ilustrasi konsep yang relevan dengan topik saya, tanpa mengklaim gambar telah dibuat."},
 ],
 teaching: [
  {name:"RPS OBE",description:"Rencana semester",sections:["CPL / CPMK","Pertemuan","Asesmen"],prompt:"Susun draf RPS berbasis OBE. Minta mata kuliah, SKS, CPL resmi, semester, dan jumlah pertemuan bila belum diberikan."},
  {name:"Modul Ajar",description:"Materi pembelajaran",sections:["Tujuan","Materi","Latihan"],prompt:"Susun modul ajar dengan tujuan pembelajaran, materi, aktivitas, latihan, dan evaluasi sesuai topik dan tingkat peserta didik."},
  {name:"Rubrik Penilaian",description:"Asesmen terstruktur",sections:["Kriteria","Level","Bobot"],prompt:"Rancang rubrik penilaian dengan kriteria, indikator, level performa, bobot yang totalnya 100%, dan petunjuk penggunaan."},
 ],
};
export const GENERAL_STARTERS: Starter[] = [
 {name:"Tanya & diskusi",description:"AI Chat",sections:["Pertanyaan","Konteks","Jawaban"],prompt:"Bantu saya memahami topik berikut: "},
 {name:"Ringkas dokumen",description:"Lampirkan dokumen",sections:["Ringkasan","Poin utama","Batasan"],prompt:"Ringkas dokumen yang saya lampirkan, identifikasi poin utama dan batasan. Jika belum ada lampiran, minta dokumennya."},
 {name:"Susun rencana",description:"Langkah pekerjaan",sections:["Tujuan","Tahapan","Evaluasi"],prompt:"Bantu saya menyusun rencana kerja berdasarkan tujuan berikut: "},
];
