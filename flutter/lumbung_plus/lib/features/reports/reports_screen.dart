import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

/// Pusat Dokumentasi & Laporan
/// Selaras dengan Pusat Dokumentasi & Laporan.svg + pop up detail.svg (Edit Revisi & Verifikasi).
class ReportsScreen extends ConsumerStatefulWidget {
  const ReportsScreen({super.key});

  @override
  ConsumerState<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends ConsumerState<ReportsScreen> {
  static const _statusValues = ['ALL', 'SUBMITTED', 'APPROVED', 'REVISION_REQUESTED'];
  static const _statusLabels = ['Semua', 'Submitted', 'Approved', 'Perlu Revisi'];

  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _reports = [];
  int _selectedFilterIndex = 0;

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
      final res = await ref.read(apiClientProvider).dio.get('/reports');
      final raw = res.data is Map ? (res.data['data'] ?? res.data['reports'] ?? []) : [];
      final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
      setState(() {
        _reports = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = ApiClient.extractErrorMessage(e);
        _loading = false;
      });
    }
  }

  BadgeTone _toneFor(String status) {
    switch (status.toUpperCase()) {
      case 'APPROVED':
        return BadgeTone.green;
      case 'REVISION_REQUESTED':
      case 'REJECTED':
        return BadgeTone.red;
      default:
        return BadgeTone.amber;
    }
  }

  Future<void> _openReportDetail(Map<String, dynamic> rep) async {
    final user = ref.read(authProvider).user;
    final status = (rep['status'] ?? 'SUBMITTED').toString().toUpperCase();
    final canApprove = user != null &&
        {'SUPER_ADMIN', 'CAMPAIGN_DIRECTOR', 'CAMPAIGN_MANAGER', 'FIELD_SUPERVISOR'}
            .contains(user.roleCode);
    final isAuthor = user != null &&
        (rep['authorId']?.toString() == user.id || rep['userId']?.toString() == user.id);

    final summaryCtrl = TextEditingController(text: (rep['summary'] ?? rep['content'] ?? '').toString());
    final reviewNoteCtrl = TextEditingController();
    bool busy = false;

    await showLumbungBottomSheet(
      context: context,
      title: (rep['title'] ?? rep['event']?['title'] ?? 'Detail Laporan').toString(),
      subtitle: 'Status: $status • ${formatShortDate(rep['createdAt']?.toString())}',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (rep['reviewerNotes'] != null && rep['reviewerNotes'].toString().isNotEmpty) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.amberBg,
                  borderRadius: BorderRadius.circular(AppRadius.input),
                ),
                child: Text(
                  'Catatan Verifikator: ${rep['reviewerNotes']}',
                  style: const TextStyle(fontSize: 12.5, color: AppColors.amberText),
                ),
              ),
              const SizedBox(height: 12),
            ],

            // Jika perlu revisi & user adalah pembuat laporan -> bisa edit sebelum kirim ulang
            if (status == 'REVISION_REQUESTED' && isAuthor) ...[
              SvgLabeledField(
                label: 'Perbaikan Isi Laporan *',
                child: TextField(
                  controller: summaryCtrl,
                  maxLines: 4,
                  decoration: const InputDecoration(hintText: 'Perbaiki rincian laporan lapangan...'),
                ),
              ),
              const SizedBox(height: 14),
              SvgPrimaryButton(
                label: busy ? 'Mengirim...' : 'Simpan & Kirim Ulang Revisi',
                onPressed: busy
                    ? null
                    : () async {
                        setModal(() => busy = true);
                        try {
                          await ref.read(apiClientProvider).dio.patch(
                            '/reports/${rep['id']}',
                            data: {'summary': summaryCtrl.text.trim(), 'status': 'SUBMITTED'},
                          );
                          if (ctx.mounted) Navigator.of(ctx).pop();
                          if (mounted) {
                            showLumbungSnack(context, 'Laporan berhasil diperbarui & dikirim ulang');
                            _load();
                          }
                        } catch (e) {
                          setModal(() => busy = false);
                          if (mounted) {
                            showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                          }
                        }
                      },
              ),
            ] else ...[
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.inputBg,
                  borderRadius: BorderRadius.circular(AppRadius.input),
                  border: Border.all(color: AppColors.border, width: 0.8),
                ),
                child: Text(
                  (rep['summary'] ?? rep['content'] ?? 'Tidak ada ringkasan.').toString(),
                  style: const TextStyle(fontSize: 13.5, height: 1.45, color: AppColors.textPrimary),
                ),
              ),
            ],

            if (canApprove && status == 'SUBMITTED') ...[
              const Divider(height: 24),
              SvgLabeledField(
                label: 'Catatan Verifikasi / Alasan Revisi',
                child: TextField(
                  controller: reviewNoteCtrl,
                  decoration: const InputDecoration(hintText: 'Tambahkan catatan verifikasi...'),
                ),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: busy
                          ? null
                          : () async {
                              setModal(() => busy = true);
                              try {
                                await ref.read(apiClientProvider).dio.patch(
                                  '/reports/${rep['id']}/review',
                                  data: {
                                    'status': 'REVISION_REQUESTED',
                                    'reviewerNotes': reviewNoteCtrl.text.trim().isEmpty
                                        ? 'Mohon lengkapi bukti dokumentasi.'
                                        : reviewNoteCtrl.text.trim(),
                                  },
                                );
                                if (ctx.mounted) Navigator.of(ctx).pop();
                                if (mounted) {
                                  showLumbungSnack(context, 'Laporan dikembalikan untuk revisi');
                                  _load();
                                }
                              } catch (e) {
                                setModal(() => busy = false);
                                if (mounted) {
                                  showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                                }
                              }
                            },
                      child: const Text('Minta Revisi', style: TextStyle(color: AppColors.redText)),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: SvgPrimaryButton(
                      label: 'Setujui',
                      onPressed: busy
                          ? null
                          : () async {
                              setModal(() => busy = true);
                              try {
                                await ref.read(apiClientProvider).dio.patch(
                                  '/reports/${rep['id']}/review',
                                  data: {
                                    'status': 'APPROVED',
                                    'reviewerNotes': reviewNoteCtrl.text.trim(),
                                  },
                                );
                                if (ctx.mounted) Navigator.of(ctx).pop();
                                if (mounted) {
                                  showLumbungSnack(context, 'Laporan disetujui (APPROVED)');
                                  _load();
                                }
                              } catch (e) {
                                setModal(() => busy = false);
                                if (mounted) {
                                  showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                                }
                              }
                            },
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const LumbungLoading(message: 'Memuat pusat dokumentasi...');
    if (_error != null) return LumbungErrorView(message: _error!, onRetry: _load);

    final statusFilter = _statusValues[_selectedFilterIndex];
    final filtered = _reports.where((r) {
      if (statusFilter == 'ALL') return true;
      return (r['status'] ?? '').toString().toUpperCase() == statusFilter;
    }).toList();

    final pendingReview = _reports
        .where((r) => (r['status'] ?? '').toString().toUpperCase() == 'SUBMITTED')
        .length;

    return RefreshIndicator(
      color: AppColors.primaryDark,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          // Kartu Ekspor Laporan sesuai Pusat Dokumentasi & Laporan.svg
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Ekspor Laporan',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Ringkasan eksekutif & dokumentasi lapangan (${_reports.length} laporan, $pendingReview menunggu review).',
                  style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary, height: 1.4),
                ),
                const SizedBox(height: 12),
                SvgPrimaryButton(
                  label: 'Muat Ulang Data Laporan',
                  icon: Icons.refresh_rounded,
                  onPressed: _load,
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          SvgPillTabBar(
            tabs: _statusLabels,
            selectedIndex: _selectedFilterIndex,
            onChanged: (i) => setState(() => _selectedFilterIndex = i),
          ),
          const SizedBox(height: 16),
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SectionHeader(
                  title: 'Daftar Dokumentasi & Laporan',
                  subtitle: '${filtered.length} laporan ditampilkan',
                ),
                const SizedBox(height: 14),
                if (filtered.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Text(
                      'Belum ada laporan pada filter ini. Dokumentasi kegiatan lapangan akan muncul di sini.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                    ),
                  )
                else
                  ...filtered.map((rep) {
                    final status = (rep['status'] ?? 'SUBMITTED').toString().toUpperCase();
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: InkWell(
                        onTap: () => _openReportDetail(rep),
                        borderRadius: BorderRadius.circular(AppRadius.input),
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
                                      (rep['title'] ?? rep['event']?['title'] ?? 'Laporan Lapangan')
                                          .toString(),
                                      style: const TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.textPrimary,
                                      ),
                                    ),
                                  ),
                                  StatusBadge(label: status, tone: _toneFor(status)),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '${rep['author']?['name'] ?? rep['user']?['name'] ?? 'Petugas'} • ${formatShortDate(rep['createdAt']?.toString())}',
                                style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                              ),
                            ],
                          ),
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
