/**
 * Database DUMMY Lumbung+ (in-memory, hanya untuk uji coba).
 * Seluruh data di sini hardcode dan tidak dipersistensikan.
 */

export type DbUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  initials: string;
  workspace: string;
  /** SHA-256 hex dari kata sandi (hardcode untuk uji coba). */
  passwordHash: string;
};

/**
 * Satu-satunya user uji coba:
 *   email    : admin@lumbungplus.com
 *   password : admin123
 * (hash = sha256("admin123"))
 */
export const USERS: DbUser[] = [
  {
    id: "usr-admin-001",
    name: "Rendra Wijaya",
    email: "admin@lumbungplus.com",
    role: "Koordinator Operasi",
    initials: "RW",
    workspace: "Operasi Nasional — Kuartal IV",
    passwordHash:
      "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9",
  },
];

/* ------------------------------ Dasbor Umum ------------------------------ */
export type OverviewStat = {
  id: string;
  label: string;
  value: string;
  note: string;
  icon: "database" | "users" | "wallet" | "layers";
  progress?: number;
};

export const OVERVIEW_STATS: OverviewStat[] = [
  { id: "populasi", label: "Total Populasi Terdata", value: "148.920", note: "+12,4% bulan ini · Jiwa", icon: "database" },
  { id: "tim", label: "Anggota Tim Aktif", value: "1.240", note: "94% tingkat kehadiran · Personel", icon: "users" },
  { id: "anggaran", label: "Penyerapan Anggaran", value: "Rp 4,28 M", note: "dari Rp 6,00 M · 71,3% terpakai", icon: "wallet", progress: 71.3 },
  { id: "logistik", label: "Kesiapan Logistik", value: "88,5%", note: "42 posko aktif nasional", icon: "layers", progress: 88.5 },
];

export const TREND_MONTHS = ["Mei", "Jun", "Jul", "Agu", "Sep", "Okt"];
export const TREND_PENDATAAN = [5, 12, 14, 17, 26, 34];
export const TREND_MOBILISASI = [4, 9, 11, 13, 18, 22];

export const REGION_PROGRESS = [
  { name: "Jawa Barat", value: 92 },
  { name: "Jawa Tengah", value: 88 },
  { name: "Jawa Timur", value: 84 },
  { name: "DKI Jakarta", value: 96 },
  { name: "Banten", value: 79 },
];

export const RECENT_ACTIVITIES = [
  { id: "a1", title: "Pendataan 320 KK selesai", detail: "Kec. Cibinong, Kab. Bogor", by: "Nadia Permata", time: "12 menit lalu" },
  { id: "a2", title: "Distribusi paket logistik tiba", detail: "Posko Coblong, Kota Bandung", by: "Fajar Pratama", time: "48 menit lalu" },
  { id: "a3", title: "Validasi 86 profil penduduk", detail: "Kec. Tembalang, Semarang", by: "Ayu Lestari", time: "2 jam lalu" },
];

/* ------------------------------ Manajemen Tim ----------------------------- */
export type TeamStatus = "Aktif" | "Bertugas";
export type TeamMember = {
  id: string;
  code: string;
  name: string;
  role: string;
  region: string;
  division: string;
  achieved: number;
  target: number;
  score: number;
  status: TeamStatus;
};

export const TEAM_SUMMARY = [
  { label: "Total Koordinator", value: "48" },
  { label: "Relawan Lapangan", value: "1.192" },
  { label: "Rata-rata Kinerja", value: "89 / 100" },
  { label: "Target Harian Tercapai", value: "92%" },
];

export const TEAM_MEMBERS: TeamMember[] = [
  { id: "t1", code: "LM-0048", name: "Nadia Permata", role: "Koordinator Wilayah", region: "Jawa Barat", division: "Wilayah", achieved: 2840, target: 3000, score: 94, status: "Aktif" },
  { id: "t2", code: "LM-0122", name: "Fajar Pratama", role: "Ketua Divisi Lapangan", region: "Jawa Tengah", division: "Lapangan", achieved: 2120, target: 2400, score: 91, status: "Bertugas" },
  { id: "t3", code: "LM-0187", name: "Ayu Lestari", role: "Verifikator Data", region: "Jawa Timur", division: "Data", achieved: 1920, target: 2000, score: 97, status: "Aktif" },
  { id: "t4", code: "LM-0234", name: "Rizky Maulana", role: "Koordinator Logistik", region: "Banten", division: "Logistik", achieved: 1640, target: 1850, score: 88, status: "Bertugas" },
  { id: "t5", code: "LM-0291", name: "Dimas Putra", role: "Ketua Divisi Lapangan", region: "DKI Jakarta", division: "Lapangan", achieved: 2460, target: 2500, score: 96, status: "Aktif" },
  { id: "t6", code: "LM-0345", name: "Siti Rahmawati", role: "Verifikator Data", region: "Jawa Barat", division: "Data", achieved: 1780, target: 2000, score: 90, status: "Aktif" },
];

/* --------------------------- Perencanaan Sumber Daya ---------------------- */
export const RESOURCE_STATS = [
  { id: "paket", label: "Paket Logistik Dasar", value: "12.400", progress: 76, note: "76% sudah dialokasikan · unit", icon: "layers" as const },
  { id: "atribut", label: "Atribut Lapangan", value: "8.500", progress: 64, note: "64% sudah dialokasikan · unit", icon: "file" as const },
  { id: "perangkat", label: "Perangkat Pendataan", value: "450", progress: 91, note: "91% siap digunakan · unit", icon: "database" as const },
  { id: "armada", label: "Armada Operasional", value: "68", progress: 79, note: "54 aktif di lapangan · unit", icon: "truck" as const },
];

export const RESOURCE_MATRIX = [
  { region: "Jawa Barat", logistik: 92, perangkat: 84, armada: 76 },
  { region: "Jawa Tengah", logistik: 78, perangkat: 90, armada: 72 },
  { region: "Jawa Timur", logistik: 82, perangkat: 88, armada: 81 },
  { region: "DKI Jakarta", logistik: 96, perangkat: 98, armada: 94 },
  { region: "Banten", logistik: 74, perangkat: 80, armada: 68 },
];

export type ShipmentStatus = "Dalam Perjalanan" | "Terkirim" | "Dijadwalkan";
export const DISTRIBUTION_SCHEDULE: {
  id: string; day: string; month: string; destination: string; item: string; status: ShipmentStatus;
}[] = [
  { id: "d1", day: "24", month: "OKT", destination: "Kab. Bandung", item: "Paket Logistik Dasar · 1.200 unit", status: "Dalam Perjalanan" },
  { id: "d2", day: "25", month: "OKT", destination: "Kota Semarang", item: "Perangkat Pendataan · 60 unit", status: "Terkirim" },
  { id: "d3", day: "26", month: "OKT", destination: "Surabaya Timur", item: "Atribut Lapangan · 950 unit", status: "Dijadwalkan" },
  { id: "d4", day: "27", month: "OKT", destination: "Kab. Tangerang", item: "Paket Logistik Dasar · 800 unit", status: "Terkirim" },
];

/* ------------------------------ Rancangan Anggaran ------------------------ */
export type BudgetStatus = "Sesuai Rencana" | "Perlu Pantauan";
export type BudgetLine = {
  id: string; name: string; planned: number; realized: number; status: BudgetStatus;
};

export const BUDGET_LINES: BudgetLine[] = [
  { id: "b1", name: "Mobilisasi & Transportasi Lapangan", planned: 1_800_000_000, realized: 1_404_000_000, status: "Perlu Pantauan" },
  { id: "b2", name: "Pengadaan Logistik & Material", planned: 1_500_000_000, realized: 1_080_000_000, status: "Sesuai Rencana" },
  { id: "b3", name: "Operasional Posko Wilayah", planned: 1_100_000_000, realized: 825_000_000, status: "Sesuai Rencana" },
  { id: "b4", name: "Insentif & Konsumsi Tim", planned: 1_000_000_000, realized: 680_000_000, status: "Sesuai Rencana" },
  { id: "b5", name: "Teknologi & Server Database", planned: 600_000_000, realized: 291_000_000, status: "Sesuai Rencana" },
];

/* -------------------------------- Database Bank --------------------------- */
export type VerificationStatus = "Terverifikasi" | "Menunggu Validasi";
export type Resident = {
  id: string; nik: string; name: string; initials: string; domicile: string;
  province: string; regency: string; district: string;
  category: string; need: string; officer: string; status: VerificationStatus;
};

export const BANK_SUMMARY = {
  total: "148.920",
  totalNote: "profil penduduk tercatat",
  verified: "92,4%",
  pending: "8.142",
  weekly: "+2.482",
};

export const RESIDENTS: Resident[] = [
  { id: "r1", nik: "3201••••••••••04", name: "Rina Kurniawati", initials: "RK", domicile: "Cibinong, Kab. Bogor", province: "Jawa Barat", regency: "Kab. Bogor", district: "Cibinong", category: "Prioritas Tinggi", need: "Kebutuhan pangan & kesehatan", officer: "Nadia Permata", status: "Terverifikasi" },
  { id: "r2", nik: "3273••••••••••18", name: "Ahmad Fauzi", initials: "AF", domicile: "Coblong, Kota Bandung", province: "Jawa Barat", regency: "Kota Bandung", district: "Coblong", category: "Terdampak Langsung", need: "Dukungan usaha mikro", officer: "Fajar Pratama", status: "Terverifikasi" },
  { id: "r3", nik: "3374••••••••••27", name: "Dewi Anggraini", initials: "DA", domicile: "Tembalang, Semarang", province: "Jawa Tengah", regency: "Kota Semarang", district: "Tembalang", category: "Prioritas Tinggi", need: "Kebutuhan pendidikan", officer: "Siti Rahmawati", status: "Menunggu Validasi" },
  { id: "r4", nik: "3578••••••••••11", name: "Budi Santoso", initials: "BS", domicile: "Wonokromo, Surabaya", province: "Jawa Timur", regency: "Kota Surabaya", district: "Wonokromo", category: "Terdampak Langsung", need: "Logistik keluarga", officer: "Ayu Lestari", status: "Terverifikasi" },
  { id: "r5", nik: "3174••••••••••39", name: "Maya Puspita", initials: "MP", domicile: "Kebayoran Baru, Jaksel", province: "DKI Jakarta", regency: "Jakarta Selatan", district: "Kebayoran Baru", category: "Belum Terjangkau", need: "Asesmen awal", officer: "Dimas Putra", status: "Menunggu Validasi" },
  { id: "r6", nik: "3603••••••••••42", name: "Arif Hidayat", initials: "AH", domicile: "Cikupa, Kab. Tangerang", province: "Banten", regency: "Kab. Tangerang", district: "Cikupa", category: "Prioritas Tinggi", need: "Dukungan kesehatan", officer: "Rizky Maulana", status: "Terverifikasi" },
];

/* ---------------------------- Peta & Logistik Lapangan -------------------- */
export type PostStatus = "Siap" | "Pantau" | "Hambatan";
export const LOGISTICS_HEADLINE = {
  title: "42 posko aktif di 5 wilayah prioritas",
  note: "Kesiapan rata-rata operasional berada pada 88,5%. Tiga hambatan membutuhkan tindak lanjut hari ini.",
};

export const MAP_POINTS = [
  { x: 14, y: 62 }, { x: 40, y: 30 }, { x: 52, y: 52 }, { x: 72, y: 22 }, { x: 92, y: 58 },
];

export const LOGISTICS_REGIONS: {
  id: string; name: string; posts: number; readiness: number; status: PostStatus;
}[] = [
  { id: "l1", name: "Bandung Raya", posts: 12, readiness: 94, status: "Siap" },
  { id: "l2", name: "Semarang Raya", posts: 8, readiness: 88, status: "Siap" },
  { id: "l3", name: "Surabaya Raya", posts: 9, readiness: 82, status: "Pantau" },
  { id: "l4", name: "Jabodetabek", posts: 10, readiness: 91, status: "Siap" },
  { id: "l5", name: "Tangerang Raya", posts: 3, readiness: 76, status: "Hambatan" },
];

export const OPERATIONAL_OBSTACLES: {
  id: string; title: string; detail: string; level: "Tinggi" | "Sedang";
}[] = [
  { id: "o1", title: "Keterlambatan armada — Tangerang Barat", detail: "Estimasi keterlambatan 4 jam karena pengalihan jalur.", level: "Tinggi" },
  { id: "o2", title: "Kapasitas posko — Surabaya Timur", detail: "Kapasitas penyimpanan mencapai 92% dari batas.", level: "Sedang" },
  { id: "o3", title: "Sinyal data — Kab. Bandung Selatan", detail: "Sinkronisasi 18 perangkat tertunda.", level: "Sedang" },
];

/* ----------------------------- Pusat Laporan & Audit ---------------------- */
export const REPORT_TYPES = [
  { id: "p1", number: "01", title: "Laporan Mingguan", desc: "Ringkasan capaian operasi, aktivitas wilayah, dan indikator kinerja.", format: "PDF · 2,4 MB", updated: "Diperbarui 23 Okt 2024", icon: "file" as const },
  { id: "p2", number: "02", title: "Audit Anggaran", desc: "Rincian alokasi, realisasi, bukti transaksi, dan status rekonsiliasi.", format: "PDF / CSV", updated: "Diperbarui 23 Okt 2024", icon: "wallet" as const },
  { id: "p3", number: "03", title: "Rekapitulasi Database Bank", desc: "Data agregat penduduk, kategori dampak, dan status verifikasi.", format: "CSV · 18,2 MB", updated: "Diperbarui 24 Okt 2024", icon: "database" as const },
];

export const EXPORT_HISTORY = [
  { id: "h1", file: "Audit_Anggaran_Oktober_2024.pdf", meta: "Diekspor oleh Rendra Wijaya · 23 Okt, 16:42", size: "4,8 MB" },
  { id: "h2", file: "Laporan_Mingguan_Minggu_4.pdf", meta: "Diekspor oleh Rendra Wijaya · 23 Okt, 09:10", size: "2,4 MB" },
  { id: "h3", file: "Rekap_Database_Bank_24Okt.csv", meta: "Diekspor oleh Nadia Permata · 24 Okt, 08:05", size: "18,2 MB" },
];
