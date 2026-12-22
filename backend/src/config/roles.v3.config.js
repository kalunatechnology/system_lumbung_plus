/**
 * DEFAULT_ROLES_V3 — 13 role inti (disederhanakan).
 *
 * PRINSIP:
 *  - ROLE  = tindakan apa yang boleh dilakukan (permissions).
 *  - UNIT  = data mana yang boleh dijangkau (penempatan user di pohon unit/level).
 * Maka Bendahara / Sekretaris / Koordinator cukup SATU role; apakah dia di tingkat
 * Pusat, Level 1, Level 2, dst. ditentukan oleh unit tempat user ditempatkan.
 *
 * TINGKAT 1 — PUSAT / ORGANISASI (scopeLevel ORG)
 *   SUPER_ADMIN, CAMPAIGN_DIRECTOR, CAMPAIGN_MANAGER, FINANCE_APPROVER, MANAJEMEN
 * TINGKAT 2 — WILAYAH & UNIT (scopeLevel UNIT_TREE, mengikuti penempatan unit)
 *   ADMIN_WILAYAH, KOORDINATOR_WILAYAH, SEKRETARIS_WILAYAH, BENDAHARA_WILAYAH, FIELD_SUPERVISOR
 * TINGKAT 3 — LAPANGAN (scopeLevel OWN)
 *   OPERATOR
 * EKSTERNAL (baca-saja, scopeLevel ORG)
 *   AUDITOR, DONOR
 *
 * Kode role *_WILAYAH dipertahankan demi kompatibilitas data; nama tampilan netral level.
 */

const DEFAULT_ROLES_V3 = [
  // ===== TINGKAT 1: PUSAT / ORGANISASI =====
  {
    code: 'SUPER_ADMIN',
    name: 'Super Admin Organisasi',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: ['*'],
  },
  {
    code: 'CAMPAIGN_DIRECTOR',
    name: 'Campaign Director (Penyetuju Rencana)',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'analytics:read',
      'analytics:export',
      'campaigns:read',
      'campaigns:approve_plan',
      'campaigns:close',
      'budget:read',
      'budget:approve_reallocation',
      'reports:read',
      'approvals:read',
      'approvals:decide',
      'communications:read',
      'communications:create',
    ],
  },
  {
    code: 'CAMPAIGN_MANAGER',
    name: 'Campaign Manager (Pengelola Kampanye)',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'analytics:read',
      'campaigns:read',
      'campaigns:manage',
      'campaign_regions:manage',
      'targets:manage',
      'activities:read',
      'activities:manage',
      'units:read',
      'users:read',
      'reports:read',
      'issues:read',
      'issues:manage',
      'approvals:read',
      'approvals:create',
      'communications:read',
      'communications:create',
    ],
  },
  {
    code: 'FINANCE_APPROVER',
    name: 'Penyetuju Keuangan (Approver)',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'budget:read',
      'expenses:approve',
      'budget:approve_addendum',
      'approvals:read',
      'approvals:decide',
      'analytics:read',
      'audit:read',
    ],
  },
  {
    code: 'MANAJEMEN',
    name: 'Manajemen & Monitoring Evaluasi (M&E)',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'analytics:read',
      'analytics:export',
      'budget:read',
      'campaigns:read',
      'targets:read',
      'reports:read',
      'issues:read',
      'evaluation:sign',
      'communications:read',
      'communications:create',
    ],
  },

  // ===== TINGKAT 2: WILAYAH & UNIT (cakupan = unit penempatan + turunannya) =====
  {
    code: 'ADMIN_WILAYAH',
    name: 'Admin Wilayah',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'units:read',
      'units:manage',
      'users:read',
      'users:manage',
      'roles:read',
      'tasks:read',
    ],
  },
  {
    code: 'KOORDINATOR_WILAYAH',
    name: 'Koordinator (Wilayah / Unit)',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'units:read',
      'users:read',
      'campaigns:read',
      'activities:read',
      'activities:manage',
      'teams:manage',
      'tasks:read',
      'tasks:manage',
      'events:read',
      'events:manage',
      'resources:read',
      'resources:manage',
      'issues:read',
      'issues:manage',
      'issues:update',
      'reports:read',
      'communications:read',
      'communications:create',
    ],
  },
  {
    code: 'SEKRETARIS_WILAYAH',
    name: 'Sekretaris (Wilayah / Unit)',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: [
      'dashboard:read',
      'units:read',
      'users:read',
      'events:read',
      'events:manage',
      'tasks:read',
      'reports:read',
      'communications:read',
      'communications:create',
      // Input data warga (Maker) — diverifikasi oleh Field Supervisor (Checker)
      'resident:create',
      'resident:read_own',
    ],
  },
  {
    code: 'BENDAHARA_WILAYAH',
    name: 'Bendahara (Wilayah / Unit)',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'units:read',
      'budget:read',
      'budget:create_line',
      'expenses:create',
      'expenses:reverse_request',
      'approvals:read',
      'approvals:create',
      'analytics:read',
    ],
  },
  {
    code: 'FIELD_SUPERVISOR',
    name: 'Field Supervisor (Verifikator Laporan & Data)',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: [
      'dashboard:read',
      'campaigns:read',
      'activities:read',
      'executions:read',
      'reports:read',
      'reports:verify',
      'issues:read',
      'issues:create',
      // Verifikasi data warga (Checker)
      'resident:read',
      'resident:verify',
    ],
  },

  // ===== TINGKAT 3: LAPANGAN =====
  {
    code: 'OPERATOR',
    name: 'Petugas Lapangan',
    scopeLevel: 'OWN',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'campaigns:read',
      'activities:read_assigned',
      'executions:create_own',
      'tasks:read_own',
      'tasks:update_own',
      'reports:create',
      'reports:read_own',
      'reports:update_own',
      'issues:create',
      'communications:read',
    ],
  },

  // ===== EKSTERNAL (BACA-SAJA) =====
  {
    code: 'AUDITOR',
    name: 'Auditor Eksternal',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: true,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'analytics:read',
      'budget:read',
      'campaigns:read',
      'reports:read',
      'audit:read',
    ],
  },
  {
    code: 'DONOR',
    name: 'Donor / Mitra',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: true,
    allowPii: false,
    permissions: ['dashboard:read', 'analytics:read', 'campaigns:read'],
  },
];

/**
 * Peta migrasi role lama -> role baru (dipakai seed.js untuk memindahkan user
 * di database yang sudah ada sebelum role lama dihapus).
 */
const LEGACY_ROLE_MIGRATION = {
  ADMINISTRATOR: 'SUPER_ADMIN',
  BENDAHARA: 'BENDAHARA_WILAYAH',
  FINANCE_MAKER: 'BENDAHARA_WILAYAH',
  BENDAHARA_UNIT: 'BENDAHARA_WILAYAH',
  SEKRETARIS_UNIT: 'SEKRETARIS_WILAYAH',
  KOORDINATOR: 'KOORDINATOR_WILAYAH',
  UNIT_COORDINATOR: 'KOORDINATOR_WILAYAH',
  PIC_LOGISTIK: 'KOORDINATOR_WILAYAH',
  ME_OFFICER: 'MANAJEMEN',
  DATA_VERIFIER: 'FIELD_SUPERVISOR',
  DATA_ENTRY: 'SEKRETARIS_WILAYAH',
};

module.exports = { DEFAULT_ROLES_V3, LEGACY_ROLE_MIGRATION };
