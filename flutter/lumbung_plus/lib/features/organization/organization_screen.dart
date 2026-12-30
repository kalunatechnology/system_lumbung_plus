import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/rbac_config.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

/// Organisasi & Akses — disesuaikan 100% dengan Organisasi & Akses - Unit.svg & User.svg
/// menggunakan SvgPillTabBar dan tombol inline #272B30.
class OrganizationScreen extends ConsumerStatefulWidget {
  const OrganizationScreen({super.key});

  @override
  ConsumerState<OrganizationScreen> createState() => _OrganizationScreenState();
}

class _OrganizationScreenState extends ConsumerState<OrganizationScreen> {
  int _tabIndex = 0;
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _units = [];
  List<Map<String, dynamic>> _users = [];
  List<Map<String, dynamic>> _roles = [];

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
      final dio = ref.read(apiClientProvider).dio;
      final results = await Future.wait([
        dio.get('/admin/units'),
        dio.get('/admin/users'),
        dio.get('/admin/roles'),
      ]);
      List<Map<String, dynamic>> parseList(dynamic res) {
        final raw = res.data is Map ? (res.data['data'] ?? []) : [];
        final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
        return list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      }

      setState(() {
        _units = parseList(results[0]);
        _users = parseList(results[1]);
        _roles = parseList(results[2]);
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = ApiClient.extractErrorMessage(e);
        _loading = false;
      });
    }
  }

  Future<void> _openAddUnitSheet() async {
    final nameCtrl = TextEditingController();
    final codeCtrl = TextEditingController();
    String? parentId = _units.isNotEmpty ? _units.first['id']?.toString() : null;
    String levelLabel = 'Level 1 (Wilayah)';
    bool saving = false;

    const levels = [
      'Level 0 (Pusat)',
      'Level 1 (Wilayah)',
      'Level 2 (Kab/Kota)',
      'Level 3 (Kecamatan)',
      'Level 4 (Kelurahan/Desa)',
      'Level 5 (Posko/TPS)',
    ];

    await showLumbungBottomSheet(
      context: context,
      title: 'Tambah Wilayah / Sub-Unit',
      subtitle: 'Hierarki wilayah fleksibel Level 0–5',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SvgLabeledField(
              label: 'Nama Wilayah / Unit *',
              child: TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(hintText: 'Misal: Posko Bandung Barat'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Kode Unit',
              child: TextField(
                controller: codeCtrl,
                decoration: const InputDecoration(hintText: 'Misal: UNIT-BDG-BARAT'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Tingkat / Level',
              child: DropdownButtonFormField<String>(
                initialValue: levelLabel,
                items: levels.map((l) => DropdownMenuItem(value: l, child: Text(l))).toList(),
                onChanged: (v) => setModal(() => levelLabel = v ?? levelLabel),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Induk Wilayah (Parent)',
              child: DropdownButtonFormField<String?>(
                initialValue: parentId,
                items: [
                  const DropdownMenuItem<String?>(value: null, child: Text('Tanpa Induk (Root)')),
                  ..._units.map(
                    (u) => DropdownMenuItem<String?>(
                      value: u['id']?.toString(),
                      child: Text('Level ${u['level'] ?? 0} · ${u['name'] ?? '-'}'),
                    ),
                  ),
                ],
                onChanged: (v) => setModal(() => parentId = v),
              ),
            ),
            const SizedBox(height: 18),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      if (nameCtrl.text.trim().isEmpty) return;
                      setModal(() => saving = true);
                      try {
                        await ref.read(apiClientProvider).dio.post(
                          '/admin/units',
                          data: {
                            'name': nameCtrl.text.trim(),
                            if (codeCtrl.text.trim().isNotEmpty) 'code': codeCtrl.text.trim(),
                            'type': levelLabel,
                            'parentId': ?parentId,
                          },
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          showLumbungSnack(context, 'Unit wilayah berhasil ditambahkan');
                          _load();
                        }
                      } catch (e) {
                        setModal(() => saving = false);
                        if (mounted) {
                          showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                        }
                      }
                    },
              child: Text(saving ? 'Menyimpan...' : 'Simpan Unit'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openAddUserSheet() async {
    final currentUser = ref.read(authProvider).user;
    final isOrgActor = currentUser?.scopeLevel == 'ORG' || currentUser?.roleCode == 'SUPER_ADMIN';

    final allowedRoles = _roles.where((r) {
      if (isOrgActor) return true;
      return (r['scopeLevel'] ?? 'UNIT').toString().toUpperCase() != 'ORG';
    }).toList();

    final nameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final passCtrl = TextEditingController(text: 'Password123!');
    String? roleId = allowedRoles.isNotEmpty ? allowedRoles.first['id']?.toString() : null;
    String? unitId = _units.isNotEmpty ? _units.first['id']?.toString() : null;
    bool saving = false;

    await showLumbungBottomSheet(
      context: context,
      title: 'Tambah User Baru',
      subtitle: isOrgActor
          ? 'Akses penuh role ORG & UNIT'
          : 'Anti-escalation aktif: hanya role level UNIT dalam cakupan Anda',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SvgLabeledField(
              label: 'Nama Lengkap *',
              child: TextField(controller: nameCtrl),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Email *',
              child: TextField(
                controller: emailCtrl,
                keyboardType: TextInputType.emailAddress,
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Password Awal *',
              child: TextField(controller: passCtrl),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Role Akses *',
              child: DropdownButtonFormField<String?>(
                initialValue: roleId,
                items: allowedRoles
                    .map(
                      (r) => DropdownMenuItem<String?>(
                        value: r['id']?.toString(),
                        child: Text(
                          '[${r['scopeLevel'] ?? 'UNIT'}] ${RbacConfig.formatRoleLabel((r['code'] ?? '').toString())}',
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setModal(() => roleId = v),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Penempatan Wilayah / Unit',
              child: DropdownButtonFormField<String?>(
                initialValue: unitId,
                items: _units
                    .map(
                      (u) => DropdownMenuItem<String?>(
                        value: u['id']?.toString(),
                        child: Text('Level ${u['level'] ?? 0} · ${u['name'] ?? '-'}'),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setModal(() => unitId = v),
              ),
            ),
            const SizedBox(height: 18),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      if (nameCtrl.text.trim().isEmpty || emailCtrl.text.trim().isEmpty) return;
                      setModal(() => saving = true);
                      try {
                        await ref.read(apiClientProvider).dio.post(
                          '/admin/users',
                          data: {
                            'name': nameCtrl.text.trim(),
                            'email': emailCtrl.text.trim(),
                            'password': passCtrl.text,
                            'roleId': ?roleId,
                            'unitId': ?unitId,
                          },
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          showLumbungSnack(context, 'User baru berhasil dibuat');
                          _load();
                        }
                      } catch (e) {
                        setModal(() => saving = false);
                        if (mounted) {
                          showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                        }
                      }
                    },
              child: Text(saving ? 'Menyimpan...' : 'Simpan User'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const LumbungLoading(message: 'Memuat struktur organisasi...');
    if (_error != null) return LumbungErrorView(message: _error!, onRetry: _load);

    return RefreshIndicator(
      color: AppColors.primaryDark,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SvgPageIntro(
            eyebrow: 'Manajemen Organisasi',
            title: 'Pengaturan Unit, User, dan Hak Akses',
          ),
          const SizedBox(height: 12),
          SvgPillTabBar(
            tabs: ['User & Task (${_users.length})', 'Wilayah & Unit (${_units.length})'],
            selectedIndex: _tabIndex,
            onChanged: (i) => setState(() => _tabIndex = i),
          ),
          const SizedBox(height: 14),
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SectionHeader(
                  title: _tabIndex == 0 ? 'Daftar User & Role' : 'Daftar Wilayah & Sub-Unit',
                  trailing: SvgPrimaryButton(
                    label: _tabIndex == 0 ? 'Tambah User' : 'Tambah Unit',
                    icon: Icons.add_rounded,
                    onPressed: _tabIndex == 0 ? _openAddUserSheet : _openAddUnitSheet,
                  ),
                ),
                const SizedBox(height: 14),
                if (_tabIndex == 1)
                  ..._units.map((u) {
                    final level = (u['level'] is num) ? (u['level'] as num).toInt() : 0;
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
                              alignment: Alignment.center,
                              child: Text(
                                'L$level',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.textPrimary,
                                ),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    (u['name'] ?? '-').toString(),
                                    style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                                  ),
                                  Text(
                                    '${u['code'] ?? '-'} • ${u['type'] ?? 'Level $level'}',
                                    style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                                  ),
                                ],
                              ),
                            ),
                            StatusBadge(
                              label: (u['isActive'] == false) ? 'Nonaktif' : 'Aktif',
                              tone: (u['isActive'] == false) ? BadgeTone.neutral : BadgeTone.green,
                            ),
                          ],
                        ),
                      ),
                    );
                  })
                else
                  ..._users.map((u) {
                    final roles = (u['roles'] as List?) ?? [];
                    final roleCode = roles.isNotEmpty && roles.first is Map
                        ? (roles.first['code'] ?? roles.first['role']?['code'] ?? '-').toString()
                        : (u['roleCode'] ?? '-').toString();
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: LumbungCard(
                        color: AppColors.inputBg,
                        padding: const EdgeInsets.all(12),
                        child: Row(
                          children: [
                            CircleAvatar(
                              radius: 18,
                              backgroundColor: AppColors.surface,
                              child: Text(
                                (u['name'] ?? 'U').toString().substring(0, 1).toUpperCase(),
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
                                    (u['name'] ?? '-').toString(),
                                    style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                                  ),
                                  Text(
                                    (u['email'] ?? '-').toString(),
                                    style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                                  ),
                                  const SizedBox(height: 4),
                                  StatusBadge(
                                    label: RbacConfig.formatRoleLabel(roleCode),
                                    tone: BadgeTone.neutral,
                                  ),
                                ],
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
