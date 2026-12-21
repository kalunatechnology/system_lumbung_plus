import React, { Suspense } from "react";
import { Badge, Card, Eyebrow, ProgressBar } from "@/components/dashboard/ui";
import { backendFetch } from "@/lib/api/backend";

type UnitRow = {
  id: string;
  code: string;
  name: string;
  unitType: string;
  _count?: { users: number };
};

type ResourceRow = {
  id: string;
  stockQty: number;
  unit?: { name: string } | null;
};

type ReportRow = {
  id: string;
  summary: string;
  status: "SUBMITTED" | "REVISION" | "VALIDATED";
  reviewNote?: string | null;
  unit?: { name: string } | null;
  author?: { fullName: string } | null;
};

const MAP_POINTS = [
  { x: 14, y: 62 },
  { x: 40, y: 30 },
  { x: 52, y: 52 },
  { x: 72, y: 22 },
  { x: 92, y: 58 },
];

async function LogisticsContent() {
  const [units, resources, reports] = await Promise.all([
    backendFetch<UnitRow[]>("/api/admin/units"),
    backendFetch<ResourceRow[]>("/api/ops/resources"),
    backendFetch<ReportRow[]>("/api/reports"),
  ]);

  const unitList = units ?? [];
  const resList = resources ?? [];
  const repList = reports ?? [];

  const regionCards = unitList.slice(0, 5).map((u) => {
    const unitReps = repList.filter((r) => r.unit?.name === u.name);
    const hasRevision = unitReps.some((r) => r.status === "REVISION");
    const hasSubmitted = unitReps.some((r) => r.status === "SUBMITTED");
    const status = hasRevision ? "Hambatan" : hasSubmitted ? "Pantau" : "Siap";
    const unitStock = resList
      .filter((r) => r.unit?.name === u.name)
      .reduce((acc, r) => acc + r.stockQty, 0);
    const readiness = hasRevision ? 74 : hasSubmitted ? 86 : 95;
    return {
      id: u.id,
      name: u.name,
      usersCount: u._count?.users ?? 0,
      unitStock,
      readiness,
      status: status as "Siap" | "Pantau" | "Hambatan",
    };
  });

  const obstacles = repList.filter((r) => r.status !== "VALIDATED");

  return (
    <div className="space-y-6">
      {/* Top Coverage + Mini Coordinate Map */}
      <Card className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7">
            <Eyebrow>Cakupan Organisasi</Eyebrow>
            <h2 className="mt-1.5 text-[24px] font-medium tracking-[-0.02em] text-[#1F2328]">
              {unitList.length} unit aktif terpantau
            </h2>
            <p className="mt-2 text-[13px] text-[#6B7480]">
              {obstacles.length > 0
                ? `Terdapat ${obstacles.length} laporan lapangan yang membutuhkan verifikasi atau tindak lanjut revisi.`
                : "Seluruh unit berada dalam status siap dan laporan lapangan telah tervalidasi."}
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3">
              <svg
                viewBox="0 0 110 80"
                role="img"
                aria-label="Sebaran unit operasi"
                className="w-full h-28"
              >
                {[20, 40, 60].map((y) => (
                  <line key={y} x1="0" x2="110" y1={y} y2={y} stroke="#EDEFF2" strokeWidth="0.5" />
                ))}
                {[22, 44, 66, 88].map((x) => (
                  <line key={x} x1={x} x2={x} y1="0" y2="80" stroke="#EDEFF2" strokeWidth="0.5" />
                ))}
                <polyline
                  points={MAP_POINTS.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill="none"
                  stroke="#CBD5E1"
                  strokeDasharray="2 2"
                  strokeWidth="0.8"
                />
                {MAP_POINTS.map((p, i) => (
                  <g key={i}>
                    <circle cx={p.x} cy={p.y} r="4.5" fill="#E2E8F0" />
                    <circle cx={p.x} cy={p.y} r="2" fill="#475569" />
                  </g>
                ))}
              </svg>
            </div>
          </div>
        </div>
      </Card>

      {/* Regional Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {regionCards.map((reg, idx) => (
          <Card key={reg.id} className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#8A94A0]">
                0{idx + 1}
              </span>
              <Badge
                tone={
                  reg.status === "Siap"
                    ? "green"
                    : reg.status === "Pantau"
                    ? "slate"
                    : "amber"
                }
              >
                {reg.status}
              </Badge>
            </div>

            <div className="mt-4 text-[15px] font-medium text-[#1F2328]">
              {reg.name}
            </div>
            <div className="text-[11.5px] text-[#8A94A0] mt-0.5">
              {reg.usersCount} personel · {reg.unitStock.toLocaleString("id-ID")} stok
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="text-[#6B7480]">Kesiapan unit</span>
                <span className="font-semibold text-[#1F2328] tabular-nums">
                  {reg.readiness}%
                </span>
              </div>
              <ProgressBar value={reg.readiness} />
            </div>
          </Card>
        ))}
      </div>

      {/* Operational Obstacles from Field Reports */}
      <Card className="p-6">
        <Eyebrow>Perlu Tindakan</Eyebrow>
        <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
          Laporan Lapangan Menunggu Verifikasi / Revisi
        </h2>

        <div className="mt-4 divide-y divide-[#E5E7EB]">
          {obstacles.length === 0 ? (
            <p className="py-4 text-[13px] text-[#8A94A0]">
              Tidak ada hambatan atau laporan tertunda.
            </p>
          ) : (
            obstacles.map((obs, idx) => (
              <div
                key={obs.id}
                className="py-4 first:pt-2 last:pb-0 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <span className="text-[11px] font-mono text-[#8A94A0] pt-0.5">
                    0{idx + 1}
                  </span>
                  <div>
                    <div className="text-[13.5px] font-medium text-[#1F2328]">
                      {obs.summary}
                    </div>
                    <div className="text-[12px] text-[#6B7480] mt-0.5">
                      {obs.unit?.name || "Umum"} · Oleh{" "}
                      {obs.author?.fullName || "Operator"}
                      {obs.reviewNote ? ` · Catatan: ${obs.reviewNote}` : ""}
                    </div>
                  </div>
                </div>
                <Badge tone={obs.status === "REVISION" ? "amber" : "slate"}>
                  {obs.status}
                </Badge>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

export default function LogisticsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[13px] text-[#6B7480]">
          Memuat peta &amp; logistik lapangan...
        </div>
      }
    >
      <LogisticsContent />
    </Suspense>
  );
}
