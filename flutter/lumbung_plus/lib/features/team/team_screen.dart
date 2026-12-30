import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/rbac_config.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

/// Manajemen Tim (Manajemen Tim.svg) — direktori personel sesuai cakupan unit.
class TeamScreen extends ConsumerStatefulWidget {
  const TeamScreen({super.key});

  @override
  ConsumerState<TeamScreen> createState() => _TeamScreenState();
}

class _TeamScreenState extends ConsumerState<TeamScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _members = [];
  String _search = '';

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
      final res = await ref.read(apiClientProvider).dio.get('/ops/team');
      final raw = res.data is Map ? (res.data['data'] ?? res.data['members'] ?? []) : [];
      final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
      setState(() {
        _members = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = ApiClient.extractErrorMessage(e);
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const LumbungLoading(message: 'Memuat direktori tim...');
    if (_error != null) return LumbungErrorView(message: _error!, onRetry: _load);

    final filtered = _members.where((m) {
      if (_search.isEmpty) return true;
      final q = _search.toLowerCase();
      return (m['name'] ?? '').toString().toLowerCase().contains(q) ||
          (m['email'] ?? '').toString().toLowerCase().contains(q) ||
          (m['unitName'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    final activeCount = _members.where((m) => m['isActive'] != false).length;
    final totalDone = _members.fold<int>(
      0,
      (s, m) => s + (m['completedTasks'] is num ? (m['completedTasks'] as num).toInt() : 0),
    );
    final totalTasks = _members.fold<int>(
      0,
      (s, m) => s + (m['totalTasks'] is num ? (m['totalTasks'] as num).toInt() : 0),
    );

    return RefreshIndicator(
      color: AppColors.primaryDark,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          // 2x2 Dark Gradient KPI Cards sesuai Manajemen Tim.svg
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.15,
            children: [
              KpiCard(
                label: 'Total Anggota',
                value: '${_members.length}',
                icon: Icons.groups_outlined,
                darkGradient: true,
              ),
              KpiCard(
                label: 'Personel Aktif',
                value: '$activeCount',
                icon: Icons.verified_outlined,
                darkGradient: true,
              ),
              KpiCard(
                label: 'Tugas Selesai',
                value: '$totalDone',
                icon: Icons.task_alt_rounded,
                darkGradient: true,
              ),
              KpiCard(
                label: 'Total Penugasan',
                value: '$totalTasks',
                icon: Icons.assignment_outlined,
                darkGradient: true,
              ),
            ],
          ),
          const SizedBox(height: 16),
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SectionHeader(
                  title: 'Kinerja Tim & Penugasan Sub-Unit',
                  subtitle: '${filtered.length} anggota dalam cakupan',
                ),
                const SizedBox(height: 14),
                TextField(
                  onChanged: (v) => setState(() => _search = v),
                  decoration: const InputDecoration(
                    hintText: 'Cari nama, email, atau unit...',
                    prefixIcon: Icon(Icons.search_rounded, color: AppColors.iconMuted, size: 20),
                  ),
                ),
                const SizedBox(height: 14),
                if (filtered.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Text(
                      'Tidak ada personel ditemukan. Coba ubah kata kunci pencarian.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                    ),
                  )
                else
                  ...filtered.map((m) {
                    final roleCode = (m['roleCode'] ?? m['role'] ?? 'OPERATOR').toString();
                    final completed = (m['completedTasks'] is num) ? (m['completedTasks'] as num).toInt() : 0;
                    final total = (m['totalTasks'] is num) ? (m['totalTasks'] as num).toInt() : 0;
                    final progress = total > 0 ? (completed / total).clamp(0.0, 1.0) : 0.0;
                    final nameStr = (m['name'] ?? 'U').toString();

                    return Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: AppColors.inputBg,
                          borderRadius: BorderRadius.circular(AppRadius.input),
                          border: Border.all(color: AppColors.border, width: 0.8),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                CircleAvatar(
                                  radius: 18,
                                  backgroundColor: AppColors.iconSurface,
                                  child: Text(
                                    nameStr.isNotEmpty ? nameStr.substring(0, 1).toUpperCase() : 'U',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        nameStr,
                                        style: const TextStyle(
                                          fontSize: 14,
                                          fontWeight: FontWeight.w700,
                                          color: AppColors.textPrimary,
                                        ),
                                      ),
                                      Text(
                                        (m['email'] ?? '-').toString(),
                                        style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                      ),
                                    ],
                                  ),
                                ),
                                StatusBadge(
                                  label: m['isActive'] == false ? 'Nonaktif' : 'Aktif',
                                  tone: m['isActive'] == false ? BadgeTone.neutral : BadgeTone.green,
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    '${RbacConfig.formatRoleLabel(roleCode)} • ${m['unitName'] ?? m['unit']?['name'] ?? '-'}',
                                    style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                  ),
                                ),
                                Text(
                                  '$completed/$total tugas',
                                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            ClipRRect(
                              borderRadius: BorderRadius.circular(6),
                              child: LinearProgressIndicator(
                                value: progress,
                                minHeight: 6,
                                backgroundColor: AppColors.border,
                                color: AppColors.primaryDark,
                              ),
                            ),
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
