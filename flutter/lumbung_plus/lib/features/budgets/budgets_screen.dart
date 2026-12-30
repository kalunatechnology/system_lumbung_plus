import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

/// Rancangan Anggaran — Arsalynt Budgeting Engine
/// Selaras dengan Rancangan Anggaran.svg, pop up add budget.svg, & pop up add Transfer.svg.
class BudgetsScreen extends ConsumerStatefulWidget {
  const BudgetsScreen({super.key});

  @override
  ConsumerState<BudgetsScreen> createState() => _BudgetsScreenState();
}

class _BudgetsScreenState extends ConsumerState<BudgetsScreen> {
  int _selectedTab = 0;
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _budgets = [];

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
      final res = await ref.read(apiClientProvider).dio.get('/budgets');
      final raw = res.data is Map ? (res.data['data'] ?? res.data['budgets'] ?? []) : [];
      final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
      setState(() {
        _budgets = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = ApiClient.extractErrorMessage(e);
        _loading = false;
      });
    }
  }

  num _numVal(dynamic v) => (v is num) ? v : (num.tryParse('${v ?? 0}') ?? 0);

  BadgeTone _statusTone(String status) {
    switch (status.toUpperCase()) {
      case 'ACTIVE':
        return BadgeTone.green;
      case 'PENDING_APPROVAL':
        return BadgeTone.amber;
      case 'REJECTED':
        return BadgeTone.red;
      default:
        return BadgeTone.neutral;
    }
  }

  Future<void> _openAddBudgetSheet() async {
    final nameCtrl = TextEditingController();
    final amountCtrl = TextEditingController();
    final catCtrl = TextEditingController(text: 'Operasional Kampanye');
    String controlPolicy = 'HARD_STOP';
    bool saving = false;

    await showLumbungBottomSheet(
      context: context,
      title: 'Tambah Rancangan Pagu',
      subtitle: 'Standar Arsalynt Budgeting Engine',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SvgLabeledField(
              label: 'Nama Pagu / Pos Anggaran *',
              child: TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(hintText: 'Contoh: Operasional Posko Jabar'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Kategori Anggaran',
              child: TextField(
                controller: catCtrl,
                decoration: const InputDecoration(hintText: 'Operasional Kampanye'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Nominal Pagu (Rp) *',
              child: TextField(
                controller: amountCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(hintText: 'Contoh: 50000000'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Kebijakan Kontrol Pagu',
              child: DropdownButtonFormField<String>(
                initialValue: controlPolicy,
                items: const [
                  DropdownMenuItem(value: 'HARD_STOP', child: Text('HARD_STOP (Tolak jika over)')),
                  DropdownMenuItem(value: 'APPROVAL_ESCALATION', child: Text('APPROVAL_ESCALATION')),
                  DropdownMenuItem(value: 'SOFT_WARNING', child: Text('SOFT_WARNING')),
                ],
                onChanged: (v) => setModal(() => controlPolicy = v ?? 'HARD_STOP'),
              ),
            ),
            const SizedBox(height: 18),
            SvgPrimaryButton(
              label: saving ? 'Menyimpan...' : 'Simpan Pagu Anggaran',
              onPressed: saving
                  ? null
                  : () async {
                      final amount = num.tryParse(amountCtrl.text.replaceAll(RegExp(r'[^0-9]'), ''));
                      if (nameCtrl.text.trim().isEmpty || amount == null || amount <= 0) return;
                      setModal(() => saving = true);
                      try {
                        await ref.read(apiClientProvider).dio.post(
                          '/budgets',
                          data: {
                            'name': nameCtrl.text.trim(),
                            'category': catCtrl.text.trim(),
                            'allocatedAmount': amount,
                            'controlPolicy': controlPolicy,
                          },
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          showLumbungSnack(context, 'Pagu anggaran berhasil dibuat (DRAFT)');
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

  Future<void> _openTransferSheet() async {
    final activeBudgets = _budgets.where((b) => b['status'] == 'ACTIVE').toList();
    if (activeBudgets.length < 2) {
      showLumbungSnack(context, 'Minimal butuh 2 pagu ACTIVE untuk transfer dana.', isError: true);
      return;
    }
    String fromId = activeBudgets.first['id'].toString();
    String toId = activeBudgets[1]['id'].toString();
    final amountCtrl = TextEditingController();
    final reasonCtrl = TextEditingController();
    bool saving = false;

    await showLumbungBottomSheet(
      context: context,
      title: 'Transfer Antar-Pagu',
      subtitle: 'Realokasi dana secara atomik antar pagu aktif',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SvgLabeledField(
              label: 'Dari Pagu Asal',
              child: DropdownButtonFormField<String>(
                initialValue: fromId,
                items: activeBudgets
                    .map((b) => DropdownMenuItem(value: b['id'].toString(), child: Text('${b['name']}')))
                    .toList(),
                onChanged: (v) => setModal(() => fromId = v ?? fromId),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Ke Pagu Tujuan',
              child: DropdownButtonFormField<String>(
                initialValue: toId,
                items: activeBudgets
                    .map((b) => DropdownMenuItem(value: b['id'].toString(), child: Text('${b['name']}')))
                    .toList(),
                onChanged: (v) => setModal(() => toId = v ?? toId),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Nominal Transfer (Rp) *',
              child: TextField(
                controller: amountCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(hintText: 'Contoh: 5000000'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Alasan Transfer *',
              child: TextField(
                controller: reasonCtrl,
                decoration: const InputDecoration(hintText: 'Alasan realokasi anggaran'),
              ),
            ),
            const SizedBox(height: 18),
            SvgPrimaryButton(
              label: saving ? 'Memproses...' : 'Eksekusi Transfer',
              onPressed: saving
                  ? null
                  : () async {
                      final amount = num.tryParse(amountCtrl.text.replaceAll(RegExp(r'[^0-9]'), ''));
                      if (fromId == toId || amount == null || amount <= 0) return;
                      setModal(() => saving = true);
                      try {
                        await ref.read(apiClientProvider).dio.post(
                          '/budgets/transfers',
                          data: {
                            'fromBudgetId': fromId,
                            'toBudgetId': toId,
                            'amount': amount,
                            'reason': reasonCtrl.text.trim().isEmpty
                                ? 'Realokasi anggaran'
                                : reasonCtrl.text.trim(),
                          },
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          showLumbungSnack(context, 'Transfer antar-pagu berhasil');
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

  Future<void> _openBudgetWorkspace(Map<String, dynamic> budget) async {
    final id = budget['id'].toString();
    final status = (budget['status'] ?? 'DRAFT').toString().toUpperCase();
    final allocated = _numVal(budget['allocatedAmount']);
    final committed = _numVal(budget['committedAmount']);
    final actual = _numVal(budget['actualAmount']);
    final available = allocated - committed - actual;

    final reserveAmountCtrl = TextEditingController();
    final reserveDescCtrl = TextEditingController();
    final addendumAmountCtrl = TextEditingController();
    final addendumReasonCtrl = TextEditingController();
    String addendumType = 'INCREASE';

    await showLumbungBottomSheet(
      context: context,
      title: (budget['name'] ?? 'Workspace Anggaran').toString(),
      subtitle: 'Status: $status • Policy: ${budget['controlPolicy'] ?? 'HARD_STOP'}',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppColors.inputBg,
                borderRadius: BorderRadius.circular(AppRadius.input),
                border: Border.all(color: AppColors.border, width: 0.8),
              ),
              child: Column(
                children: [
                  _kvRow('Pagu Dialokasikan', formatRupiah(allocated)),
                  _kvRow('Terikat (Reservasi)', formatRupiah(committed)),
                  _kvRow('Realisasi (LPJ)', formatRupiah(actual)),
                  const Divider(height: 14),
                  _kvRow('Sisa Tersedia', formatRupiah(available), bold: true),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (status == 'DRAFT')
              SvgPrimaryButton(
                label: 'Ajukan Persetujuan (Submit)',
                onPressed: () async {
                  await _callBudgetAction(ctx, '/budgets/$id/submit', {}, 'Pagu diajukan untuk persetujuan');
                },
              ),
            if (status == 'PENDING_APPROVAL')
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () async {
                        await _callBudgetAction(
                          ctx,
                          '/budgets/$id/reject',
                          {'reason': 'Perlu penyesuaian rincian anggaran'},
                          'Pagu ditolak',
                        );
                      },
                      child: const Text('Tolak', style: TextStyle(color: AppColors.redText)),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: SvgPrimaryButton(
                      label: 'Setujui (Approve)',
                      onPressed: () async {
                        await _callBudgetAction(ctx, '/budgets/$id/approve', {}, 'Pagu disetujui (ACTIVE)');
                      },
                    ),
                  ),
                ],
              ),
            if (status == 'ACTIVE') ...[
              const Text(
                '1. Ikat Dana / Reservasi',
                style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
              ),
              const SizedBox(height: 10),
              SvgLabeledField(
                label: 'Nominal Reservasi (Rp)',
                child: TextField(
                  controller: reserveAmountCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(hintText: 'Nominal dana yang diikat'),
                ),
              ),
              const SizedBox(height: 10),
              SvgLabeledField(
                label: 'Keperluan Reservasi',
                child: TextField(
                  controller: reserveDescCtrl,
                  decoration: const InputDecoration(hintText: 'Contoh: Sewa tenda & konsumsi'),
                ),
              ),
              const SizedBox(height: 12),
              SvgPrimaryButton(
                label: 'Ikat Dana',
                onPressed: () async {
                  final amt = num.tryParse(reserveAmountCtrl.text.replaceAll(RegExp(r'[^0-9]'), ''));
                  if (amt == null || amt <= 0) return;
                  await _callBudgetAction(
                    ctx,
                    '/budgets/$id/reservations',
                    {'amount': amt, 'description': reserveDescCtrl.text.trim()},
                    'Dana berhasil diikat (Reservasi)',
                  );
                },
              ),
              const Divider(height: 24),
              const Text(
                '2. Ajukan Adendum / Revisi Pagu (Maker–Checker)',
                style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
              ),
              const SizedBox(height: 10),
              SvgLabeledField(
                label: 'Jenis Adendum',
                child: DropdownButtonFormField<String>(
                  initialValue: addendumType,
                  items: const [
                    DropdownMenuItem(value: 'INCREASE', child: Text('Tambah Pagu (INCREASE)')),
                    DropdownMenuItem(value: 'DECREASE', child: Text('Kurangi Pagu (DECREASE)')),
                  ],
                  onChanged: (v) => setModal(() => addendumType = v ?? 'INCREASE'),
                ),
              ),
              const SizedBox(height: 10),
              SvgLabeledField(
                label: 'Nominal Adendum (Rp)',
                child: TextField(
                  controller: addendumAmountCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(hintText: 'Nominal perubahan pagu'),
                ),
              ),
              const SizedBox(height: 10),
              SvgLabeledField(
                label: 'Alasan Adendum (wajib)',
                child: TextField(
                  controller: addendumReasonCtrl,
                  decoration: const InputDecoration(hintText: 'Jelaskan alasan revisi pagu'),
                ),
              ),
              const SizedBox(height: 12),
              OutlinedButton(
                onPressed: () async {
                  final amt = num.tryParse(addendumAmountCtrl.text.replaceAll(RegExp(r'[^0-9]'), ''));
                  if (amt == null || amt <= 0 || addendumReasonCtrl.text.trim().isEmpty) return;
                  await _callBudgetAction(
                    ctx,
                    '/budgets/$id/revisions',
                    {
                      'type': addendumType,
                      'deltaAmount': amt,
                      'reason': addendumReasonCtrl.text.trim(),
                    },
                    'Adendum pagu diajukan (Maker–Checker)',
                  );
                },
                child: const Text('Ajukan Adendum'),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _callBudgetAction(
    BuildContext modalCtx,
    String path,
    Map<String, dynamic> body,
    String successMsg,
  ) async {
    try {
      await ref.read(apiClientProvider).dio.post(path, data: body);
      if (modalCtx.mounted) Navigator.of(modalCtx).pop();
      if (mounted) {
        showLumbungSnack(context, successMsg);
        _load();
      }
    } catch (e) {
      if (mounted) showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
    }
  }

  Widget _kvRow(String k, String v, {bool bold = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(
            child: Text(
              k,
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
                color: AppColors.textSecondary,
              ),
            ),
          ),
          Text(
            v,
            style: TextStyle(
              fontSize: 13,
              fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
              color: AppColors.textPrimary,
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final canCreate = user != null &&
        {'SUPER_ADMIN', 'CAMPAIGN_DIRECTOR', 'FINANCE_APPROVER', 'BENDAHARA_WILAYAH'}
            .contains(user.roleCode);

    if (_loading) return const LumbungLoading(message: 'Memuat rancangan anggaran...');
    if (_error != null) return LumbungErrorView(message: _error!, onRetry: _load);

    final totalAllocated = _budgets.fold<num>(0, (s, b) => s + _numVal(b['allocatedAmount']));
    final totalCommitted = _budgets.fold<num>(0, (s, b) => s + _numVal(b['committedAmount']));
    final totalActual = _budgets.fold<num>(0, (s, b) => s + _numVal(b['actualAmount']));
    final totalAvailable = totalAllocated - totalCommitted - totalActual;
    final pendingBudgets = _budgets.where((b) => b['status'] == 'PENDING_APPROVAL').toList();

    return RefreshIndicator(
      color: AppColors.primaryDark,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          SvgPillTabBar(
            tabs: [
              'Anggaran & Kontrol (${_budgets.length})',
              'Approval & Transfer (${pendingBudgets.length})',
              'Ringkasan',
            ],
            selectedIndex: _selectedTab,
            onChanged: (i) => setState(() => _selectedTab = i),
          ),
          const SizedBox(height: 16),

          // Tab 0: Anggaran & Kontrol
          if (_selectedTab == 0)
            LumbungCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  SectionHeader(
                    title: 'Daftar Pagu Anggaran',
                    subtitle: 'Ketuk pagu untuk reservasi, adendum, atau persetujuan',
                    trailing: canCreate
                        ? Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              OutlinedButton.icon(
                                onPressed: _openTransferSheet,
                                style: OutlinedButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                                  minimumSize: const Size(0, 36),
                                ),
                                icon: const Icon(Icons.swap_horiz_rounded, size: 16),
                                label: const Text('Transfer', style: TextStyle(fontSize: 12)),
                              ),
                              const SizedBox(width: 8),
                              SvgPrimaryButton(
                                label: 'Pagu',
                                icon: Icons.add_rounded,
                                onPressed: _openAddBudgetSheet,
                              ),
                            ],
                          )
                        : null,
                  ),
                  const SizedBox(height: 14),
                  if (_budgets.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 20),
                      child: Text(
                        'Belum ada pagu anggaran. Tambahkan pagu pertama untuk memulai kontrol anggaran.',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                      ),
                    )
                  else
                    ..._budgets.map((b) {
                      final allocated = _numVal(b['allocatedAmount']);
                      final used = _numVal(b['committedAmount']) + _numVal(b['actualAmount']);
                      final pct = allocated > 0 ? (used / allocated).clamp(0.0, 1.0) : 0.0;
                      final status = (b['status'] ?? 'DRAFT').toString();

                      return Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: InkWell(
                          onTap: () => _openBudgetWorkspace(b),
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
                                        (b['name'] ?? '-').toString(),
                                        style: const TextStyle(
                                          fontSize: 14,
                                          fontWeight: FontWeight.w700,
                                          color: AppColors.textPrimary,
                                        ),
                                      ),
                                    ),
                                    StatusBadge(label: status, tone: _statusTone(status)),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  'Pagu: ${formatRupiah(allocated)} • Terpakai: ${formatRupiah(used)}',
                                  style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                ),
                                const SizedBox(height: 8),
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(6),
                                  child: LinearProgressIndicator(
                                    value: pct,
                                    minHeight: 6,
                                    backgroundColor: AppColors.border,
                                    color: pct >= 0.9 ? AppColors.redText : AppColors.primaryDark,
                                  ),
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

          // Tab 1: Antrean Approval
          if (_selectedTab == 1)
            LumbungCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const SectionHeader(
                    title: 'Antrean Persetujuan Pagu',
                    subtitle: 'Verifikasi Maker–Checker sebelum pagu menjadi ACTIVE',
                  ),
                  const SizedBox(height: 14),
                  if (pendingBudgets.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 20),
                      child: Text(
                        'Tidak ada antrean approval. Seluruh pengajuan pagu telah diproses.',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                      ),
                    )
                  else
                    ...pendingBudgets.map(
                      (b) => Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: InkWell(
                          onTap: () => _openBudgetWorkspace(b),
                          borderRadius: BorderRadius.circular(AppRadius.input),
                          child: Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: AppColors.inputBg,
                              borderRadius: BorderRadius.circular(AppRadius.input),
                              border: Border.all(color: AppColors.border, width: 0.8),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        (b['name'] ?? '-').toString(),
                                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                                      ),
                                      const SizedBox(height: 3),
                                      Text(
                                        formatRupiah(_numVal(b['allocatedAmount'])),
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          color: AppColors.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const StatusBadge(label: 'Tinjau →', tone: BadgeTone.amber),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),

          // Tab 2: Ringkasan KPI
          if (_selectedTab == 2)
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.12,
              children: [
                KpiCard(
                  label: 'Total Pagu',
                  value: formatCompactNumber(totalAllocated),
                  subtitle: formatRupiah(totalAllocated),
                  icon: Icons.account_balance_outlined,
                ),
                KpiCard(
                  label: 'Terikat (Reservasi)',
                  value: formatCompactNumber(totalCommitted),
                  subtitle: formatRupiah(totalCommitted),
                  icon: Icons.lock_clock_outlined,
                ),
                KpiCard(
                  label: 'Realisasi (LPJ)',
                  value: formatCompactNumber(totalActual),
                  subtitle: formatRupiah(totalActual),
                  icon: Icons.receipt_long_outlined,
                ),
                KpiCard(
                  label: 'Sisa Tersedia',
                  value: formatCompactNumber(totalAvailable),
                  subtitle: formatRupiah(totalAvailable),
                  icon: Icons.savings_outlined,
                ),
              ],
            ),
        ],
      ),
    );
  }
}
