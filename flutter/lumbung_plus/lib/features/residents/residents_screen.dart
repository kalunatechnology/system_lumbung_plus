import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

/// Bank Data Warga & Pemilih
/// Selaras dengan Bank Data Warga & Pemilih.svg (2x2 Dark Gradient KPI + White Directory Card) & pop up add people.svg.
class ResidentsScreen extends ConsumerStatefulWidget {
  const ResidentsScreen({super.key});

  @override
  ConsumerState<ResidentsScreen> createState() => _ResidentsScreenState();
}

class _ResidentsScreenState extends ConsumerState<ResidentsScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _records = [];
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
      final res = await ref.read(apiClientProvider).dio.get(
        '/data',
        queryParameters: {'category': 'RESIDENT'},
      );
      final raw = res.data is Map ? (res.data['data'] ?? res.data['records'] ?? []) : [];
      final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
      setState(() {
        _records = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = ApiClient.extractErrorMessage(e);
        _loading = false;
      });
    }
  }

  Future<void> _openAddResidentSheet() async {
    final nikCtrl = TextEditingController();
    final nameCtrl = TextEditingController();
    final domisiliCtrl = TextEditingController();
    final needsCtrl = TextEditingController();
    String priority = 'Prioritas Sedang';
    bool saving = false;

    await showLumbungBottomSheet(
      context: context,
      title: 'Tambah Data Warga / Pemilih',
      subtitle: 'Data disimpan terisolasi per unit (kategori RESIDENT)',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SvgLabeledField(
              label: 'NIK (16 digit) *',
              child: TextField(
                controller: nikCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(hintText: 'Contoh: 3201012345670001'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Nama Lengkap *',
              child: TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(hintText: 'Nama lengkap sesuai KTP'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Domisili (Kecamatan, Kota) *',
              child: TextField(
                controller: domisiliCtrl,
                decoration: const InputDecoration(hintText: 'Contoh: Coblong, Kota Bandung'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Kategori Prioritas',
              child: DropdownButtonFormField<String>(
                initialValue: priority,
                items: const [
                  DropdownMenuItem(value: 'Prioritas Tinggi', child: Text('Prioritas Tinggi')),
                  DropdownMenuItem(value: 'Prioritas Sedang', child: Text('Prioritas Sedang')),
                  DropdownMenuItem(value: 'Reguler', child: Text('Reguler')),
                ],
                onChanged: (v) => setModal(() => priority = v ?? priority),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Catatan Kebutuhan / Aspirasi',
              child: TextField(
                controller: needsCtrl,
                decoration: const InputDecoration(hintText: 'Kebutuhan pangan, kesehatan, dsb.'),
              ),
            ),
            const SizedBox(height: 18),
            SvgPrimaryButton(
              label: saving ? 'Menyimpan...' : 'Simpan Data Warga',
              onPressed: saving
                  ? null
                  : () async {
                      if (nikCtrl.text.trim().isEmpty || nameCtrl.text.trim().isEmpty) return;
                      setModal(() => saving = true);
                      final user = ref.read(authProvider).user;
                      try {
                        await ref.read(apiClientProvider).dio.post(
                          '/data',
                          data: {
                            'category': 'RESIDENT',
                            'title': nameCtrl.text.trim(),
                            'payload': {
                              'nik': nikCtrl.text.trim(),
                              'fullName': nameCtrl.text.trim(),
                              'domicile': domisiliCtrl.text.trim(),
                              'priority': priority,
                              'needs': needsCtrl.text.trim(),
                              'officerName': user?.name ?? 'Petugas',
                              'verified': false,
                            },
                          },
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          showLumbungSnack(context, 'Data warga berhasil ditambahkan');
                          _load();
                        }
                      } catch (e) {
                        setModal(() => saving = false);
                        if (mounted) {
                          showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                        }
                      }
                    },
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _verifyRecord(Map<String, dynamic> rec) async {
    try {
      final payload = Map<String, dynamic>.from((rec['payload'] as Map?) ?? {});
      payload['verified'] = true;
      await ref.read(apiClientProvider).dio.patch(
        '/data/${rec['id']}',
        data: {'payload': payload},
      );
      if (mounted) {
        showLumbungSnack(context, 'Data warga berhasil diverifikasi');
        _load();
      }
    } catch (e) {
      if (mounted) showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final canVerify = user != null &&
        {'SUPER_ADMIN', 'FIELD_SUPERVISOR', 'CAMPAIGN_MANAGER'}.contains(user.roleCode);

    if (_loading) return const LumbungLoading(message: 'Memuat bank data warga...');
    if (_error != null) return LumbungErrorView(message: _error!, onRetry: _load);

    final verifiedCount = _records.where((r) => r['payload']?['verified'] == true).length;
    final pendingCount = _records.length - verifiedCount;
    final uniqueDomiciles = _records
        .map((r) => (r['payload']?['domicile'] ?? '').toString().trim())
        .where((d) => d.isNotEmpty)
        .toSet()
        .length;

    final filtered = _records.where((r) {
      if (_search.isEmpty) return true;
      final q = _search.toLowerCase();
      final p = (r['payload'] as Map?) ?? {};
      return (r['title'] ?? '').toString().toLowerCase().contains(q) ||
          (p['nik'] ?? '').toString().toLowerCase().contains(q) ||
          (p['domicile'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    return RefreshIndicator(
      color: AppColors.primaryDark,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          // 2x2 Dark Gradient KPI Grid sesuai Bank Data Warga & Pemilih.svg
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.15,
            children: [
              KpiCard(
                label: 'Profil Tercatat',
                value: '${_records.length}',
                icon: Icons.people_alt_outlined,
                darkGradient: true,
              ),
              KpiCard(
                label: 'Terverifikasi',
                value: '$verifiedCount',
                icon: Icons.verified_user_outlined,
                darkGradient: true,
              ),
              KpiCard(
                label: 'Menunggu Validasi',
                value: '$pendingCount',
                icon: Icons.hourglass_bottom_rounded,
                darkGradient: true,
              ),
              KpiCard(
                label: 'Domisili Terjangkau',
                value: '$uniqueDomiciles',
                icon: Icons.location_city_outlined,
                darkGradient: true,
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Kartu Direktori Putih
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SectionHeader(
                  title: 'Bank Data Warga',
                  subtitle: 'Data terstruktur & terisolasi per unit',
                  trailing: SvgPrimaryButton(
                    label: 'Warga',
                    icon: Icons.add_rounded,
                    onPressed: _openAddResidentSheet,
                  ),
                ),
                const SizedBox(height: 14),
                TextField(
                  onChanged: (v) => setState(() => _search = v),
                  decoration: const InputDecoration(
                    hintText: 'Cari NIK, domisili, atau nama warga...',
                    prefixIcon: Icon(Icons.search_rounded, color: AppColors.iconMuted, size: 20),
                  ),
                ),
                const SizedBox(height: 14),
                if (filtered.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Text(
                      'Belum ada data warga. Tambahkan data warga/pemilih untuk mulai membangun basis data.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                    ),
                  )
                else
                  ...filtered.map((r) {
                    final p = (r['payload'] as Map?) ?? {};
                    final isVerified = p['verified'] == true;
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
                                    (p['fullName'] ?? r['title'] ?? '-').toString(),
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                                StatusBadge(
                                  label: isVerified ? 'Terverifikasi' : 'Menunggu',
                                  tone: isVerified ? BadgeTone.green : BadgeTone.amber,
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'NIK: ${p['nik'] ?? '-'} • ${p['domicile'] ?? '-'}',
                              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                            ),
                            if ((p['priority'] ?? '').toString().isNotEmpty) ...[
                              const SizedBox(height: 4),
                              Text(
                                '${p['priority']}${p['needs'] != null && p['needs'].toString().isNotEmpty ? ' • ${p['needs']}' : ''}',
                                style: const TextStyle(fontSize: 12, color: AppColors.textPrimary),
                              ),
                            ],
                            if (!isVerified && canVerify) ...[
                              const SizedBox(height: 10),
                              Align(
                                alignment: Alignment.centerRight,
                                child: OutlinedButton.icon(
                                  onPressed: () => _verifyRecord(r),
                                  style: OutlinedButton.styleFrom(
                                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                    minimumSize: const Size(0, 34),
                                  ),
                                  icon: const Icon(Icons.verified_outlined, size: 16),
                                  label: const Text('Verifikasi', style: TextStyle(fontSize: 12)),
                                ),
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
