"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, ProgressBar } from "@/components/dashboard/ui";
import { hasPermission } from "@/lib/auth/rbac";

type ResourceRow = {
  id: string;
  name: string;
  category: string;
  stockQty: number;
  unitMeasure: string;
  unitId?: string | null;
  unit?: { id: string; name: string } | null;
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
  unitId?: string | null;
  unit?: { name: string } | null;
  picUser?: { id?: string; fullName: string } | null;
  pic?: { fullName: string } | null;
};

type UnitOption = { id: string; code: string; name: string; path?: string; depth?: number };
type UserOption = { id: string; fullName: string; role?: { name: string } | null };

export default function ResourcePlanningPage() {
  const [resources, setResources] = useState<ResourceRow[]>([]);
  const [usages, setUsages] = useState<UsageRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [unitsList, setUnitsList] = useState<UnitOption[]>([]);
  const [usersList, setUsersList] = useState<UserOption[]>([]);
  const [myPermissions, setMyPermissions] = useState<string[]>([]);
  const [myUserId, setMyUserId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const canManageResources = hasPermission(myPermissions, "resources:manage");
  const canManageEvents = hasPermission(myPermissions, "events:manage");

  // Form Tambah Aset
  const DEFAULT_RESOURCE_CATEGORIES = [
    "Logistik",
    "Logistik Lapangan",
    "Atribut & APK",
    "Perangkat",
    "Armada",
    "Konsumsi",
    "Medis & Kesehatan",
  ];
  const [showResForm, setShowResForm] = useState(false);
  const [resName, setResName] = useState("");
  const [resCategory, setResCategory] = useState("Logistik Lapangan");
  const [resCustomCategory, setResCustomCategory] = useState("");
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [resStock, setResStock] = useState("100");
  const [resMeasure, setResMeasure] = useState("unit");
  const [resUnitId, setResUnitId] = useState("");

  const categoryOptions = useMemo(() => {
    const merged = new Set<string>([
      ...DEFAULT_RESOURCE_CATEGORIES,
      ...customCategories,
      ...resources.map((r) => (r.category || "").trim()).filter(Boolean),
    ]);
    return Array.from(merged);
  }, [customCategories, resources]);

  // Form Catat Pemakaian / Distribusi (Relasi Resource -> Event)
  const [showUsageForm, setShowUsageForm] = useState(false);
  const [usageResourceId, setUsageResourceId] = useState("");
  const [usageEventId, setUsageEventId] = useState("");
  const [usageQty, setUsageQty] = useState("");
  const [usageNotes, setUsageNotes] = useState("");

  // Form Buat Agenda Kegiatan (Relasi Unit -> PIC -> Event)
  const [showEventForm, setShowEventForm] = useState(false);
  const [evTitle, setEvTitle] = useState("");
  const [evLocation, setEvLocation] = useState("");
  const [evStartAt, setEvStartAt] = useState("");
  const [evUnitId, setEvUnitId] = useState("");
  const [evPicId, setEvPicId] = useState("");

  // Modal Ubah Stok
  const [restockItem, setRestockItem] = useState<ResourceRow | null>(null);
  const [restockQty, setRestockQty] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unitById = useMemo(() => {
    const map = new Map<string, UnitOption>();
    for (const u of unitsList) map.set(u.id, u);
    return map;
  }, [unitsList]);

  const selectedUsageResource = useMemo(
    () => resources.find((r) => r.id === usageResourceId) || null,
    [resources, usageResourceId]
  );

  const compatibleEventsForUsage = useMemo(() => {
    if (!selectedUsageResource) return events;
    const resUnitId = selectedUsageResource.unitId || null;
    if (!resUnitId) return events; // Aset Unit Pusat bisa untuk semua kegiatan
    const resUnit = unitById.get(resUnitId);
    return events.filter((ev) => {
      if (!ev.unitId) return false;
      if (ev.unitId === resUnitId) return true;
      const evUnit = unitById.get(ev.unitId);
      return Boolean(resUnit?.path && evUnit?.path && evUnit.path.startsWith(resUnit.path));
    });
  }, [events, selectedUsageResource, unitById]);

  useEffect(() => {
    if (usageEventId && !compatibleEventsForUsage.some((ev) => ev.id === usageEventId)) {
      setUsageEventId("");
    }
  }, [compatibleEventsForUsage, usageEventId]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, resR, useR, evR, unR, usR] = await Promise.all([
        fetch("/api/backend/auth/me"),
        fetch("/api/backend/ops/resources"),
        fetch("/api/backend/ops/resources/usages"),
        fetch("/api/backend/ops/events"),
        fetch("/api/backend/admin/units"),
        fetch("/api/backend/admin/users"),
      ]);

      if (meRes.ok) {
        const meJson = await meRes.json();
        if (meJson.success) {
          if (Array.isArray(meJson.data?.permissions)) {
            setMyPermissions(meJson.data.permissions);
          }
          const uid = meJson.data?.id || meJson.data?.user?.id;
          if (uid) {
            setMyUserId(uid);
            setEvPicId((prev) => prev || uid);
          }
        }
      }
      if (resR.ok) {
        const json = await resR.json();
        if (json.success && Array.isArray(json.data)) {
          setResources(json.data);
          if (json.data[0]) setUsageResourceId((prev) => prev || json.data[0].id);
        }
      }
      if (useR.ok) {
        const json = await useR.json();
        if (json.success && Array.isArray(json.data)) setUsages(json.data);
      }
      if (evR.ok) {
        const json = await evR.json();
        if (json.success && Array.isArray(json.data)) setEvents(json.data);
      }
      if (unR.ok) {
        const json = await unR.json();
        if (json.success && Array.isArray(json.data)) {
          setUnitsList(json.data);
          if (json.data[0]) {
            setResUnitId((prev) => prev || json.data[0].id);
            setEvUnitId((prev) => prev || json.data[0].id);
          }
        }
      }
      if (usR.ok) {
        const json = await usR.json();
        if (json.success && Array.isArray(json.data)) setUsersList(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateResource(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const qty = Number(resStock);
    const resolvedCategory = (
      resCategory === "__CUSTOM__" ? resCustomCategory : resCategory
    ).trim();
    if (!resName.trim() || !resolvedCategory || Number.isNaN(qty) || qty < 0) {
      setError("Nama aset & kategori wajib diisi, serta stok tidak boleh negatif.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/backend/ops/resources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: resName.trim(),
          category: resolvedCategory,
          stockQty: Math.floor(qty),
          unitMeasure: resMeasure.trim() || "unit",
          unitId: resUnitId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal menambahkan aset.");
        return;
      }
      if (!categoryOptions.includes(resolvedCategory)) {
        setCustomCategories((prev) => [...prev, resolvedCategory]);
      }
      setFeedback(`Aset "${resName.trim()}" berhasil ditambahkan.`);
      setResName("");
      setResCategory(resolvedCategory);
      setResCustomCategory("");
      setResStock("100");
      setShowResForm(false);
      await loadAll();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  function openRestockModal(item: ResourceRow) {
    setError(null);
    setFeedback(null);
    setRestockItem(item);
    setRestockQty(String(item.stockQty));
  }

  async function handleRestockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!restockItem) return;
    const nextQty = Number(restockQty);
    if (Number.isNaN(nextQty) || nextQty < 0) {
      setError("Stok harus berupa angka >= 0.");
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/backend/ops/resources/${restockItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stockQty: Math.floor(nextQty) }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal memperbarui stok.");
        return;
      }
      setFeedback(
        `Stok "${restockItem.name}" diperbarui menjadi ${Math.floor(nextQty)} ${restockItem.unitMeasure}.`
      );
      setRestockItem(null);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordUsage(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const qty = Number(usageQty);
    if (!usageResourceId || Number.isNaN(qty) || qty <= 0) {
      setError("Pilih aset dan isi jumlah pemakaian > 0.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/backend/ops/resources/usages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resourceId: usageResourceId,
          eventId: usageEventId || null,
          qtyUsed: Math.floor(qty),
          notes: usageNotes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal mencatat pemakaian logistik.");
        return;
      }
      setFeedback("Distribusi/pemakaian logistik berhasil dicatat dan stok diperbarui.");
      setUsageQty("");
      setUsageNotes("");
      setShowUsageForm(false);
      await loadAll();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const picId = evPicId || myUserId;
    if (!evTitle.trim() || !evStartAt || !picId) {
      setError("Judul kegiatan, tanggal mulai, dan PIC wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/backend/ops/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: evTitle.trim(),
          location: evLocation.trim() || null,
          startAt: new Date(evStartAt).toISOString(),
          unitId: evUnitId || null,
          picUserId: picId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal membuat agenda kegiatan.");
        return;
      }
      setFeedback(`Agenda kegiatan "${evTitle.trim()}" berhasil dijadwalkan.`);
      setEvTitle("");
      setEvLocation("");
      setEvStartAt("");
      setShowEventForm(false);
      await loadAll();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  const statCards = resources.slice(0, 4).map((r) => ({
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

  const units = Array.from(new Set(resources.map((r) => r.unit?.name || "Unit Pusat")));

  return (
    <div className="space-y-6">
      {(error || feedback) && (
        <div className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-[12.5px]">
          {error && <p className="text-[#B42318]">{error}</p>}
          {feedback && <p className="text-[#2E5B42]">{feedback}</p>}
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading ? (
          <Card className="p-5 sm:col-span-2 xl:col-span-4 text-[13px] text-[#8A94A0]">
            Memuat data sumber daya...
          </Card>
        ) : statCards.length === 0 ? (
          <Card className="p-5 sm:col-span-2 xl:col-span-4 text-[13px] text-[#8A94A0]">
            Belum ada data aset/logistik di database.
          </Card>
        ) : (
          statCards.map((stat) => (
            <Card key={stat.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-[12px] font-medium text-[#6B7480]">{stat.label}</span>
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Eyebrow>Alokasi Aktif (UC-11)</Eyebrow>
              <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
                Stok Sumber Daya per Unit
              </h2>
            </div>
            {canManageResources && (
              <button
                type="button"
                onClick={() => setShowResForm((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#272B30] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1b1e22] cursor-pointer"
              >
                <Icon name="plus" size={14} />
                <span>{showResForm ? "Tutup Form" : "Tambah Aset"}</span>
              </button>
            )}
          </div>

          {showResForm && canManageResources && (
            <form
              onSubmit={handleCreateResource}
              className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Nama Aset
                </label>
                <input
                  type="text"
                  value={resName}
                  onChange={(e) => setResName(e.target.value)}
                  placeholder="Misal: Paket Sembako / Tenda"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Kategori
                </label>
                <select
                  value={resCategory}
                  onChange={(e) => setResCategory(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="__CUSTOM__">+ Tambah Kategori Baru...</option>
                </select>
                {resCategory === "__CUSTOM__" && (
                  <div className="mt-1.5 flex gap-1.5">
                    <input
                      type="text"
                      value={resCustomCategory}
                      onChange={(e) => setResCustomCategory(e.target.value)}
                      placeholder="Nama kategori baru"
                      className="w-full h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = resCustomCategory.trim();
                        if (!val) return;
                        if (!categoryOptions.includes(val)) {
                          setCustomCategories((prev) => [...prev, val]);
                        }
                        setResCategory(val);
                        setResCustomCategory("");
                      }}
                      className="shrink-0 h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[11.5px] font-medium text-[#1F2328] hover:bg-[#F3F4F6] cursor-pointer"
                    >
                      Tambah
                    </button>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Unit / Sub-Unit
                </label>
                <select
                  value={resUnitId}
                  onChange={(e) => setResUnitId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  <option value="">Unit Pusat</option>
                  {unitsList.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Stok Awal
                </label>
                <input
                  type="number"
                  min={0}
                  value={resStock}
                  onChange={(e) => setResStock(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Satuan
                </label>
                <input
                  type="text"
                  value={resMeasure}
                  onChange={(e) => setResMeasure(e.target.value)}
                  placeholder="paket / unit / dus"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  required
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 w-full rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Aset"}
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[480px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                  <th className="py-2.5 pr-4">Nama Aset</th>
                  <th className="py-2.5 px-2">Kategori</th>
                  <th className="py-2.5 px-2">Unit</th>
                  <th className="py-2.5 px-2 text-right">Stok</th>
                  {canManageResources && <th className="py-2.5 pl-2 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                {resources.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3.5 pr-4 font-medium text-[#1F2328]">{r.name}</td>
                    <td className="py-3.5 px-2 text-[#4B525B]">{r.category}</td>
                    <td className="py-3.5 px-2 text-[#4B525B]">
                      {r.unit?.name || "Unit Pusat"}
                    </td>
                    <td className="py-3.5 px-2 text-right font-semibold tabular-nums">
                      {r.stockQty.toLocaleString("id-ID")} {r.unitMeasure}
                    </td>
                    {canManageResources && (
                      <td className="py-3.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => openRestockModal(r)}
                          className="h-7 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer"
                        >
                          Ubah Stok
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {!loading && resources.length === 0 && (
                  <tr>
                    <td
                      colSpan={canManageResources ? 5 : 4}
                      className="py-4 text-center text-[#8A94A0]"
                    >
                      Belum ada data sumber daya.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Eyebrow>Agenda Kegiatan (UC-08)</Eyebrow>
              <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
                Jadwal Distribusi &amp; Kegiatan
              </h2>
            </div>
            {canManageEvents && (
              <button
                type="button"
                onClick={() => setShowEventForm((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#64748B] px-3 text-[12px] font-semibold text-white hover:bg-[#566377] cursor-pointer"
              >
                <Icon name="plus" size={14} />
                <span>{showEventForm ? "Tutup" : "Buat Agenda"}</span>
              </button>
            )}
          </div>

          {showEventForm && canManageEvents && (
            <form
              onSubmit={handleCreateEvent}
              className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 space-y-2.5"
            >
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Nama Kegiatan
                </label>
                <input
                  type="text"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Misal: Distribusi Logistik Posko Bandung"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Tanggal &amp; Jam Mulai
                  </label>
                  <input
                    type="datetime-local"
                    value={evStartAt}
                    onChange={(e) => setEvStartAt(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Lokasi
                  </label>
                  <input
                    type="text"
                    value={evLocation}
                    onChange={(e) => setEvLocation(e.target.value)}
                    placeholder="Posko / Kecamatan"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Unit Pelaksana
                  </label>
                  <select
                    value={evUnitId}
                    onChange={(e) => setEvUnitId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                  >
                    <option value="">Unit Pusat</option>
                    {unitsList.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    PIC Kegiatan
                  </label>
                  <select
                    value={evPicId}
                    onChange={(e) => setEvPicId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                    required
                  >
                    {usersList.length > 0 ? (
                      usersList.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName}
                        </option>
                      ))
                    ) : (
                      <option value={myUserId}>Saya Sendiri</option>
                    )}
                  </select>
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Agenda"}
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 divide-y divide-[#E5E7EB]">
            {events.length === 0 ? (
              <p className="text-[13px] text-[#8A94A0]">
                Belum ada agenda kegiatan terjadwal.
              </p>
            ) : (
              events.map((ev) => {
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
                          {(ev.picUser?.fullName || ev.pic?.fullName)
                            ? ` · PIC: ${ev.picUser?.fullName || ev.pic?.fullName}`
                            : ""}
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
          <div className="flex items-center gap-2.5">
            {canManageResources && resources.length > 0 && (
              <button
                type="button"
                onClick={() => setShowUsageForm((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#272B30] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1b1e22] cursor-pointer"
              >
                <Icon name="plus" size={14} />
                <span>{showUsageForm ? "Tutup Form" : "Catat Distribusi"}</span>
              </button>
            )}
            <Link
              href="/dashboard/laporan"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[12px] font-medium text-[#1F2328] hover:bg-[#F5F6F8]"
            >
              <Icon name="download" size={14} />
              <span>Buka Pusat Laporan</span>
            </Link>
          </div>
        </div>

        {showUsageForm && canManageResources && (
          <form
            onSubmit={handleRecordUsage}
            className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Pilih Sumber Daya
              </label>
              <select
                value={usageResourceId}
                onChange={(e) => setUsageResourceId(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                required
              >
                {resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {r.unit?.name || "Unit Pusat"} (sisa {r.stockQty} {r.unitMeasure})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Untuk Kegiatan ({selectedUsageResource?.unit?.name || "Semua Unit"})
              </label>
              <select
                value={usageEventId}
                onChange={(e) => setUsageEventId(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
              >
                <option value="">-- Pemakaian Umum --</option>
                {compatibleEventsForUsage.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.unit?.name || "Unit Pusat"})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Jumlah Dipakai
              </label>
              <input
                type="number"
                min={1}
                value={usageQty}
                onChange={(e) => setUsageQty(e.target.value)}
                placeholder="10"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Catatan Distribusi
              </label>
              <input
                type="text"
                value={usageNotes}
                onChange={(e) => setUsageNotes(e.target.value)}
                placeholder="Tujuan / penerima"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
              />
            </div>
            <div className="sm:col-span-4 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
              >
                {saving ? "Menyimpan..." : "Simpan Distribusi & Potong Stok"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 divide-y divide-[#E5E7EB]">
          {usages.slice(0, 10).map((u) => (
            <div
              key={u.id}
              className="py-3 flex items-center justify-between gap-3 text-[13px]"
            >
              <div>
                <span className="font-medium text-[#1F2328]">{u.resource?.name}</span>{" "}
                <span className="text-[#6B7480]">
                  · {u.notes || u.event?.title || "Pemakaian operasional"}
                </span>
              </div>
              <span className="font-semibold tabular-nums text-[#1F2328]">
                -{u.qtyUsed.toLocaleString("id-ID")} {u.resource?.unitMeasure}
              </span>
            </div>
          ))}
          {!loading && usages.length === 0 && (
            <p className="py-3 text-[13px] text-[#8A94A0]">
              Belum ada catatan pemakaian logistik.
            </p>
          )}
        </div>
      </Card>

      {restockItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xl">
            <Eyebrow>Perbarui Stok Aset</Eyebrow>
            <h3 className="mt-1 text-[15px] font-semibold text-[#1F2328]">
              {restockItem.name}
            </h3>
            <p className="mt-0.5 text-[12px] text-[#6B7480]">
              Unit: {restockItem.unit?.name || "Unit Pusat"} · Stok saat ini:{" "}
              <span className="font-semibold text-[#1F2328]">
                {restockItem.stockQty.toLocaleString("id-ID")} {restockItem.unitMeasure}
              </span>
            </p>
            <form onSubmit={handleRestockSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Jumlah Stok Terbaru ({restockItem.unitMeasure})
                </label>
                <input
                  type="number"
                  min={0}
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[13px] outline-none"
                  required
                  autoFocus
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRestockItem(null)}
                  className="h-9 rounded-lg border border-[#E5E7EB] px-3.5 text-[12px] font-medium text-[#4B525B] hover:bg-[#F5F6F8] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Stok"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
