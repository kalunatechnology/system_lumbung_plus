const crypto = require('crypto');
const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');
const { buildScopeFilter, assertUnitAccess } = require('../../utils/accessControl');

const CONTROL_POLICIES = ['HARD_STOP', 'APPROVAL_ESCALATION', 'SOFT_WARNING'];
const BUDGET_TYPES = ['OPERATING', 'CAPITAL', 'CAMPAIGN'];

function hasPerm(user, ...perms) {
  const list = user?.permissions || [];
  if (list.includes('*')) return true;
  return perms.some((p) => list.includes(p));
}

function isWildcard(user) {
  return Array.isArray(user?.permissions) && user.permissions.includes('*');
}

function assertMakerChecker(user, makerId, actionLabel) {
  if (!isWildcard(user) && makerId && makerId === user.id) {
    throw new AppError(
      `Anti-Self-Approval (SoD): Anda tidak dapat ${actionLabel} pengajuan yang Anda buat sendiri`,
      403
    );
  }
}

function assertApproverPerm(user) {
  const ok = hasPerm(
    user,
    'expenses:approve',
    'budget:approve_addendum',
    'budget:approve_reallocation',
    'approvals:decide'
  );
  if (!ok) {
    throw new AppError(
      'Akses ditolak: hanya Penyetuju Keuangan (Approver) / Director / Super Admin yang berhak memutuskan',
      403
    );
  }
}

function makeId(prefix) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * Normalisasi payload DataRecord (category: BUDGET) agar 100% kompatibel
 * dengan data lama maupun struktur Budgeting Engine Arsalynt.
 */
function normalizeBudgetPayload(rawPayload = {}, row = {}) {
  const p = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};
  const baseline = Number(p.baseline ?? p.planned ?? 0);
  const reservations = Array.isArray(p.reservations) ? p.reservations : [];
  const revisions = Array.isArray(p.revisions) ? p.revisions : [];
  const transfers = Array.isArray(p.transfers) ? p.transfers : [];
  let ledger = Array.isArray(p.ledger) ? p.ledger : [];

  // Migrasi transparan untuk record lama dari seed (belum punya lifecycleStatus / ledger)
  const lifecycleStatus = p.lifecycleStatus || 'ACTIVE';
  const controlPolicy = CONTROL_POLICIES.includes(p.controlPolicy)
    ? p.controlPolicy
    : 'HARD_STOP';
  const budgetType = BUDGET_TYPES.includes(p.budgetType) ? p.budgetType : 'OPERATING';
  const fiscalYear = String(p.fiscalYear || new Date().getFullYear());

  // Hitung saldo real-time
  let allocated = Number(p.planned ?? baseline);
  let committed = 0;
  let realized = Number(p.realized ?? 0);

  if (ledger.length > 0) {
    allocated = ledger.reduce((acc, e) => acc + Number(e.allocatedDelta || 0), 0);
    committed = ledger.reduce((acc, e) => acc + Number(e.committedDelta || 0), 0);
    realized = ledger.reduce((acc, e) => acc + Number(e.actualDelta || 0), 0);
    if (lifecycleStatus === 'DRAFT' || lifecycleStatus === 'PENDING_APPROVAL' || lifecycleStatus === 'REJECTED') {
      allocated = Number(p.planned ?? baseline);
    }
  } else {
    committed = reservations
      .filter((r) => r.status === 'OPEN' || r.status === 'PARTIALLY_RELEASED')
      .reduce((acc, r) => acc + Number(r.remainingAmount ?? r.amount ?? 0), 0);

    // Tampilkan entri BASELINE (& ACTUAL) untuk pos ACTIVE lama dari seed agar Buku Besar tidak 0
    if (lifecycleStatus === 'ACTIVE' && allocated > 0) {
      const ts = row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString();
      const creatorName = row.creator?.fullName || 'Sistem (Seed)';
      ledger = [
        {
          id: `LDG-BASE-${String(row.id || '').slice(0, 8)}`,
          entryType: 'BASELINE',
          allocatedDelta: allocated,
          committedDelta: 0,
          actualDelta: 0,
          actorName: creatorName,
          note: 'Pagu awal pos anggaran aktif',
          createdAt: ts,
        },
      ];
      if (realized > 0) {
        ledger.push({
          id: `LDG-ACT-${String(row.id || '').slice(0, 8)}`,
          entryType: 'ACTUAL',
          allocatedDelta: 0,
          committedDelta: 0,
          actualDelta: realized,
          actorName: creatorName,
          note: 'Realisasi awal tercatat',
          createdAt: ts,
        });
      }
    }
  }

  const available = allocated - committed - realized;
  const overBudget = available < -0.005;
  const absorptionPct = allocated > 0 ? Math.round(((committed + realized) / allocated) * 100) : 0;

  let healthStatus = 'Sesuai Rencana';
  if (lifecycleStatus === 'DRAFT') healthStatus = 'Draft';
  else if (lifecycleStatus === 'PENDING_APPROVAL') healthStatus = 'Menunggu Approval';
  else if (lifecycleStatus === 'REJECTED') healthStatus = 'Ditolak';
  else if (lifecycleStatus === 'CLOSED') healthStatus = 'Ditutup';
  else if (overBudget) healthStatus = 'Over-Budget';
  else if (absorptionPct >= 75) healthStatus = 'Perlu Pantauan';

  return {
    code: p.code || `BDG-${String(row.id || '').slice(0, 6).toUpperCase()}`,
    name: String(p.name || 'Pos Anggaran'),
    description: p.description || '',
    budgetType,
    controlPolicy,
    fiscalYear,
    lifecycleStatus,
    baseline,
    planned: allocated,
    allocated,
    committed,
    realized,
    available,
    overBudget,
    absorptionPct,
    status: healthStatus,
    submittedBy: p.submittedBy || null,
    submittedByName: p.submittedByName || null,
    submittedAt: p.submittedAt || null,
    approvedBy: p.approvedBy || null,
    approvedByName: p.approvedByName || null,
    approvedAt: p.approvedAt || null,
    rejectedBy: p.rejectedBy || null,
    rejectedByName: p.rejectedByName || null,
    approvalNote: p.approvalNote || null,
    closedBy: p.closedBy || null,
    closedAt: p.closedAt || null,
    closeNote: p.closeNote || null,
    reservations,
    revisions,
    transfers,
    ledger,
  };
}

function formatBudgetRow(row) {
  const normalized = normalizeBudgetPayload(row.payload, row);
  return {
    id: row.id,
    organizationId: row.organizationId,
    unitId: row.unitId,
    unit: row.unit || null,
    createdBy: row.createdBy,
    creator: row.creator || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...normalized,
  };
}

function ensureBaselineLedger(p, actor) {
  if (p.ledger.length > 0) return p.ledger;
  const now = new Date().toISOString();
  const entries = [
    {
      id: makeId('LDG'),
      entryType: 'BASELINE',
      allocatedDelta: Number(p.planned || 0),
      committedDelta: 0,
      actualDelta: 0,
      actorId: actor.id,
      actorName: actor.fullName || actor.email || 'Sistem',
      note: 'Inisialisasi pagu awal (baseline)',
      createdAt: now,
    },
  ];
  if (Number(p.realized || 0) > 0) {
    entries.push({
      id: makeId('LDG'),
      entryType: 'ACTUAL',
      allocatedDelta: 0,
      committedDelta: 0,
      actualDelta: Number(p.realized),
      actorId: actor.id,
      actorName: actor.fullName || actor.email || 'Sistem',
      note: 'Realisasi awal sebelum ledger aktif',
      createdAt: now,
    });
  }
  return entries;
}

async function getScopedBudgetRow(organizationId, user, id, tx = prisma) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'createdBy', unitField: 'unitId' });
  const row = await tx.dataRecord.findFirst({
    where: { id, organizationId, category: 'BUDGET', ...scopeFilter },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });
  if (!row) {
    throw new AppError('Pos anggaran tidak ditemukan atau di luar cakupan akses Anda', 404);
  }
  return row;
}

async function listBudgets(organizationId, user, { unitId, status } = {}) {
  if (unitId) assertUnitAccess(user, unitId);
  const scopeFilter = buildScopeFilter(user, { ownerField: 'createdBy', unitField: 'unitId' });

  const rows = await prisma.dataRecord.findMany({
    where: {
      organizationId,
      category: 'BUDGET',
      ...scopeFilter,
      ...(unitId ? { unitId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  let budgets = rows.map(formatBudgetRow);
  if (status) {
    budgets = budgets.filter((b) => b.lifecycleStatus === status);
  }

  const activeOrAll = budgets.filter((b) => b.lifecycleStatus !== 'REJECTED');
  const summary = {
    totalBudgets: budgets.length,
    totalAllocated: activeOrAll.reduce((acc, b) => acc + b.allocated, 0),
    totalCommitted: activeOrAll.reduce((acc, b) => acc + b.committed, 0),
    totalActual: activeOrAll.reduce((acc, b) => acc + b.realized, 0),
    totalAvailable: activeOrAll.reduce((acc, b) => acc + b.available, 0),
    overBudgetCount: budgets.filter((b) => b.overBudget && b.lifecycleStatus === 'ACTIVE').length,
    pendingApprovalCount:
      budgets.filter((b) => b.lifecycleStatus === 'PENDING_APPROVAL').length +
      budgets.reduce(
        (acc, b) =>
          acc +
          b.reservations.filter((r) => r.status === 'PENDING_APPROVAL').length +
          b.revisions.filter((r) => r.status === 'PENDING_APPROVAL').length +
          b.transfers.filter((t) => t.status === 'PENDING_APPROVAL').length,
        0
      ),
  };

  return { summary, budgets };
}

async function createBudget(organizationId, user, payload) {
  const targetUnitId = payload.unitId || user.unitId || null;
  if (user?.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, targetUnitId);
  }
  if (targetUnitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: targetUnitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  }

  const planned = Number(payload.planned);
  if (!Number.isFinite(planned) || planned <= 0) {
    throw new AppError('Pagu rencana (planned) wajib lebih besar dari 0', 400);
  }

  const budgetPayload = normalizeBudgetPayload({
    code: payload.code?.trim().toUpperCase() || makeId('BDG').toUpperCase(),
    name: payload.name.trim(),
    description: payload.description?.trim() || '',
    budgetType: payload.budgetType || 'OPERATING',
    controlPolicy: payload.controlPolicy || 'HARD_STOP',
    fiscalYear: String(payload.fiscalYear || new Date().getFullYear()),
    lifecycleStatus: 'DRAFT',
    baseline: planned,
    planned,
    realized: 0,
    reservations: [],
    revisions: [],
    transfers: [],
    ledger: [],
  });

  const record = await prisma.dataRecord.create({
    data: {
      organizationId,
      unitId: targetUnitId,
      createdBy: user.id,
      category: 'BUDGET',
      containsPii: false,
      payload: budgetPayload,
    },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_BUDGET_DRAFT',
    entityName: 'data_records',
    entityId: record.id,
    metadata: { name: budgetPayload.name, planned, controlPolicy: budgetPayload.controlPolicy },
  });

  return formatBudgetRow(record);
}

async function submitBudget(organizationId, user, id) {
  const row = await getScopedBudgetRow(organizationId, user, id);
  const p = normalizeBudgetPayload(row.payload, row);

  if (p.lifecycleStatus !== 'DRAFT' && p.lifecycleStatus !== 'REJECTED') {
    throw new AppError(`Pos anggaran berstatus ${p.lifecycleStatus} tidak dapat diajukan lagi`, 400);
  }

  const nextPayload = normalizeBudgetPayload(
    {
      ...p,
      lifecycleStatus: 'PENDING_APPROVAL',
      submittedBy: user.id,
      submittedByName: user.fullName || user.email,
      submittedAt: new Date().toISOString(),
      approvalNote: null,
    },
    row
  );

  const updated = await prisma.dataRecord.update({
    where: { id },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'SUBMIT_BUDGET',
    entityName: 'data_records',
    entityId: id,
    metadata: { name: nextPayload.name, planned: nextPayload.planned },
  });

  return formatBudgetRow(updated);
}

async function decideBudget(organizationId, user, id, { decision, note }) {
  assertApproverPerm(user);
  const row = await getScopedBudgetRow(organizationId, user, id);
  const p = normalizeBudgetPayload(row.payload, row);

  if (p.lifecycleStatus !== 'PENDING_APPROVAL') {
    throw new AppError('Hanya pos anggaran berstatus PENDING_APPROVAL yang dapat diputuskan', 400);
  }

  assertMakerChecker(user, p.submittedBy || row.createdBy, 'menyetujui/menolak');

  if (decision === 'REJECTED' && (!note || note.trim().length < 3)) {
    throw new AppError('Alasan penolakan wajib diisi minimal 3 karakter', 400);
  }

  const now = new Date().toISOString();
  let ledger = [...p.ledger];
  let lifecycleStatus = decision === 'APPROVED' ? 'ACTIVE' : 'REJECTED';

  if (decision === 'APPROVED') {
    ledger.push({
      id: makeId('LDG'),
      entryType: 'BASELINE',
      allocatedDelta: Number(p.baseline || p.planned),
      committedDelta: 0,
      actualDelta: 0,
      actorId: user.id,
      actorName: user.fullName || user.email,
      note: note?.trim() || 'Persetujuan pagu anggaran (ACTIVE)',
      createdAt: now,
    });
  }

  const nextPayload = normalizeBudgetPayload(
    {
      ...p,
      lifecycleStatus,
      approvedBy: decision === 'APPROVED' ? user.id : p.approvedBy,
      approvedByName: decision === 'APPROVED' ? user.fullName || user.email : p.approvedByName,
      approvedAt: decision === 'APPROVED' ? now : p.approvedAt,
      rejectedBy: decision === 'REJECTED' ? user.id : p.rejectedBy,
      rejectedByName: decision === 'REJECTED' ? user.fullName || user.email : p.rejectedByName,
      approvalNote: note?.trim() || null,
      ledger,
    },
    row
  );

  const updated = await prisma.dataRecord.update({
    where: { id },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: decision === 'APPROVED' ? 'APPROVE_BUDGET' : 'REJECT_BUDGET',
    entityName: 'data_records',
    entityId: id,
    metadata: { decision, note: note || null },
  });

  return formatBudgetRow(updated);
}

async function closeBudget(organizationId, user, id, { note }) {
  assertApproverPerm(user);
  const row = await getScopedBudgetRow(organizationId, user, id);
  const p = normalizeBudgetPayload(row.payload, row);

  if (p.lifecycleStatus !== 'ACTIVE') {
    throw new AppError('Hanya pos anggaran ACTIVE yang dapat ditutup', 400);
  }
  if (!isWildcard(user) && p.approvedBy && p.approvedBy === user.id) {
    throw new AppError(
      'Anti-Self-Approval (SoD): Penyetuju aktivasi anggaran tidak dapat menutup anggaran yang sama',
      403
    );
  }

  const openRes = p.reservations.filter((r) =>
    ['OPEN', 'PARTIALLY_RELEASED', 'PENDING_APPROVAL'].includes(r.status)
  );
  if (openRes.length > 0) {
    throw new AppError(
      `Tidak dapat menutup anggaran: masih terdapat ${openRes.length} komitmen/reservasi terbuka`,
      409
    );
  }

  const ledger = ensureBaselineLedger(p, user);
  const now = new Date().toISOString();
  ledger.push({
    id: makeId('LDG'),
    entryType: 'CLOSE',
    allocatedDelta: 0,
    committedDelta: 0,
    actualDelta: 0,
    actorId: user.id,
    actorName: user.fullName || user.email,
    note: note?.trim() || 'Penutupan pos anggaran',
    createdAt: now,
  });

  const nextPayload = normalizeBudgetPayload(
    {
      ...p,
      lifecycleStatus: 'CLOSED',
      closedBy: user.id,
      closedAt: now,
      closeNote: note?.trim() || null,
      ledger,
    },
    row
  );

  const updated = await prisma.dataRecord.update({
    where: { id },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CLOSE_BUDGET',
    entityName: 'data_records',
    entityId: id,
    metadata: { note: note || null },
  });

  return formatBudgetRow(updated);
}

async function createReservation(organizationId, user, id, { amount, description, reference }) {
  const row = await getScopedBudgetRow(organizationId, user, id);
  const p = normalizeBudgetPayload(row.payload, row);

  if (p.lifecycleStatus !== 'ACTIVE') {
    throw new AppError('Reservasi/komitmen dana hanya dapat dibuat pada pos anggaran ACTIVE', 400);
  }

  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0) {
    throw new AppError('Nominal komitmen wajib lebih besar dari 0', 400);
  }

  const ledger = ensureBaselineLedger(p, user);
  const isOver = amt > p.available + 0.005;
  let resStatus = 'OPEN';

  if (isOver) {
    if (p.controlPolicy === 'HARD_STOP') {
      throw new AppError(
        `Over-budget ditolak (HARD_STOP): nominal Rp ${amt.toLocaleString('id-ID')} melebihi sisa pagu tersedia Rp ${Math.max(0, p.available).toLocaleString('id-ID')}`,
        409
      );
    }
    if (p.controlPolicy === 'APPROVAL_ESCALATION') {
      resStatus = 'PENDING_APPROVAL';
    }
  }

  const now = new Date().toISOString();
  const reservation = {
    id: makeId('RSV'),
    amount: amt,
    remainingAmount: amt,
    recognizedAmount: 0,
    releasedAmount: 0,
    status: resStatus,
    overBudgetEscalation: isOver,
    description: description.trim(),
    reference: reference?.trim() || '',
    createdBy: user.id,
    createdByName: user.fullName || user.email,
    createdAt: now,
  };

  if (resStatus === 'OPEN') {
    ledger.push({
      id: makeId('LDG'),
      entryType: 'COMMITMENT',
      allocatedDelta: 0,
      committedDelta: amt,
      actualDelta: 0,
      sourceId: reservation.id,
      actorId: user.id,
      actorName: user.fullName || user.email,
      note: `Komitmen dana: ${reservation.description}`,
      createdAt: now,
    });
  }

  const nextPayload = normalizeBudgetPayload(
    {
      ...p,
      reservations: [reservation, ...p.reservations],
      ledger,
    },
    row
  );

  const updated = await prisma.dataRecord.update({
    where: { id },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_BUDGET_RESERVATION',
    entityName: 'data_records',
    entityId: id,
    metadata: { reservationId: reservation.id, amount: amt, status: resStatus },
  });

  return formatBudgetRow(updated);
}

async function decideReservation(organizationId, user, id, resId, { decision, note }) {
  assertApproverPerm(user);
  const row = await getScopedBudgetRow(organizationId, user, id);
  const p = normalizeBudgetPayload(row.payload, row);

  const idx = p.reservations.findIndex((r) => r.id === resId);
  if (idx === -1) throw new AppError('Reservasi tidak ditemukan', 404);
  const target = p.reservations[idx];

  if (target.status !== 'PENDING_APPROVAL') {
    throw new AppError('Hanya reservasi PENDING_APPROVAL yang dapat diputuskan', 400);
  }
  assertMakerChecker(user, target.createdBy, 'menyetujui/menolak eskalasi reservasi');

  const ledger = ensureBaselineLedger(p, user);
  const now = new Date().toISOString();
  const nextRes = {
    ...target,
    status: decision === 'APPROVED' ? 'OPEN' : 'REJECTED',
    decidedBy: user.id,
    decidedByName: user.fullName || user.email,
    decidedAt: now,
    decisionNote: note?.trim() || null,
  };

  if (decision === 'APPROVED') {
    ledger.push({
      id: makeId('LDG'),
      entryType: 'COMMITMENT',
      allocatedDelta: 0,
      committedDelta: Number(target.amount),
      actualDelta: 0,
      sourceId: target.id,
      actorId: user.id,
      actorName: user.fullName || user.email,
      note: `Approval eskalasi over-budget: ${target.description}`,
      createdAt: now,
    });
  }

  const reservations = [...p.reservations];
  reservations[idx] = nextRes;

  const nextPayload = normalizeBudgetPayload({ ...p, reservations, ledger }, row);
  const updated = await prisma.dataRecord.update({
    where: { id },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: decision === 'APPROVED' ? 'APPROVE_RESERVATION' : 'REJECT_RESERVATION',
    entityName: 'data_records',
    entityId: id,
    metadata: { reservationId: resId, decision, note: note || null },
  });

  return formatBudgetRow(updated);
}

async function settleReservation(organizationId, user, id, resId, { action, amount, note }) {
  const row = await getScopedBudgetRow(organizationId, user, id);
  const p = normalizeBudgetPayload(row.payload, row);

  const idx = p.reservations.findIndex((r) => r.id === resId);
  if (idx === -1) throw new AppError('Reservasi tidak ditemukan', 404);
  const target = p.reservations[idx];

  if (target.status !== 'OPEN' && target.status !== 'PARTIALLY_RELEASED') {
    throw new AppError(`Reservasi berstatus ${target.status} tidak dapat diproses`, 400);
  }

  const remaining = Number(target.remainingAmount ?? target.amount);
  const amt = amount !== undefined ? Number(amount) : remaining;
  if (!Number.isFinite(amt) || amt <= 0 || amt > remaining + 0.005) {
    throw new AppError(
      `Nominal harus > 0 dan maksimal sisa komitmen Rp ${remaining.toLocaleString('id-ID')}`,
      400
    );
  }

  const nextRemaining = Math.max(0, remaining - amt);
  const isRecognize = action === 'RECOGNIZE';
  const nextStatus =
    nextRemaining <= 0.005 ? (isRecognize ? 'RECOGNIZED' : 'RELEASED') : 'PARTIALLY_RELEASED';

  const ledger = ensureBaselineLedger(p, user);
  const now = new Date().toISOString();

  ledger.push({
    id: makeId('LDG'),
    entryType: isRecognize ? 'ACTUAL_RECOGNITION' : 'COMMITMENT_RELEASE',
    allocatedDelta: 0,
    committedDelta: -amt,
    actualDelta: isRecognize ? amt : 0,
    sourceId: target.id,
    actorId: user.id,
    actorName: user.fullName || user.email,
    note:
      note?.trim() ||
      (isRecognize
        ? `Pencairan / realisasi LPJ: ${target.description}`
        : `Pelepasan sisa komitmen: ${target.description}`),
    createdAt: now,
  });

  const reservations = [...p.reservations];
  reservations[idx] = {
    ...target,
    remainingAmount: nextRemaining,
    recognizedAmount: Number(target.recognizedAmount || 0) + (isRecognize ? amt : 0),
    releasedAmount: Number(target.releasedAmount || 0) + (isRecognize ? 0 : amt),
    status: nextStatus,
    settledAt: now,
  };

  const nextPayload = normalizeBudgetPayload({ ...p, reservations, ledger }, row);
  const updated = await prisma.dataRecord.update({
    where: { id },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: isRecognize ? 'RECOGNIZE_BUDGET_ACTUAL' : 'RELEASE_BUDGET_RESERVATION',
    entityName: 'data_records',
    entityId: id,
    metadata: { reservationId: resId, amount: amt, nextStatus },
  });

  return formatBudgetRow(updated);
}

async function reverseActual(organizationId, user, id, { amount, note }) {
  const row = await getScopedBudgetRow(organizationId, user, id);
  const p = normalizeBudgetPayload(row.payload, row);

  if (p.lifecycleStatus !== 'ACTIVE') {
    throw new AppError('Reversal / Storno hanya dapat dilakukan pada pos anggaran ACTIVE', 400);
  }

  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0 || amt > p.realized + 0.005) {
    throw new AppError(
      `Nominal reversal harus > 0 dan maksimal total realisasi saat ini (Rp ${p.realized.toLocaleString('id-ID')})`,
      400
    );
  }
  if (!note || note.trim().length < 3) {
    throw new AppError('Alasan reversal / storno wajib diisi', 400);
  }

  const ledger = ensureBaselineLedger(p, user);
  ledger.push({
    id: makeId('LDG'),
    entryType: 'REVERSAL',
    allocatedDelta: 0,
    committedDelta: 0,
    actualDelta: -amt,
    actorId: user.id,
    actorName: user.fullName || user.email,
    note: `Storno / Reversal: ${note.trim()}`,
    createdAt: new Date().toISOString(),
  });

  const nextPayload = normalizeBudgetPayload({ ...p, ledger }, row);
  const updated = await prisma.dataRecord.update({
    where: { id },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'REVERSE_BUDGET_ACTUAL',
    entityName: 'data_records',
    entityId: id,
    metadata: { amount: amt, note: note.trim() },
  });

  return formatBudgetRow(updated);
}

async function createRevision(organizationId, user, id, { revisionType, amount, reason }) {
  const row = await getScopedBudgetRow(organizationId, user, id);
  const p = normalizeBudgetPayload(row.payload, row);

  if (p.lifecycleStatus !== 'ACTIVE') {
    throw new AppError('Adendum/revisi pagu hanya dapat diajukan pada pos anggaran ACTIVE', 400);
  }
  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0) {
    throw new AppError('Nominal revisi wajib lebih besar dari 0', 400);
  }
  if (revisionType === 'DECREASE' && p.allocated - amt < p.committed + p.realized - 0.005) {
    throw new AppError(
      `Pengurangan pagu ditolak: pagu baru tidak boleh di bawah total Komitmen + Realisasi (Rp ${(p.committed + p.realized).toLocaleString('id-ID')})`,
      409
    );
  }

  const rev = {
    id: makeId('REV'),
    revisionType,
    amount: amt,
    reason: reason.trim(),
    status: 'PENDING_APPROVAL',
    requestedBy: user.id,
    requestedByName: user.fullName || user.email,
    requestedAt: new Date().toISOString(),
  };

  const nextPayload = normalizeBudgetPayload(
    { ...p, revisions: [rev, ...p.revisions] },
    row
  );
  const updated = await prisma.dataRecord.update({
    where: { id },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'REQUEST_BUDGET_REVISION',
    entityName: 'data_records',
    entityId: id,
    metadata: { revisionId: rev.id, revisionType, amount: amt },
  });

  return formatBudgetRow(updated);
}

async function decideRevision(organizationId, user, id, revId, { decision, note }) {
  assertApproverPerm(user);
  const row = await getScopedBudgetRow(organizationId, user, id);
  const p = normalizeBudgetPayload(row.payload, row);

  const idx = p.revisions.findIndex((r) => r.id === revId);
  if (idx === -1) throw new AppError('Pengajuan revisi tidak ditemukan', 404);
  const target = p.revisions[idx];

  if (target.status !== 'PENDING_APPROVAL') {
    throw new AppError('Revisi sudah diputuskan sebelumnya', 400);
  }
  assertMakerChecker(user, target.requestedBy, 'menyetujui/menolak revisi pagu');

  const ledger = ensureBaselineLedger(p, user);
  const now = new Date().toISOString();

  if (decision === 'APPROVED') {
    const delta = target.revisionType === 'INCREASE' ? Number(target.amount) : -Number(target.amount);
    if (p.allocated + delta < p.committed + p.realized - 0.005) {
      throw new AppError(
        'Pengurangan pagu tidak valid karena komitmen/realisasi telah bertambah',
        409
      );
    }
    ledger.push({
      id: makeId('LDG'),
      entryType: 'BUDGET_REVISION',
      allocatedDelta: delta,
      committedDelta: 0,
      actualDelta: 0,
      sourceId: target.id,
      actorId: user.id,
      actorName: user.fullName || user.email,
      note: `Adendum ${target.revisionType}: ${target.reason}`,
      createdAt: now,
    });
  }

  const revisions = [...p.revisions];
  revisions[idx] = {
    ...target,
    status: decision,
    decidedBy: user.id,
    decidedByName: user.fullName || user.email,
    decidedAt: now,
    decisionNote: note?.trim() || null,
  };

  const nextPayload = normalizeBudgetPayload({ ...p, revisions, ledger }, row);
  const updated = await prisma.dataRecord.update({
    where: { id },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: decision === 'APPROVED' ? 'APPROVE_BUDGET_REVISION' : 'REJECT_BUDGET_REVISION',
    entityName: 'data_records',
    entityId: id,
    metadata: { revisionId: revId, decision },
  });

  return formatBudgetRow(updated);
}

async function createTransfer(organizationId, user, { fromBudgetId, toBudgetId, amount, reason }) {
  if (fromBudgetId === toBudgetId) {
    throw new AppError('Pos anggaran asal dan tujuan tidak boleh sama', 400);
  }
  const fromRow = await getScopedBudgetRow(organizationId, user, fromBudgetId);
  const toRow = await getScopedBudgetRow(organizationId, user, toBudgetId);

  const fromP = normalizeBudgetPayload(fromRow.payload, fromRow);
  const toP = normalizeBudgetPayload(toRow.payload, toRow);

  if (fromP.lifecycleStatus !== 'ACTIVE' || toP.lifecycleStatus !== 'ACTIVE') {
    throw new AppError('Kedua pos anggaran harus berstatus ACTIVE untuk realokasi/transfer', 400);
  }

  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0) {
    throw new AppError('Nominal transfer wajib lebih besar dari 0', 400);
  }
  if (amt > fromP.available + 0.005) {
    throw new AppError(
      `Nominal transfer melebihi sisa pagu tersedia di "${fromP.name}" (Rp ${Math.max(0, fromP.available).toLocaleString('id-ID')})`,
      409
    );
  }

  const transfer = {
    id: makeId('TRF'),
    fromBudgetId,
    fromBudgetName: fromP.name,
    toBudgetId,
    toBudgetName: toP.name,
    amount: amt,
    reason: reason.trim(),
    status: 'PENDING_APPROVAL',
    requestedBy: user.id,
    requestedByName: user.fullName || user.email,
    requestedAt: new Date().toISOString(),
  };

  const nextPayload = normalizeBudgetPayload(
    { ...fromP, transfers: [transfer, ...fromP.transfers] },
    fromRow
  );
  const updated = await prisma.dataRecord.update({
    where: { id: fromBudgetId },
    data: { payload: nextPayload },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'REQUEST_BUDGET_TRANSFER',
    entityName: 'data_records',
    entityId: fromBudgetId,
    metadata: { transferId: transfer.id, toBudgetId, amount: amt },
  });

  return formatBudgetRow(updated);
}

async function decideTransfer(organizationId, user, fromBudgetId, transferId, { decision, note }) {
  assertApproverPerm(user);

  const result = await prisma.$transaction(async (tx) => {
    const fromRow = await getScopedBudgetRow(organizationId, user, fromBudgetId, tx);
    const fromP = normalizeBudgetPayload(fromRow.payload, fromRow);
    const idx = fromP.transfers.findIndex((t) => t.id === transferId);
    if (idx === -1) throw new AppError('Pengajuan transfer tidak ditemukan', 404);
    const target = fromP.transfers[idx];

    if (target.status !== 'PENDING_APPROVAL') {
      throw new AppError('Pengajuan transfer sudah diputuskan sebelumnya', 400);
    }
    assertMakerChecker(user, target.requestedBy, 'menyetujui/menolak transfer pagu');

    const now = new Date().toISOString();
    const fromLedger = ensureBaselineLedger(fromP, user);

    if (decision === 'APPROVED') {
      const amt = Number(target.amount);
      if (amt > fromP.available + 0.005) {
        throw new AppError('Sisa pagu sumber tidak mencukupi saat eksekusi transfer', 409);
      }

      const toRow = await getScopedBudgetRow(organizationId, user, target.toBudgetId, tx);
      const toP = normalizeBudgetPayload(toRow.payload, toRow);
      if (toP.lifecycleStatus !== 'ACTIVE') {
        throw new AppError('Pos anggaran tujuan tidak lagi berstatus ACTIVE', 400);
      }

      fromLedger.push({
        id: makeId('LDG'),
        entryType: 'BUDGET_TRANSFER_OUT',
        allocatedDelta: -amt,
        committedDelta: 0,
        actualDelta: 0,
        sourceId: target.id,
        actorId: user.id,
        actorName: user.fullName || user.email,
        note: `Transfer keluar ke "${toP.name}": ${target.reason}`,
        createdAt: now,
      });

      const toLedger = ensureBaselineLedger(toP, user);
      toLedger.push({
        id: makeId('LDG'),
        entryType: 'BUDGET_TRANSFER_IN',
        allocatedDelta: amt,
        committedDelta: 0,
        actualDelta: 0,
        sourceId: target.id,
        actorId: user.id,
        actorName: user.fullName || user.email,
        note: `Transfer masuk dari "${fromP.name}": ${target.reason}`,
        createdAt: now,
      });

      await tx.dataRecord.update({
        where: { id: toRow.id },
        data: { payload: normalizeBudgetPayload({ ...toP, ledger: toLedger }, toRow) },
      });
    }

    const transfers = [...fromP.transfers];
    transfers[idx] = {
      ...target,
      status: decision,
      decidedBy: user.id,
      decidedByName: user.fullName || user.email,
      decidedAt: now,
      decisionNote: note?.trim() || null,
    };

    const updatedFrom = await tx.dataRecord.update({
      where: { id: fromBudgetId },
      data: { payload: normalizeBudgetPayload({ ...fromP, transfers, ledger: fromLedger }, fromRow) },
      include: {
        unit: { select: { id: true, code: true, name: true } },
        creator: { select: { id: true, fullName: true, email: true } },
      },
    });

    return updatedFrom;
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: decision === 'APPROVED' ? 'APPROVE_BUDGET_TRANSFER' : 'REJECT_BUDGET_TRANSFER',
    entityName: 'data_records',
    entityId: fromBudgetId,
    metadata: { transferId, decision },
  });

  return formatBudgetRow(result);
}

module.exports = {
  listBudgets,
  createBudget,
  submitBudget,
  decideBudget,
  closeBudget,
  createReservation,
  decideReservation,
  settleReservation,
  reverseActual,
  createRevision,
  decideRevision,
  createTransfer,
  decideTransfer,
};
