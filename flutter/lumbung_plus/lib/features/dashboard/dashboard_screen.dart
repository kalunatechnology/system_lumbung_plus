import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth/rbac_config.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

/// Dasbor Umum — disesuaikan 100% dengan Dasbor Umum.svg (2x2 White KPI Cards + Ringkasan Aktivitas).
class DashboardScreen extends ConsumerStatefulWidget {
  const DashboardScreen({super.key});

  @override
  ConsumerState<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends ConsumerState<DashboardScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic> _data = {};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ref.read(apiClientProvider).dio.get('/analytics/dashboard');
      final raw = res.data is Map ? (res.data['data'] ?? res.data) : <String, dynamic>{};
      setState(() {
        _data = raw is Map ? Map<String, dynamic>.from(raw) : {};
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = ApiClient.extractErrorMessage(e);
        _loading = false;
      });
    }
  }

  int _readInt(List<String> keys) {
    final summary = _data['summary'] is Map ? _data['summary'] as Map : _data;
    for (final k in keys) {
      final v = summary[k] ?? _data[k];
      if (v is num) return v.toInt();
      if (v != null && int.tryParse(v.toString()) != null) return int.parse(v.toString());
    }
    return 0;
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    if (_loading) return const LumbungLoading(message: 'Memuat ringkasan dasbor...');
    if (_error != null) return LumbungErrorView(message: _error!, onRetry: _load);

    final totalResidents = _readInt(['totalResidents', 'residents', 'totalDataRecords']);
    final totalUsers = _readInt(['totalUsers', 'teamCount', 'members']);
    final totalCampaigns = _readInt(['totalCampaigns', 'campaigns', 'activeCampaigns']);
    final totalReports = _readInt(['totalReports', 'reports', 'submittedReports']);
    final recentReports = (_data['recentReports'] as List?) ?? (_data['reports'] as List?) ?? [];
    final quickLinks = RbacConfig.visibleNavForRole(user?.roleCode ?? 'OPERATOR')
        .where((e) => e.route != '/dashboard')
        .take(4)
        .toList();

    return RefreshIndicator(
      color: AppColors.primaryDark,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // 2x2 White KPI Cards sesuai Dasbor Umum.svg (185.5x169, rx=17.5, icon box 30x30 kanan atas)
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.08,
            children: [
              KpiCard(
                label: 'Total Data\nPenduduk',
                value: '$totalResidents',
                subtitle: 'Terdata di cakupan unit',
                icon: Icons.storage_outlined,
              ),
              KpiCard(
                label: 'Anggota\nTim Aktif',
                value: '$totalUsers',
                subtitle: 'Personel siap bertugas',
                icon: Icons.groups_outlined,
              ),
              KpiCard(
                label: 'Kampanye\nAktif',
                value: '$totalCampaigns',
                subtitle: 'Program berjalan',
                icon: Icons.campaign_outlined,
              ),
              KpiCard(
                label: 'Laporan\nMasuk',
                value: '$totalReports',
                subtitle: 'Dokumentasi lapangan',
                icon: Icons.description_outlined,
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Kartu Putih Utama: Akses Cepat & Status Akun
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SectionHeader(
                  title: 'Akses Cepat Modul',
                  subtitle:
                      '${user?.name ?? 'Pengguna'} • ${RbacConfig.formatRoleLabel(user?.roleCode ?? 'OPERATOR')}',
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: quickLinks.map((nav) {
                    return InkWell(
                      onTap: () => context.go(nav.route),
                      borderRadius: BorderRadius.circular(10),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                        decoration: BoxDecoration(
                          color: AppColors.inputBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppColors.border, width: 0.8),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(nav.icon, size: 16, color: AppColors.primaryDark),
                            const SizedBox(width: 6),
                            Text(
                              nav.label,
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w500,
                                color: AppColors.textPrimary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Kartu Putih Utama: Aktivitas & Laporan Terbaru
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SectionHeader(
                  title: 'Laporan & Aktivitas Terbaru',
                  trailing: OutlinedButton(
                    onPressed: () => context.go('/dashboard/laporan'),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      minimumSize: const Size(0, 34),
                      side: const BorderSide(color: AppColors.border, width: 0.9),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(11.5),
                      ),
                    ),
                    child: const Text(
                      'Lihat Semua Laporan',
                      style: TextStyle(color: AppColors.primaryDark, fontSize: 12),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                if (recentReports.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 16),
                    child: Center(
                      child: Text(
                        'Belum ada laporan terbaru dalam cakupan unit Anda.',
                        style: TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                      ),
                    ),
                  )
                else
                  ...recentReports.take(6).whereType<Map>().map((rep) {
                    final status = (rep['status'] ?? 'SUBMITTED').toString().toUpperCase();
                    final tone = status == 'APPROVED'
                        ? BadgeTone.green
                        : status == 'REJECTED' || status == 'REVISION_REQUESTED'
                            ? BadgeTone.red
                            : BadgeTone.amber;
                    return InkWell(
                      onTap: () => context.go('/dashboard/laporan'),
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 11),
                        decoration: const BoxDecoration(
                          border: Border(top: BorderSide(color: AppColors.border, width: 0.6)),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    (rep['title'] ?? rep['event']?['title'] ?? 'Laporan Kegiatan')
                                        .toString(),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    '${rep['author']?['name'] ?? rep['user']?['name'] ?? 'Petugas'} • ${formatShortDate(rep['createdAt']?.toString())}',
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      color: AppColors.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            StatusBadge(label: status, tone: tone),
                          ],
                        ),
                      ),
                    );
                  }),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
