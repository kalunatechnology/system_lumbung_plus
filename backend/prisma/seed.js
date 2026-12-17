const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const DEFAULT_ROLES = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    permissions: ['*'],
  },
  {
    code: 'ADMINISTRATOR',
    name: 'Administrator',
    permissions: [
      'units:manage',
      'users:manage',
      'data:manage',
      'events:manage',
      'resources:manage',
      'dashboard:read',
    ],
  },
  {
    code: 'MANAJEMEN',
    name: 'Manajemen',
    permissions: [
      'dashboard:read',
      'analytics:read',
      'analytics:export',
      'communications:read',
      'communications:create',
      'reports:read',
    ],
  },
  {
    code: 'KOORDINATOR',
    name: 'Koordinator',
    permissions: [
      'data:read',
      'tasks:manage',
      'events:manage',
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
    permissions: [
      'data:read',
      'tasks:read_own',
      'tasks:update_own',
      'reports:create',
      'reports:read_own',
      'reports:update_own',
      'communications:read',
    ],
  },
];

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Platform Owner (Global - tanpa organizationId)
  await prisma.user.upsert({
    where: { email: 'owner@lumbungplus.id' },
    update: {},
    create: {
      email: 'owner@lumbungplus.id',
      passwordHash,
      fullName: 'Platform Owner',
      isPlatformOwner: true,
      isActive: true,
    },
  });

  // 2. Demo Tenant Organization
  const org = await prisma.organization.upsert({
    where: { code: 'LUMBUNG-DEMO' },
    update: {},
    create: {
      code: 'LUMBUNG-DEMO',
      name: 'Lumbung Plus Demo Org',
      status: 'ACTIVE',
    },
  });

  // 3. Default Roles untuk Demo Tenant
  const roleMap = {};
  for (const r of DEFAULT_ROLES) {
    const role = await prisma.role.upsert({
      where: {
        organizationId_code: {
          organizationId: org.id,
          code: r.code,
        },
      },
      update: { name: r.name, permissions: r.permissions },
      create: {
        organizationId: org.id,
        code: r.code,
        name: r.name,
        permissions: r.permissions,
      },
    });
    roleMap[r.code] = role;
  }

  // 4. Default Org Units
  const centralUnit = await prisma.orgUnit.upsert({
    where: {
      organizationId_code: { organizationId: org.id, code: 'UNIT-PUSAT' },
    },
    update: {},
    create: {
      organizationId: org.id,
      code: 'UNIT-PUSAT',
      name: 'Unit Pusat',
      unitType: 'HEADQUARTERS',
    },
  });

  const unitJabar = await prisma.orgUnit.upsert({
    where: {
      organizationId_code: { organizationId: org.id, code: 'UNIT-JABAR' },
    },
    update: {},
    create: {
      organizationId: org.id,
      parentId: centralUnit.id,
      code: 'UNIT-JABAR',
      name: 'Jawa Barat',
      unitType: 'REGION',
    },
  });

  const unitJateng = await prisma.orgUnit.upsert({
    where: {
      organizationId_code: { organizationId: org.id, code: 'UNIT-JATENG' },
    },
    update: {},
    create: {
      organizationId: org.id,
      parentId: centralUnit.id,
      code: 'UNIT-JATENG',
      name: 'Jawa Tengah',
      unitType: 'REGION',
    },
  });

  const unitJatim = await prisma.orgUnit.upsert({
    where: {
      organizationId_code: { organizationId: org.id, code: 'UNIT-JATIM' },
    },
    update: {},
    create: {
      organizationId: org.id,
      parentId: centralUnit.id,
      code: 'UNIT-JATIM',
      name: 'Jawa Timur',
      unitType: 'REGION',
    },
  });

  // 5. Sample Users untuk setiap Role Tenant
  const demoUsers = [
    {
      email: 'superadmin@demo.lumbungplus.id',
      fullName: 'Rendra Wijaya',
      roleId: roleMap.SUPER_ADMIN.id,
      unitId: centralUnit.id,
    },
    {
      email: 'admin@demo.lumbungplus.id',
      fullName: 'Ayu Lestari',
      roleId: roleMap.ADMINISTRATOR.id,
      unitId: centralUnit.id,
    },
    {
      email: 'manajemen@demo.lumbungplus.id',
      fullName: 'Dimas Putra',
      roleId: roleMap.MANAJEMEN.id,
      unitId: centralUnit.id,
    },
    {
      email: 'koordinator@demo.lumbungplus.id',
      fullName: 'Nadia Permata',
      roleId: roleMap.KOORDINATOR.id,
      unitId: unitJabar.id,
    },
    {
      email: 'operator@demo.lumbungplus.id',
      fullName: 'Fajar Pratama',
      roleId: roleMap.OPERATOR.id,
      unitId: unitJabar.id,
    },
  ];

  const userMap = {};
  for (const u of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, roleId: u.roleId, unitId: u.unitId },
      create: {
        organizationId: org.id,
        roleId: u.roleId,
        unitId: u.unitId,
        email: u.email,
        passwordHash,
        fullName: u.fullName,
        isPlatformOwner: false,
        isActive: true,
      },
    });
    userMap[u.email] = user;
  }

  const adminUser = userMap['superadmin@demo.lumbungplus.id'];
  const koordinatorUser = userMap['koordinator@demo.lumbungplus.id'];
  const operatorUser = userMap['operator@demo.lumbungplus.id'];

  // 6. Seed Data Operasional (hanya jika belum ada agar idempoten)
  const existingEvents = await prisma.event.count({ where: { organizationId: org.id } });
  if (existingEvents === 0) {
    const event1 = await prisma.event.create({
      data: {
        organizationId: org.id,
        unitId: unitJabar.id,
        picUserId: koordinatorUser.id,
        title: 'Distribusi Paket Logistik Kab. Bandung',
        location: 'Posko Coblong, Kota Bandung',
        startAt: new Date(Date.now() + 86400000 * 1),
        description: 'Pengiriman 1.200 paket logistik dasar ke titik posko wilayah Jawa Barat.',
      },
    });

    const event2 = await prisma.event.create({
      data: {
        organizationId: org.id,
        unitId: unitJateng.id,
        picUserId: adminUser.id,
        title: 'Pendataan Lapangan Kota Semarang',
        location: 'Kec. Tembalang, Semarang',
        startAt: new Date(Date.now() + 86400000 * 3),
        description: 'Validasi data penduduk prioritas tinggi dan perangkat pendataan.',
      },
    });

    // Tasks
    await prisma.task.createMany({
      data: [
        {
          organizationId: org.id,
          unitId: unitJabar.id,
          assigneeId: operatorUser.id,
          eventId: event1.id,
          title: 'Verifikasi penerimaan 1.200 paket logistik',
          dueAt: new Date(Date.now() + 86400000 * 2),
          status: 'IN_PROGRESS',
        },
        {
          organizationId: org.id,
          unitId: unitJabar.id,
          assigneeId: operatorUser.id,
          eventId: event1.id,
          title: 'Pendataan 320 KK Kec. Cibinong',
          dueAt: new Date(Date.now() - 86400000 * 1),
          status: 'DONE',
        },
        {
          organizationId: org.id,
          unitId: unitJateng.id,
          assigneeId: koordinatorUser.id,
          eventId: event2.id,
          title: 'Koordinasi perangkat pendataan Semarang',
          dueAt: new Date(Date.now() + 86400000 * 4),
          status: 'TODO',
        },
      ],
    });

    // Resources
    const resPaket = await prisma.resource.create({
      data: {
        organizationId: org.id,
        unitId: unitJabar.id,
        name: 'Paket Logistik Dasar',
        category: 'Logistik',
        stockQty: 12400,
        unitMeasure: 'paket',
      },
    });
    const resPerangkat = await prisma.resource.create({
      data: {
        organizationId: org.id,
        unitId: unitJateng.id,
        name: 'Perangkat Pendataan',
        category: 'Perangkat',
        stockQty: 450,
        unitMeasure: 'unit',
      },
    });
    await prisma.resource.create({
      data: {
        organizationId: org.id,
        unitId: unitJatim.id,
        name: 'Armada Operasional',
        category: 'Armada',
        stockQty: 68,
        unitMeasure: 'unit',
      },
    });

    await prisma.resourceUsage.create({
      data: {
        organizationId: org.id,
        resourceId: resPaket.id,
        eventId: event1.id,
        recordedBy: koordinatorUser.id,
        qtyUsed: 1200,
        notes: 'Distribusi tahap 1 Bandung Raya',
      },
    });
    await prisma.resourceUsage.create({
      data: {
        organizationId: org.id,
        resourceId: resPerangkat.id,
        eventId: event2.id,
        recordedBy: adminUser.id,
        qtyUsed: 60,
        notes: 'Alokasi perangkat tim Semarang',
      },
    });

    // Field Reports (mengikuti alur BPMN: VALIDATED, SUBMITTED, REVISION)
    await prisma.fieldReport.createMany({
      data: [
        {
          organizationId: org.id,
          unitId: unitJabar.id,
          userId: operatorUser.id,
          eventId: event1.id,
          summary: 'Pendataan 320 KK di Kec. Cibinong selesai dan seluruh dokumen tervalidasi.',
          attachments: [],
          status: 'VALIDATED',
          verifiedBy: koordinatorUser.id,
          verifiedAt: new Date(),
        },
        {
          organizationId: org.id,
          unitId: unitJabar.id,
          userId: operatorUser.id,
          eventId: event1.id,
          summary: 'Distribusi paket logistik tahap awal tiba di Posko Coblong, Kota Bandung.',
          attachments: [],
          status: 'SUBMITTED',
        },
        {
          organizationId: org.id,
          unitId: unitJateng.id,
          userId: operatorUser.id,
          eventId: event2.id,
          summary: 'Sinkronisasi 18 perangkat pendataan tertunda karena kendala sinyal wilayah selatan.',
          attachments: [],
          status: 'REVISION',
          reviewNote: 'Mohon lampirkan daftar nomor seri perangkat yang terkendala.',
          verifiedBy: koordinatorUser.id,
          verifiedAt: new Date(),
        },
      ],
    });

    // Data Records: BUDGET & RESIDENT
    await prisma.dataRecord.createMany({
      data: [
        {
          organizationId: org.id,
          unitId: centralUnit.id,
          createdBy: adminUser.id,
          category: 'BUDGET',
          payload: { name: 'Mobilisasi & Transportasi Lapangan', planned: 1800000000, realized: 1404000000, status: 'Perlu Pantauan' },
        },
        {
          organizationId: org.id,
          unitId: centralUnit.id,
          createdBy: adminUser.id,
          category: 'BUDGET',
          payload: { name: 'Pengadaan Logistik & Material', planned: 1500000000, realized: 1080000000, status: 'Sesuai Rencana' },
        },
        {
          organizationId: org.id,
          unitId: centralUnit.id,
          createdBy: adminUser.id,
          category: 'BUDGET',
          payload: { name: 'Operasional Posko Wilayah', planned: 1100000000, realized: 825000000, status: 'Sesuai Rencana' },
        },
        {
          organizationId: org.id,
          unitId: unitJabar.id,
          createdBy: koordinatorUser.id,
          category: 'RESIDENT',
          payload: {
            nik: '3201••••••••••04',
            name: 'Rina Kurniawati',
            domicile: 'Cibinong, Kab. Bogor',
            province: 'Jawa Barat',
            category: 'Prioritas Tinggi',
            need: 'Kebutuhan pangan & kesehatan',
            officer: 'Nadia Permata',
            status: 'Terverifikasi',
          },
        },
        {
          organizationId: org.id,
          unitId: unitJabar.id,
          createdBy: operatorUser.id,
          category: 'RESIDENT',
          payload: {
            nik: '3273••••••••••18',
            name: 'Ahmad Fauzi',
            domicile: 'Coblong, Kota Bandung',
            province: 'Jawa Barat',
            category: 'Terdampak Langsung',
            need: 'Dukungan usaha mikro',
            officer: 'Fajar Pratama',
            status: 'Terverifikasi',
          },
        },
        {
          organizationId: org.id,
          unitId: unitJateng.id,
          createdBy: adminUser.id,
          category: 'RESIDENT',
          payload: {
            nik: '3374••••••••••27',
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

    // Communications
    await prisma.communication.create({
      data: {
        organizationId: org.id,
        senderId: koordinatorUser.id,
        targetUnitId: unitJabar.id,
        title: 'Koordinasi Distribusi Tahap 1',
        message: 'Harap seluruh operator melaporkan bukti foto serah terima logistik maksimal pukul 17.00 WIB.',
      },
    });
  }

  // 7. Organisasi ke-2 (NUSANTARA-ORG) untuk uji isolasi multi-tenant
  const org2 = await prisma.organization.upsert({
    where: { code: 'NUSANTARA-ORG' },
    update: {},
    create: {
      code: 'NUSANTARA-ORG',
      name: 'Relawan Nusantara Sejahtera',
      status: 'ACTIVE',
    },
  });

  const org2RoleMap = {};
  for (const r of DEFAULT_ROLES) {
    const role = await prisma.role.upsert({
      where: {
        organizationId_code: { organizationId: org2.id, code: r.code },
      },
      update: { name: r.name, permissions: r.permissions },
      create: {
        organizationId: org2.id,
        code: r.code,
        name: r.name,
        permissions: r.permissions,
      },
    });
    org2RoleMap[r.code] = role;
  }

  const org2UnitPusat = await prisma.orgUnit.upsert({
    where: {
      organizationId_code: { organizationId: org2.id, code: 'NUS-PUSAT' },
    },
    update: {},
    create: {
      organizationId: org2.id,
      code: 'NUS-PUSAT',
      name: 'Markas Pusat Nusantara',
      unitType: 'HEADQUARTERS',
    },
  });

  const org2UnitSulawesi = await prisma.orgUnit.upsert({
    where: {
      organizationId_code: { organizationId: org2.id, code: 'NUS-SULSEL' },
    },
    update: {},
    create: {
      organizationId: org2.id,
      parentId: org2UnitPusat.id,
      code: 'NUS-SULSEL',
      name: 'Sulawesi Selatan',
      unitType: 'REGION',
    },
  });

  const org2Admin = await prisma.user.upsert({
    where: { email: 'superadmin@nusantara.lumbungplus.id' },
    update: { roleId: org2RoleMap.SUPER_ADMIN.id, unitId: org2UnitPusat.id },
    create: {
      organizationId: org2.id,
      roleId: org2RoleMap.SUPER_ADMIN.id,
      unitId: org2UnitPusat.id,
      email: 'superadmin@nusantara.lumbungplus.id',
      passwordHash,
      fullName: 'Bima Sakti (Org 2)',
      isPlatformOwner: false,
      isActive: true,
    },
  });

  const org2Op = await prisma.user.upsert({
    where: { email: 'operator@nusantara.lumbungplus.id' },
    update: { roleId: org2RoleMap.OPERATOR.id, unitId: org2UnitSulawesi.id },
    create: {
      organizationId: org2.id,
      roleId: org2RoleMap.OPERATOR.id,
      unitId: org2UnitSulawesi.id,
      email: 'operator@nusantara.lumbungplus.id',
      passwordHash,
      fullName: 'Sari Dewi (Org 2)',
      isPlatformOwner: false,
      isActive: true,
    },
  });

  const existingOrg2Reports = await prisma.fieldReport.count({
    where: { organizationId: org2.id },
  });
  if (existingOrg2Reports === 0) {
    await prisma.resource.create({
      data: {
        organizationId: org2.id,
        unitId: org2UnitSulawesi.id,
        name: 'Paket Pangan Makassar',
        category: 'Logistik',
        stockQty: 3200,
        unitMeasure: 'paket',
      },
    });
    await prisma.fieldReport.create({
      data: {
        organizationId: org2.id,
        unitId: org2UnitSulawesi.id,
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
        payload: {
          name: 'Operasional Wilayah Timur',
          planned: 500000000,
          realized: 175000000,
          status: 'Sesuai Rencana',
        },
      },
    });
  }

  console.log('Seed selesai (2 organisasi demo). Password default semua akun: Password123!');
}

main()
  .catch((err) => {
    console.error('Seed gagal:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
