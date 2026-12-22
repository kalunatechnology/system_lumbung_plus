const prisma = require('../../config/prisma');
const { buildScopeFilter } = require('../../utils/accessControl');

function hasPerm(user, ...perms) {
  const list = user?.permissions || [];
  if (list.includes('*')) return true;
  return perms.some((p) => list.includes(p));
}

async function getActionableNotifications(organizationId, user) {
  const items = [];
  const allowedUnits = Array.isArray(user?.allowedUnitIds) ? user.allowedUnitIds : [];
  const isOrg = user?.effectiveScopeLevel === 'ORG';

  // 1. Tugas Pribadi (Operator / Assignee)
  if (hasPerm(user, 'tasks:read_own', 'tasks:update_own', 'tasks:read', 'tasks:manage')) {
    const myPendingTasks = await prisma.task.count({
      where: {
        organizationId,
        assigneeId: user.id,
        status: { in: ['TODO', 'IN_PROGRESS'] },
      },
    });
    if (myPendingTasks > 0) {
      items.push({
        id: 'my-pending-tasks',
        type: 'TASK_ASSIGNED',
        priority: 'HIGH',
        fromRole: 'Koordinator / Manager',
        targetRole: user.roleCode,
        title: `${myPendingTasks} Tugas Lapangan Menunggu Penyelesaian`,
        description: 'Anda ditugaskan menyelesaikan pekerjaan operasional. Perbarui progres menjadi Sedang Berjalan atau Selesai.',
        actionLabel: 'Lihat Tugas di Dasbor',
        actionHref: '/dashboard#tugas-saya',
        count: myPendingTasks,
      });
    }
  }

  // 2. Laporan Perlu Revisi (Field Supervisor -> Operator)
  if (hasPerm(user, 'reports:update_own', 'reports:create')) {
    const revisionCount = await prisma.fieldReport.count({
      where: {
        organizationId,
        userId: user.id,
        status: 'REVISION',
      },
    });
    if (revisionCount > 0) {
      items.push({
        id: 'my-revision-reports',
        type: 'REPORT_REVISION',
        priority: 'HIGH',
        fromRole: 'Field Supervisor',
        targetRole: user.roleCode,
        title: `${revisionCount} Laporan Dikembalikan untuk Revisi`,
        description: 'Field Supervisor meminta perbaikan pada laporan Anda. Perbaiki dan kirim ulang (resubmit).',
        actionLabel: 'Perbaiki Laporan',
        actionHref: '/dashboard/laporan',
        count: revisionCount,
      });
    }
  }

  // 3. Laporan Menunggu Verifikasi (Operator -> Field Supervisor)
  if (hasPerm(user, 'reports:verify')) {
    const reportScope = buildScopeFilter(user, { ownerField: 'userId', unitField: 'unitId' });
    const submittedCount = await prisma.fieldReport.count({
      where: {
        organizationId,
        ...reportScope,
        status: 'SUBMITTED',
      },
    });
    if (submittedCount > 0) {
      items.push({
        id: 'pending-verify-reports',
        type: 'REPORT_VERIFY',
        priority: 'HIGH',
        fromRole: 'Petugas Lapangan (Operator)',
        targetRole: user.roleCode,
        title: `${submittedCount} Laporan Lapangan Menunggu Verifikasi`,
        description: 'Tinjau ringkasan & bukti lapangan lalu putuskan Validasi (VALIDATED) atau Minta Revisi.',
        actionLabel: 'Verifikasi Laporan',
        actionHref: '/dashboard/laporan',
        count: submittedCount,
      });
    }
  }

  // 4. Persetujuan Maker-Checker (Manager/Finance Maker -> Director/Finance Approver)
  if (hasPerm(user, 'approvals:decide', 'campaigns:approve_plan', 'expenses:approve')) {
    const pendingApprovals = await prisma.approval.count({
      where: {
        organizationId,
        status: 'PENDING',
        requesterId: { not: user.id }, // Anti-Self-Approval
      },
    });
    if (pendingApprovals > 0) {
      items.push({
        id: 'pending-approvals',
        type: 'APPROVAL_NEEDED',
        priority: 'HIGH',
        fromRole: 'Campaign Manager / Finance Maker',
        targetRole: user.roleCode,
        title: `${pendingApprovals} Pengajuan Menunggu Persetujuan Anda`,
        description: 'Tinjau pengajuan rencana atau adendum anggaran (Maker-Checker: pemohon berbeda dengan penyetuju).',
        actionLabel: 'Tinjau Persetujuan',
        actionHref: '/dashboard/kampanye',
        count: pendingApprovals,
      });
    }
  }

  // 5. Aktivitas Kampanye Siap Check-in (Manager/Koordinator -> Operator)
  if (hasPerm(user, 'executions:create_own') && !hasPerm(user, 'activities:manage')) {
    const approvedActs = await prisma.campaignActivity.count({
      where: {
        organizationId,
        status: 'APPROVED',
        ...(!isOrg && allowedUnits.length > 0 ? { unitId: { in: allowedUnits } } : {}),
      },
    });
    if (approvedActs > 0) {
      items.push({
        id: 'approved-activities',
        type: 'ACTIVITY_READY',
        priority: 'MEDIUM',
        fromRole: 'Campaign Manager / Koordinator',
        targetRole: user.roleCode,
        title: `${approvedActs} Aktivitas Kampanye Siap Check-in`,
        description: 'Aktivitas telah berstatus APPROVED. Lakukan Check-in + foto bukti saat tiba di lokasi.',
        actionLabel: 'Buka Kampanye',
        actionHref: '/dashboard/kampanye',
        count: approvedActs,
      });
    }
  }

  // 6. Kendala Lapangan Terbuka (Operator -> Koordinator / Manager)
  if (hasPerm(user, 'issues:manage', 'issues:update')) {
    const issueScope = buildScopeFilter(user, { ownerField: 'reportedBy', unitField: 'unitId' });
    const openIssues = await prisma.issueIncident.count({
      where: {
        organizationId,
        ...issueScope,
        status: { in: ['OPEN', 'IN_PROGRESS'] },
      },
    });
    if (openIssues > 0) {
      items.push({
        id: 'open-issues',
        type: 'ISSUE_OPEN',
        priority: 'MEDIUM',
        fromRole: 'Petugas Lapangan',
        targetRole: user.roleCode,
        title: `${openIssues} Kendala Lapangan Perlu Tindak Lanjut`,
        description: 'Segera tangani kendala operasional dan perbarui statusnya menjadi RESOLVED.',
        actionLabel: 'Tangani Kendala',
        actionHref: '/dashboard/kampanye',
        count: openIssues,
      });
    }
  }

  // 7. Komunikasi / Pengumuman Terbaru (7 hari terakhir)
  if (hasPerm(user, 'communications:read')) {
    const sevenDaysAgo = new Date(Date.now() - 86400000 * 7);
    const commWhere = {
      organizationId,
      createdAt: { gte: sevenDaysAgo },
      ...(!isOrg
        ? {
            OR: [
              { targetUnitId: null },
              ...(allowedUnits.length > 0 ? [{ targetUnitId: { in: allowedUnits } }] : []),
            ],
          }
        : {}),
    };
    const recentComms = await prisma.communication.findMany({
      where: commWhere,
      orderBy: { createdAt: 'desc' },
      take: 2,
      include: { sender: { select: { fullName: true } } },
    });
    for (const c of recentComms) {
      items.push({
        id: `comm-${c.id}`,
        type: 'COMMUNICATION',
        priority: 'INFO',
        fromRole: c.sender?.fullName || 'Pusat / Koordinator',
        targetRole: user.roleCode,
        title: c.title,
        description: c.message,
        actionLabel: 'Buka Dasbor',
        actionHref: '/dashboard',
        count: 1,
      });
    }
  }

  return {
    unreadCount: items.reduce((acc, it) => acc + (it.priority === 'INFO' ? 0 : it.count), 0),
    totalItems: items.length,
    items,
  };
}

module.exports = { getActionableNotifications };
