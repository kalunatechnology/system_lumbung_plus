import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

/// Perencanaan Sumber Daya — disesuaikan 100% dengan Perencanaan Sumber Daya.svg
/// (White Container Card + Header "Stok Sumber Daya per Unit" + Inline Dark "+ Tambah Aset").
class ResourcesScreen extends ConsumerStatefulWidget {
  const ResourcesScreen({super.key});

  @override
  ConsumerState<ResourcesScreen> createState() => _ResourcesScreenState();
}

class _ResourcesScreenState extends ConsumerState<ResourcesScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _resources = [];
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
      final res = await ref.read(apiClientProvider).dio.get('/ops/resources');
      final raw = res.data is Map ? (res.data['data'] ?? res.data['resources'] ?? []) : [];
      final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
      setState(() {
        _resources = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = ApiClient.extractErrorMessage(e);
        _loading = false;
      });
    }
  }

  Future<void> _openAddAssetSheet() async {
    final nameCtrl = TextEditingController();
    final qtyCtrl = TextEditingController(text: '10');
    final unitCtrl = TextEditingController(text: 'pcs');
    final customCatCtrl = TextEditingController();
    final categories = <String>{
      'Logistik & APK',
      'Konsumsi',
      'Transportasi',
      'Perlengkapan Acara',
      ..._resources.map((r) => (r['category'] ?? '').toString()).where((c) => c.isNotEmpty),
      '+ Tambah Kategori Baru',
    }.toList();
    String selectedCat = categories.first;
    bool saving = false;

    await showLumbungBottomSheet(
      context: context,
      title: 'Tambah Aset / Sumber Daya',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SvgLabeledField(
              label: 'Nama Aset / Item *',
              child: TextField(controller: nameCtrl),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Kategori',
              child: DropdownButtonFormField<String>(
                initialValue: selectedCat,
                items: categories.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
                onChanged: (v) => setModal(() => selectedCat = v ?? selectedCat),
              ),
            ),
            if (selectedCat == '+ Tambah Kategori Baru') ...[
              const SizedBox(height: 12),
              SvgLabeledField(
                label: 'Nama Kategori Baru *',
                child: TextField(controller: customCatCtrl),
              ),
            ],
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: SvgLabeledField(
                    label: 'Stok Awal *',
                    child: TextField(controller: qtyCtrl, keyboardType: TextInputType.number),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: SvgLabeledField(
                    label: 'Satuan',
                    child: TextField(controller: unitCtrl),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 18),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final cat = selectedCat == '+ Tambah Kategori Baru'
                          ? customCatCtrl.text.trim()
                          : selectedCat;
                      if (nameCtrl.text.trim().isEmpty || cat.isEmpty) return;
                      setModal(() => saving = true);
                      try {
                        await ref.read(apiClientProvider).dio.post(
                          '/ops/resources',
                          data: {
                            'name': nameCtrl.text.trim(),
                            'category': cat,
                            'quantity': int.tryParse(qtyCtrl.text.trim()) ?? 0,
                            'unitLabel': unitCtrl.text.trim(),
                          },
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          showLumbungSnack(context, 'Aset berhasil ditambahkan');
                          _load();
                        }
                      } catch (e) {
                        setModal(() => saving = false);
                        if (mounted) {
                          showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                        }
                      }
                    },
              child: Text(saving ? 'Menyimpan...' : 'Simpan Aset'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openRestockSheet(Map<String, dynamic> asset) async {
    final qtyCtrl = TextEditingController(text: '${asset['quantity'] ?? 0}');
    bool saving = false;

    await showLumbungBottomSheet(
      context: context,
      title: 'Ubah / Restock Stok',
      subtitle: (asset['name'] ?? '').toString(),
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SvgLabeledField(
              label: 'Jumlah Stok Terbaru *',
              child: TextField(controller: qtyCtrl, keyboardType: TextInputType.number),
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final newQty = int.tryParse(qtyCtrl.text.trim());
                      if (newQty == null) return;
                      setModal(() => saving = true);
                      try {
                        await ref.read(apiClientProvider).dio.patch(
                          '/ops/resources/${asset['id']}',
                          data: {'quantity': newQty},
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          showLumbungSnack(context, 'Stok berhasil diperbarui');
                          _load();
                        }
                      } catch (e) {
                        setModal(() => saving = false);
                        if (mounted) {
                          showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                        }
                      }
                    },
              child: Text(saving ? 'Menyimpan...' : 'Update Stok'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const LumbungLoading(message: 'Memuat daftar sumber daya...');
    if (_error != null) return LumbungErrorView(message: _error!, onRetry: _load);

    final filtered = _resources.where((r) {
      if (_search.isEmpty) return true;
      final q = _search.toLowerCase();
      return (r['name'] ?? '').toString().toLowerCase().contains(q) ||
          (r['category'] ?? '').toString().toLowerCase().contains(q);
    }).toList();

    return RefreshIndicator(
      color: AppColors.primaryDark,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Expanded(
                      child: Text(
                        'Stok Sumber Daya\nper Unit',
                        style: TextStyle(
                          fontSize: 16,
                          height: 1.25,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    SvgPrimaryButton(
                      label: 'Tambah Aset',
                      icon: Icons.add_rounded,
                      onPressed: _openAddAssetSheet,
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                TextField(
                  onChanged: (v) => setState(() => _search = v),
                  decoration: const InputDecoration(
                    hintText: 'Cari aset atau kategori...',
                    prefixIcon: Icon(Icons.search_rounded, color: AppColors.iconMuted, size: 20),
                  ),
                ),
                const SizedBox(height: 14),
                if (filtered.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Center(
                      child: Text(
                        'Belum ada aset terdaftar dalam cakupan unit Anda.',
                        style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                      ),
                    ),
                  )
                else
                  ...filtered.map((r) {
                    final qty = (r['quantity'] is num) ? (r['quantity'] as num).toInt() : 0;
                    final tone = qty <= 5 ? BadgeTone.red : (qty <= 20 ? BadgeTone.amber : BadgeTone.green);
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: LumbungCard(
                        color: AppColors.inputBg,
                        padding: const EdgeInsets.all(12),
                        child: Row(
                          children: [
                            Container(
                              width: 34,
                              height: 34,
                              decoration: BoxDecoration(
                                color: AppColors.surface,
                                borderRadius: BorderRadius.circular(AppRadius.iconBox),
                                border: Border.all(color: AppColors.border, width: 0.7),
                              ),
                              child: const Icon(Icons.inventory_2_outlined, size: 18, color: AppColors.iconMuted),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    (r['name'] ?? '-').toString(),
                                    style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                                  ),
                                  Text(
                                    '${r['category'] ?? 'Umum'} • ${r['unit']?['name'] ?? 'Unit'}',
                                    style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                                  ),
                                ],
                              ),
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                StatusBadge(label: '$qty ${r['unitLabel'] ?? 'pcs'}', tone: tone),
                                const SizedBox(height: 4),
                                InkWell(
                                  onTap: () => _openRestockSheet(r),
                                  child: const Text(
                                    'Ubah Stok',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.primaryDark,
                                    ),
                                  ),
                                ),
                              ],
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
