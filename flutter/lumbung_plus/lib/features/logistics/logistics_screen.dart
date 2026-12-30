import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

/// Peta & Logistik Lapangan (Peta & Logistik Lapangan.svg).
class LogisticsScreen extends ConsumerStatefulWidget {
  const LogisticsScreen({super.key});

  @override
  ConsumerState<LogisticsScreen> createState() => _LogisticsScreenState();
}

class _LogisticsScreenState extends ConsumerState<LogisticsScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _points = [];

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
      final res = await ref.read(apiClientProvider).dio.get('/ops/logistics');
      final raw = res.data is Map ? (res.data['data'] ?? res.data['locations'] ?? []) : [];
      final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
      setState(() {
        _points = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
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
    if (_loading) return const LumbungLoading(message: 'Memuat titik peta & logistik...');
    if (_error != null) return LumbungErrorView(message: _error!, onRetry: _load);

    final activeCount = _points.where((p) {
      final st = (p['status'] ?? 'AKTIF').toString().toUpperCase();
      return st == 'AKTIF' || st == 'ACTIVE' || st == 'COMPLETED';
    }).length;

    return RefreshIndicator(
      color: AppColors.primaryDark,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          // Hero White Card rx=25 sesuai Peta & Logistik Lapangan.svg
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(25),
              border: Border.all(color: AppColors.border, width: 1),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: AppColors.background,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const Icon(Icons.hub_outlined, color: AppColors.primaryDark, size: 22),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${_points.length} titik',
                            style: const TextStyle(
                              fontSize: 24,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary,
                              letterSpacing: -0.4,
                            ),
                          ),
                          Text(
                            'Terdapat $activeCount titik posko & distribusi terpantau aktif',
                            style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SectionHeader(
                  title: 'Titik Posko & Distribusi Lapangan',
                  subtitle: '${_points.length} titik lokasi terdaftar',
                ),
                const SizedBox(height: 14),
                if (_points.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Text(
                      'Belum ada titik logistik. Titik lokasi kegiatan dan distribusi logistik akan tampil di sini.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                    ),
                  )
                else
                  ..._points.map((p) {
                    final lat = p['latitude'] ?? p['lat'];
                    final lng = p['longitude'] ?? p['lng'];
                    final status = (p['status'] ?? 'AKTIF').toString().toUpperCase();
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
                                Expanded(
                                  child: Text(
                                    (p['title'] ?? p['name'] ?? p['locationName'] ?? 'Titik Lapangan')
                                        .toString(),
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                                StatusBadge(
                                  label: status,
                                  tone: status == 'COMPLETED' || status == 'AKTIF' || status == 'ACTIVE'
                                      ? BadgeTone.green
                                      : BadgeTone.amber,
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Unit: ${p['unit']?['name'] ?? p['unitName'] ?? '-'}',
                              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                            ),
                            if (lat != null && lng != null) ...[
                              const SizedBox(height: 4),
                              Row(
                                children: [
                                  const Icon(Icons.my_location_rounded, size: 14, color: AppColors.iconMuted),
                                  const SizedBox(width: 5),
                                  Text(
                                    'GPS: $lat, $lng',
                                    style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                                  ),
                                ],
                              ),
                            ],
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
