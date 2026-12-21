import React, { Suspense } from "react";
import Link from "next/link";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, ProgressBar } from "@/components/dashboard/ui";
import { backendFetch } from "@/lib/api/backend";

type ResourceRow = {
  id: string;
  name: string;
  category: string;
  stockQty: number;
  unitMeasure: string;
  unit?: { name: string } | null;
};

type UsageRow = {
  id: string;
  qtyUsed: number;
  notes: string | null;
  createdAt: string;
  resource?: { name: string; unitMeasure: string } | null;
  event?: { title: string } | null;
};

type EventRow = {
  id: string;
  title: string;
  location: string | null;
  startAt: string;
  unit?: { name: string } | null;
};

async function ResourcePlanningContent() {
  const [resources, usages, events] = await Promise.all([
    backendFetch<ResourceRow[]>("/api/ops/resources"),
    backendFetch<UsageRow[]>("/api/ops/resources/usages"),
    backendFetch<EventRow[]>("/api/ops/events"),
  ]);

  const list = resources ?? [];
  const usageList = usages ?? [];
  const eventList = events ?? [];

  const statCards = list.slice(0, 4).map((r) => ({
    id: r.id,
    label: r.name,
    value: r.stockQty.toLocaleString("id-ID"),
    progress: Math.min(100, r.stockQty > 0 ? 85 : 15),
    note: `${r.category} · ${r.unitMeasure} · ${r.unit?.name || "Unit Pusat"}`,
    icon: (r.category.toLowerCase().includes("armada")
      ? "truck"
      : r.category.toLowerCase().includes("perangkat")
      ? "database"
      : "layers") as "truck" | "database" | "layers",
  }));

  const units = Array.from(
    new Set(list.map((r) => r.unit?.name || "Unit Pusat"))
  );

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.length === 0 ? (
          <Card className="p-5 sm:col-span-2 xl:col-span-4 text-[13px] text-[#8A94A0]">
            Belum ada data aset/logistik di database.
          </Card>
        ) : (
          statCards.map((stat) => (
            <Card key={stat.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-[12px] font-medium text-[#6B7480]">
                  {stat.label}
                </span>
                <span className="h-8 w-8 rounded-lg bg-[#F4F5F7] text-[#64748B] inline-flex items-center justify-center shrink-0">
                  <Icon name={stat.icon} size={15} />
                </span>
              </div>
              <div className="mt-3 text-[28px] font-semibold tracking-[-0.02em] text-[#1F2328] leading-tight">
                {stat.value}
              </div>
              <ProgressBar value={stat.progress} className="mt-3" />
              <p className="mt-2.5 text-[11.5px] text-[#8A94A0]">{stat.note}</p>
            </Card>
          ))
        )}
      </div>

      {/* Matrix + Distribution Schedule */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card className="xl:col-span-7 p-6">
          <Eyebrow>Alokasi Aktif</Eyebrow>
          <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
            Stok Sumber Daya per Unit
          </h2>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[420px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                  <th className="py-2.5 pr-4">Nama Aset</th>
                  <th className="py-2.5 px-2">Kategori</th>
                  <th className="py-2.5 px-2">Unit</th>
                  <th className="py-2.5 pl-2 text-right">Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                {list.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3.5 pr-4 font-medium text-[#1F2328]">
                      {r.name}
                    </td>
                    <td className="py-3.5 px-2 text-[#4B525B]">{r.category}</td>
                    <td className="py-3.5 px-2 text-[#4B525B]">
                      {r.unit?.name || "Unit Pusat"}
                    </td>
                    <td className="py-3.5 pl-2 text-right font-semibold tabular-nums">
                      {r.stockQty.toLocaleString("id-ID")} {r.unitMeasure}
                    </td>
                  </tr>
                ))}
                {list.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-[#8A94A0]">
                      Belum ada data sumber daya.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-5 p-6">
          <Eyebrow>Agenda Kegiatan</Eyebrow>
          <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
            Jadwal Distribusi &amp; Kegiatan
          </h2>

          <div className="mt-5 divide-y divide-[#E5E7EB]">
            {eventList.length === 0 ? (
              <p className="text-[13px] text-[#8A94A0]">
                Belum ada agenda kegiatan terjadwal.
              </p>
            ) : (
              eventList.map((ev) => {
                const dt = new Date(ev.startAt);
                const day = String(dt.getDate()).padStart(2, "0");
                const month = dt
                  .toLocaleString("id-ID", { month: "short" })
                  .toUpperCase();
                return (
                  <div
                    key={ev.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 text-center shrink-0">
                        <div className="text-[16px] font-semibold text-[#1F2328] leading-none">
                          {day}
                        </div>
                        <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[#8A94A0] mt-1">
                          {month}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-[#1F2328] truncate">
                          {ev.title}
                        </div>
                        <div className="text-[11.5px] text-[#8A94A0] truncate">
                          {ev.location || ev.unit?.name || "Lokasi Lapangan"}
                        </div>
                      </div>
                    </div>
                    <Badge tone="green">Terjadwal</Badge>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Bottom Usage Card */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Eyebrow>Riwayat Pemakaian ({units.length} Unit)</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Distribusi Sumber Daya Terbaru
            </h2>
          </div>
          <Link
            href="/dashboard/laporan"
            className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-[12px] font-medium text-[#1F2328] hover:bg-[#F5F6F8]"
          >
            <Icon name="download" size={14} />
            <span>Buka Pusat Laporan</span>
          </Link>
        </div>

        <div className="mt-4 divide-y divide-[#E5E7EB]">
          {usageList.slice(0, 5).map((u) => (
            <div key={u.id} className="py-3 flex items-center justify-between gap-3 text-[13px]">
              <div>
                <span className="font-medium text-[#1F2328]">
                  {u.resource?.name}
                </span>{" "}
                <span className="text-[#6B7480]">
                  · {u.notes || u.event?.title || "Pemakaian operasional"}
                </span>
              </div>
              <span className="font-semibold tabular-nums text-[#1F2328]">
                -{u.qtyUsed.toLocaleString("id-ID")} {u.resource?.unitMeasure}
              </span>
            </div>
          ))}
          {usageList.length === 0 && (
            <p className="py-3 text-[13px] text-[#8A94A0]">
              Belum ada catatan pemakaian logistik.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}

export default function ResourcePlanningPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-[13px] text-[#6B7480]">
          Memuat data sumber daya...
        </div>
      }
    >
      <ResourcePlanningContent />
    </Suspense>
  );
}
