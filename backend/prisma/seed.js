const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const SUBSCRIPTION_PLANS = [
  {
    code: 'STARTER',
    name: 'Starter Plan',
    maxUsers: 15,
    maxUnits: 5,
    maxStorageGb: 2,
    monthlyPrice: 0,
    features: { impersonation: false, customRoles: false, exportCsv: true },
  },
  {
    code: 'PRO',
    name: 'Pro Plan',
    maxUsers: 100,
    maxUnits: 30,
    maxStorageGb: 25,
    monthlyPrice: 750000,
    features: { impersonation: true, customRoles: true, exportCsv: true },
  },
  {
    code: 'ENTERPRISE',
    name: 'Enterprise Plan',
    maxUsers: 1000,
    maxUnits: 250,
    maxStorageGb: 200,
    monthlyPrice: 2500000,
    features: { impersonation: true, customRoles: true, exportCsv: true, sla: true },
  },
];

const DEFAULT_ROLES = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: ['*'],
  },
  {
    code: 'ADMINISTRATOR',
    name: 'Administrator',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: [
      'units:read',
      'units:manage',
      'users:read',
      'users:manage',
      'roles:read',
      'data:read',
      'data:manage',
      'budget:read',
      'budget:manage',
      'resident:read',
      'resident:manage',
      'events:read',
      'events:manage',
      'resources:read',
      'resources:manage',
      'reports:read',
      'dashboard:read',
    ],
  },
  {
    code: 'ADMIN_WILAYAH',
    name: 'Admin Wilayah',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: [
      'units:read',
      'units:manage',
      'users:read',
      'users:manage',
      'roles:read',
      'tasks:read',
      'events:read',
      'events:manage',
      'resources:read',
      'resources:manage',
      'resident:read',
      'dashboard:read',
    ],
  },
  {
    code: 'BENDAHARA',
    name: 'Bendahara',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: ['budget:read', 'budget:manage', 'dashboard:read', 'analytics:read'],
  },
  {
    code: 'PIC_LOGISTIK',
    name: 'PIC Logistik',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: ['resources:read', 'resources:manage', 'events:read', 'dashboard:read'],
  },
  {
    code: 'DATA_VERIFIER',
    name: 'Verifikator Data',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: ['resident:read', 'resident:manage', 'resident:verify', 'dashboard:read'],
  },
  {
    code: 'MANAJEMEN',
    name: 'Manajemen',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: [
      'dashboard:read',
      'analytics:read',
      'analytics:export',
      'budget:read',
      'reports:read',
      'communications:read',
      'communications:create',
    ],
  },
  {
    code: 'KOORDINATOR_WILAYAH',
    name: 'Koordinator Wilayah',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: [
      'dashboard:read',
      'units:read',
      'users:read',
      'resident:read',
      'tasks:read',
      'tasks:manage',
      'events:read',
      'events:manage',
      'resources:read',
      'resources:manage',
      'reports:read',
      'reports:verify',
      'communications:read',
      'communications:create',
    ],
  },
  {
    code: 'OPERATOR',
    name: 'Operator',
    scopeLevel: 'OWN',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: [
      'dashboard:read',
      'resident:read',
      'tasks:read_own',
      'tasks:update_own',
      'reports:create',
      'reports:read_own',
      'reports:update_own',
      'communications:read',
    ],
  },
  {
    code: 'AUDITOR',
    name: 'Auditor Eksternal',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: true,
    allowPii: false,
    permissions: ['dashboard:read', 'analytics:read', 'budget:read', 'reports:read', 'audit:read'],
  },
  {
    code: 'DONOR',
    name: 'Donor / Mitra',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: true,
    allowPii: false,
    permissions: ['dashboard:read', 'analytics:read'],
  },
];

async function upsertRolesForOrg(organizationId) {
  const roleMap = {};
  for (const r of DEFAULT_ROLES) {
    const role = await prisma.role.upsert({
      where: {
        organizationId_code: { organizationId, code: r.code },
      },
      update: {
        name: r.name,
        scopeLevel: r.scopeLevel,
        isSystem: r.isSystem,
        isExternal: r.isExternal,
        allowPii: r.allowPii,
        permissions: r.permissions,
      },
      create: {
        organizationId,
        code: r.code,
        name: r.name,
        scopeLevel: r.scopeLevel,
        isSystem: r.isSystem,
        isExternal: r.isExternal,
        allowPii: r.allowPii,
        permissions: r.permissions,
      },
    });
    roleMap[r.code] = role;
  }
  return roleMap;
}

async function assignUserAccess({ organizationId, userId, roleId, unitId, includeChildren = true }) {
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId, roleId } },
    update: { isPrimary: true },
    create: {
      organizationId,
      userId,
      roleId,
      isPrimary: true,
    },
  });

  if (unitId) {
    const existingScope = await prisma.userUnitScope.findFirst({
      where: { userId, unitId, roleId },
    });
    if (!existingScope) {
      await prisma.userUnitScope.create({
        data: {
          organizationId,
          userId,
          unitId,
          roleId,
          includeChildren,
          isPrimary: true,
        },
      });
    }
  }
}

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Subscription Plans
  const planMap = {};
  for (const p of SUBSCRIPTION_PLANS) {
    const plan = await prisma.subscriptionPlan.upsert({
      where: { code: p.code },
      update: {
        name: p.name,
        maxUsers: p.maxUsers,
        maxUnits: p.maxUnits,
        maxStorageGb: p.maxStorageGb,
        monthlyPrice: p.monthlyPrice,
        features: p.features,
      },
      create: p,
    });
    planMap[p.code] = plan;
  }

  // 2. Platform Staff Users (Global - tanpa organizationId)
  const platformUsers = [
    { email: 'owner@lumbungplus.id', fullName: 'Platform Owner', platformRole: 'PLATFORM_OWNER' },
    { email: 'support@lumbungplus.id', fullName: 'Platform Support', platformRole: 'PLATFORM_SUPPORT' },
    { email: 'billing@lumbungplus.id', fullName: 'Billing Admin', platformRole: 'BILLING_ADMIN' },
  ];

  for (const pu of platformUsers) {
    await prisma.user.upsert({
      where: { email: pu.email },
      update: { fullName: pu.fullName, platformRole: pu.platformRole, isActive: true },
      create: {
        email: pu.email,
        passwordHash,
        fullName: pu.fullName,
        platformRole: pu.platformRole,
        isActive: true,
      },
    });
  }

  // 3. Organisasi 1: LUMBUNG-DEMO
  const org1 = await prisma.organization.upsert({
    where: { code: 'LUMBUNG-DEMO' },
    update: {},
    create: {
      code: 'LUMBUNG-DEMO',
      name: 'Lumbung Plus Demo Org',
      status: 'ACTIVE',
    },
  });

  await prisma.organizationSubscription.upsert({
    where: { organizationId: org1.id },
    update: { planId: planMap.PRO.id, status: 'ACTIVE' },
    create: {
      organizationId: org1.id,
      planId: planMap.PRO.id,
      status: 'ACTIVE',
    },
  });

  const org1Roles = await upsertRolesForOrg(org1.id);

  // Unit-Tree dengan materialized path & depth
  const unitPusat = await prisma.orgUnit.upsert({
    where: { organizationId_code: { organizationId: org1.id, code: 'UNIT-PUSAT' } },
    update: { path: '/UNIT-PUSAT/', depth: 0 },
    create: {
      organizationId: org1.id,
      code: 'UNIT-PUSAT',
      name: 'Unit Pusat',
      unitType: 'HEADQUARTERS',
      path: '/UNIT-PUSAT/',
      depth: 0,
    },
  });

  const unitJabar = await prisma.orgUnit.upsert({
    where: { organizationId_code: { organizationId: org1.id, code: 'UNIT-JABAR' } },
    update: { parentId: unitPusat.id, path: '/UNIT-PUSAT/UNIT-JABAR/', depth: 1 },
    create: {
      organizationId: org1.id,
      parentId: unitPusat.id,
      code: 'UNIT-JABAR',
      name: 'Jawa Barat',
      unitType: 'REGION',
      path: '/UNIT-PUSAT/UNIT-JABAR/',
      depth: 1,
    },
  });

  const unitBandung = await prisma.orgUnit.upsert({
    where: { organizationId_code: { organizationId: org1.id, code: 'UNIT-BANDUNG' } },
    update: { parentId: unitJabar.id, path: '/UNIT-PUSAT/UNIT-JABAR/UNIT-BANDUNG/', depth: 2 },
    create: {
      organizationId: org1.id,
      parentId: unitJabar.id,
      code: 'UNIT-BANDUNG',
      name: 'Posko Bandung Raya',
      unitType: 'FIELD',
      path: '/UNIT-PUSAT/UNIT-JABAR/UNIT-BANDUNG/',
      depth: 2,
    },
  });

  const unitJateng = await prisma.orgUnit.upsert({
    where: { organizationId_code: { organizationId: org1.id, code: 'UNIT-JATENG' } },
    update: { parentId: unitPusat.id, path: '/UNIT-PUSAT/UNIT-JATENG/', depth: 1 },
    create: {
      organizationId: org1.id,
      parentId: unitPusat.id,
      code: 'UNIT-JATENG',
      name: 'Jawa Tengah',
      unitType: 'REGION',
      path: '/UNIT-PUSAT/UNIT-JATENG/',
      depth: 1,
    },
  });

  // Users Organisasi 1 (seluruh role V2)
  const org1UsersDef = [
    { email: 'superadmin@demo.lumbungplus.id', fullName: 'Rendra Wijaya', roleCode: 'SUPER_ADMIN', unitId: unitPusat.id },
    { email: 'admin@demo.lumbungplus.id', fullName: 'Ayu Lestari', roleCode: 'ADMINISTRATOR', unitId: unitPusat.id },
    { email: 'adminwilayah@demo.lumbungplus.id', fullName: 'Rizky Maulana', roleCode: 'ADMIN_WILAYAH', unitId: unitJabar.id },
    { email: 'bendahara@demo.lumbungplus.id', fullName: 'Siti Rahmawati', roleCode: 'BENDAHARA', unitId: unitPusat.id },
    { email: 'logistik@demo.lumbungplus.id', fullName: 'Hendra Gunawan', roleCode: 'PIC_LOGISTIK', unitId: unitJabar.id },
    { email: 'verifier@demo.lumbungplus.id', fullName: 'Dewi Anggraini', roleCode: 'DATA_VERIFIER', unitId: unitJabar.id },
    { email: 'manajemen@demo.lumbungplus.id', fullName: 'Dimas Putra', roleCode: 'MANAJEMEN', unitId: unitPusat.id },
    { email: 'koordinator@demo.lumbungplus.id', fullName: 'Nadia Permata', roleCode: 'KOORDINATOR_WILAYAH', unitId: unitJabar.id },
    { email: 'operator@demo.lumbungplus.id', fullName: 'Fajar Pratama', roleCode: 'OPERATOR', unitId: unitBandung.id },
    { email: 'auditor@demo.lumbungplus.id', fullName: 'Budi Santoso (Auditor)', roleCode: 'AUDITOR', unitId: unitPusat.id },
    { email: 'donor@demo.lumbungplus.id', fullName: 'Mitra Nusantara (Donor)', roleCode: 'DONOR', unitId: unitPusat.id },
  ];

  const org1Users = {};
  for (const u of org1UsersDef) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, organizationId: org1.id, isActive: true },
      create: {
        organizationId: org1.id,
        email: u.email,
        passwordHash,
        fullName: u.fullName,
        platformRole: 'NONE',
        isActive: true,
      },
    });
    await assignUserAccess({
      organizationId: org1.id,
      userId: user.id,
      roleId: org1Roles[u.roleCode].id,
      unitId: u.unitId,
    });
    org1Users[u.email] = user;
  }

  // Contoh User Multi-Role & Multi-Unit (Koordinator Wilayah di Jabar & Jateng + PIC Logistik)
  const multiUser = await prisma.user.upsert({
    where: { email: 'multirole@demo.lumbungplus.id' },
    update: { fullName: 'Arif Hidayat (Multi-Role)', organizationId: org1.id, isActive: true },
    create: {
      organizationId: org1.id,
      email: 'multirole@demo.lumbungplus.id',
      passwordHash,
      fullName: 'Arif Hidayat (Multi-Role)',
      platformRole: 'NONE',
      isActive: true,
    },
  });
  await assignUserAccess({
    organizationId: org1.id,
    userId: multiUser.id,
    roleId: org1Roles.KOORDINATOR_WILAYAH.id,
    unitId: unitJabar.id,
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: multiUser.id, roleId: org1Roles.PIC_LOGISTIK.id } },
    update: {},
    create: {
      organizationId: org1.id,
      userId: multiUser.id,
      roleId: org1Roles.PIC_LOGISTIK.id,
      isPrimary: false,
    },
  });
  const multiJatengScope = await prisma.userUnitScope.findFirst({
    where: { userId: multiUser.id, unitId: unitJateng.id, roleId: org1Roles.KOORDINATOR_WILAYAH.id },
  });
  if (!multiJatengScope) {
    await prisma.userUnitScope.create({
      data: {
        organizationId: org1.id,
        userId: multiUser.id,
        unitId: unitJateng.id,
        roleId: org1Roles.KOORDINATOR_WILAYAH.id,
        includeChildren: true,
        isPrimary: false,
      },
    });
  }

  // Seed Data Operasional Org 1 (idempoten)
  const adminUser = org1Users['superadmin@demo.lumbungplus.id'];
  const koordinatorUser = org1Users['koordinator@demo.lumbungplus.id'];
  const operatorUser = org1Users['operator@demo.lumbungplus.id'];

  const existingEvents = await prisma.event.count({ where: { organizationId: org1.id } });
  if (existingEvents === 0) {
    const event1 = await prisma.event.create({
      data: {
        organizationId: org1.id,
        unitId: unitBandung.id,
        picUserId: koordinatorUser.id,
        title: 'Distribusi Paket Logistik Kab. Bandung',
        location: 'Posko Coblong, Kota Bandung',
        startAt: new Date(Date.now() + 86400000 * 1),
        description: 'Pengiriman 1.200 paket logistik dasar ke titik posko wilayah Jawa Barat.',
      },
    });

    const event2 = await prisma.event.create({
      data: {
        organizationId: org1.id,
        unitId: unitJateng.id,
        picUserId: adminUser.id,
        title: 'Pendataan Lapangan Kota Semarang',
        location: 'Kec. Tembalang, Semarang',
        startAt: new Date(Date.now() + 86400000 * 3),
        description: 'Validasi data penduduk prioritas tinggi dan perangkat pendataan.',
      },
    });

    await prisma.task.createMany({
      data: [
        {
          organizationId: org1.id,
          unitId: unitBandung.id,
          assigneeId: operatorUser.id,
          eventId: event1.id,
          title: 'Verifikasi penerimaan 1.200 paket logistik',
          dueAt: new Date(Date.now() + 86400000 * 2),
          status: 'IN_PROGRESS',
        },
        {
          organizationId: org1.id,
          unitId: unitJabar.id,
          assigneeId: operatorUser.id,
          eventId: event1.id,
          title: 'Pendataan 320 KK Kec. Cibinong',
          dueAt: new Date(Date.now() - 86400000 * 1),
          status: 'DONE',
        },
        {
          organizationId: org1.id,
          unitId: unitJateng.id,
          assigneeId: koordinatorUser.id,
          eventId: event2.id,
          title: 'Koordinasi perangkat pendataan Semarang',
          dueAt: new Date(Date.now() + 86400000 * 4),
          status: 'TODO',
        },
      ],
    });

    const resPaket = await prisma.resource.create({
      data: {
        organizationId: org1.id,
        unitId: unitBandung.id,
        name: 'Paket Logistik Dasar',
        category: 'Logistik',
        stockQty: 12400,
        unitMeasure: 'paket',
      },
    });

    const resPerangkat = await prisma.resource.create({
      data: {
        organizationId: org1.id,
        unitId: unitJateng.id,
        name: 'Perangkat Pendataan',
        category: 'Perangkat',
        stockQty: 450,
        unitMeasure: 'unit',
      },
    });

    await prisma.resourceUsage.createMany({
      data: [
        {
          organizationId: org1.id,
          resourceId: resPaket.id,
          eventId: event1.id,
          recordedBy: koordinatorUser.id,
          qtyUsed: 1200,
          notes: 'Distribusi tahap 1 Bandung Raya',
        },
        {
          organizationId: org1.id,
          resourceId: resPerangkat.id,
          eventId: event2.id,
          recordedBy: adminUser.id,
          qtyUsed: 60,
          notes: 'Alokasi perangkat tim Semarang',
        },
      ],
    });

    await prisma.fieldReport.createMany({
      data: [
        {
          organizationId: org1.id,
          unitId: unitBandung.id,
          userId: operatorUser.id,
          eventId: event1.id,
          summary: 'Pendataan 320 KK di Bandung Raya selesai dan seluruh dokumen tervalidasi.',
          attachments: [],
          status: 'VALIDATED',
          verifiedBy: koordinatorUser.id,
          verifiedAt: new Date(),
        },
        {
          organizationId: org1.id,
          unitId: unitJabar.id,
          userId: operatorUser.id,
          eventId: event1.id,
          summary: 'Distribusi paket logistik tahap awal tiba di Posko Coblong, Kota Bandung.',
          attachments: [],
          status: 'SUBMITTED',
        },
        {
          organizationId: org1.id,
          unitId: unitJateng.id,
          userId: operatorUser.id,
          eventId: event2.id,
          summary: 'Sinkronisasi 18 perangkat pendataan tertunda di Semarang.',
          attachments: [],
          status: 'REVISION',
          reviewNote: 'Mohon lampirkan daftar nomor seri perangkat yang terkendala.',
          verifiedBy: koordinatorUser.id,
          verifiedAt: new Date(),
        },
      ],
    });

    await prisma.dataRecord.createMany({
      data: [
        {
          organizationId: org1.id,
          unitId: unitPusat.id,
          createdBy: adminUser.id,
          category: 'BUDGET',
          containsPii: false,
          payload: { name: 'Mobilisasi & Transportasi Lapangan', planned: 1800000000, realized: 1404000000, status: 'Perlu Pantauan' },
        },
        {
          organizationId: org1.id,
          unitId: unitPusat.id,
          createdBy: adminUser.id,
          category: 'BUDGET',
          containsPii: false,
          payload: { name: 'Pengadaan Logistik & Material', planned: 1500000000, realized: 1080000000, status: 'Sesuai Rencana' },
        },
        {
          organizationId: org1.id,
          unitId: unitBandung.id,
          createdBy: koordinatorUser.id,
          category: 'RESIDENT',
          containsPii: true,
          payload: {
            nik: '3201012345670004',
            noHp: '081234567890',
            name: 'Rina Kurniawati',
            domicile: 'Coblong, Kota Bandung',
            province: 'Jawa Barat',
            category: 'Prioritas Tinggi',
            need: 'Kebutuhan pangan & kesehatan',
            officer: 'Nadia Permata',
            status: 'Terverifikasi',
          },
        },
        {
          organizationId: org1.id,
          unitId: unitJateng.id,
          createdBy: adminUser.id,
          category: 'RESIDENT',
          containsPii: true,
          payload: {
            nik: '3374098765430027',
            noHp: '081987654321',
            name: 'Dewi Anggraini',
            domicile: 'Tembalang, Semarang',
            province: 'Jawa Tengah',
            category: 'Prioritas Tinggi',
            need: 'Kebutuhan pendidikan',
            officer: 'Ayu Lestari',
            status: 'Menunggu Validasi',
          },
        },
      ],
    });

    await prisma.communication.create({
      data: {
        organizationId: org1.id,
        senderId: koordinatorUser.id,
        targetUnitId: unitJabar.id,
        title: 'Koordinasi Distribusi Tahap 1',
        message: 'Harap seluruh operator melaporkan bukti foto serah terima logistik maksimal pukul 17.00 WIB.',
      },
    });
  }

  // 4. Organisasi 2: NUSANTARA-ORG (isolasi multi-tenant)
  const org2 = await prisma.organization.upsert({
    where: { code: 'NUSANTARA-ORG' },
    update: {},
    create: {
      code: 'NUSANTARA-ORG',
      name: 'Relawan Nusantara Sejahtera',
      status: 'ACTIVE',
    },
  });

  await prisma.organizationSubscription.upsert({
    where: { organizationId: org2.id },
    update: { planId: planMap.STARTER.id, status: 'TRIAL' },
    create: {
      organizationId: org2.id,
      planId: planMap.STARTER.id,
      status: 'TRIAL',
    },
  });

  const org2Roles = await upsertRolesForOrg(org2.id);

  const org2UnitPusat = await prisma.orgUnit.upsert({
    where: { organizationId_code: { organizationId: org2.id, code: 'NUS-PUSAT' } },
    update: { path: '/NUS-PUSAT/', depth: 0 },
    create: {
      organizationId: org2.id,
      code: 'NUS-PUSAT',
      name: 'Markas Pusat Nusantara',
      unitType: 'HEADQUARTERS',
      path: '/NUS-PUSAT/',
      depth: 0,
    },
  });

  const org2UnitSulsel = await prisma.orgUnit.upsert({
    where: { organizationId_code: { organizationId: org2.id, code: 'NUS-SULSEL' } },
    update: { parentId: org2UnitPusat.id, path: '/NUS-PUSAT/NUS-SULSEL/', depth: 1 },
    create: {
      organizationId: org2.id,
      parentId: org2UnitPusat.id,
      code: 'NUS-SULSEL',
      name: 'Sulawesi Selatan',
      unitType: 'REGION',
      path: '/NUS-PUSAT/NUS-SULSEL/',
      depth: 1,
    },
  });

  const org2Admin = await prisma.user.upsert({
    where: { email: 'superadmin@nusantara.lumbungplus.id' },
    update: { fullName: 'Bima Sakti (Org 2)', organizationId: org2.id, isActive: true },
    create: {
      organizationId: org2.id,
      email: 'superadmin@nusantara.lumbungplus.id',
      passwordHash,
      fullName: 'Bima Sakti (Org 2)',
      platformRole: 'NONE',
      isActive: true,
    },
  });
  await assignUserAccess({
    organizationId: org2.id,
    userId: org2Admin.id,
    roleId: org2Roles.SUPER_ADMIN.id,
    unitId: org2UnitPusat.id,
  });

  const org2Op = await prisma.user.upsert({
    where: { email: 'operator@nusantara.lumbungplus.id' },
    update: { fullName: 'Sari Dewi (Org 2)', organizationId: org2.id, isActive: true },
    create: {
      organizationId: org2.id,
      email: 'operator@nusantara.lumbungplus.id',
      passwordHash,
      fullName: 'Sari Dewi (Org 2)',
      platformRole: 'NONE',
      isActive: true,
    },
  });
  await assignUserAccess({
    organizationId: org2.id,
    userId: org2Op.id,
    roleId: org2Roles.OPERATOR.id,
    unitId: org2UnitSulsel.id,
  });

  const existingOrg2Reports = await prisma.fieldReport.count({ where: { organizationId: org2.id } });
  if (existingOrg2Reports === 0) {
    await prisma.resource.create({
      data: {
        organizationId: org2.id,
        unitId: org2UnitSulsel.id,
        name: 'Paket Pangan Makassar',
        category: 'Logistik',
        stockQty: 3200,
        unitMeasure: 'paket',
      },
    });
    await prisma.fieldReport.create({
      data: {
        organizationId: org2.id,
        unitId: org2UnitSulsel.id,
        userId: org2Op.id,
        summary: 'Penyaluran awal 500 paket pangan di Posko Makassar berjalan lancar.',
        attachments: [],
        status: 'SUBMITTED',
      },
    });
    await prisma.dataRecord.create({
      data: {
        organizationId: org2.id,
        unitId: org2UnitPusat.id,
        createdBy: org2Admin.id,
        category: 'BUDGET',
        containsPii: false,
        payload: { name: 'Operasional Wilayah Timur', planned: 500000000, realized: 175000000, status: 'Sesuai Rencana' },
      },
    });
  }

  console.log('Seed V2 selesai (3 plan SaaS, 3 akun Platform, 2 organisasi, 11 role V2). Password default: Password123!');
}

main()
  .catch((err) => {
    console.error('Seed gagal:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
