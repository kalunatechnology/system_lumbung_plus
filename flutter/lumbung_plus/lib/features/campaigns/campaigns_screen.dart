import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

/// Kampanye & Wilayah — disesuaikan 100% dengan Kampanye & Wilayah.svg + Card-1..4 + Popups.
class CampaignsScreen extends ConsumerStatefulWidget {
  const CampaignsScreen({super.key});

  @override
  ConsumerState<CampaignsScreen> createState() => _CampaignsScreenState();
}

class _CampaignsScreenState extends ConsumerState<CampaignsScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _campaigns = [];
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
      final res = await ref.read(apiClientProvider).dio.get('/campaigns');
      final raw = res.data is Map ? (res.data['data'] ?? res.data['campaigns'] ?? []) : [];
      final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
      setState(() {
        _campaigns = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = ApiClient.extractErrorMessage(e);
        _loading = false;
      });
    }
  }

  Future<void> _openAddCampaignSheet() async {
    final nameCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    bool submitting = false;

    await showLumbungBottomSheet(
      context: context,
      title: 'Tambah Kampanye Baru',
      subtitle: 'Kampanye terhubung ke wilayah sesuai cakupan Anda',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SvgLabeledField(
              label: 'Nama Kampanye *',
              child: TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(hintText: 'Misal: Sosialisasi Wilayah Jabar'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Deskripsi / Target',
              child: TextField(
                controller: descCtrl,
                maxLines: 3,
                decoration: const InputDecoration(hintText: 'Ringkasan tujuan dan sasaran...'),
              ),
            ),
            const SizedBox(height: 18),
            ElevatedButton(
              onPressed: submitting
                  ? null
                  : () async {
                      if (nameCtrl.text.trim().isEmpty) return;
                      setModal(() => submitting = true);
                      try {
                        await ref.read(apiClientProvider).dio.post(
                          '/campaigns',
                          data: {
                            'name': nameCtrl.text.trim(),
                            'description': descCtrl.text.trim(),
                            'status': 'ACTIVE',
                          },
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          showLumbungSnack(context, 'Kampanye berhasil ditambahkan');
                          _load();
                        }
                      } catch (e) {
                        setModal(() => submitting = false);
                        if (mounted) {
                          showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                        }
                      }
                    },
              child: Text(submitting ? 'Menyimpan...' : 'Simpan Kampanye'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openCampaignDetail(Map<String, dynamic> campaign) async {
    final campaignId = campaign['id'].toString();
    await showLumbungBottomSheet(
      context: context,
      title: (campaign['name'] ?? 'Detail Kampanye').toString(),
      subtitle: 'Agenda kegiatan, penugasan & check-in lapangan',
      child: _CampaignDetailSheet(campaignId: campaignId, campaign: campaign),
    );
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final canCreate = user != null &&
        {'SUPER_ADMIN', 'CAMPAIGN_DIRECTOR', 'CAMPAIGN_MANAGER', 'ADMIN_WILAYAH', 'KOORDINATOR_WILAYAH'}
            .contains(user.roleCode);

    if (_loading) return const LumbungLoading(message: 'Memuat daftar kampanye...');
    if (_error != null) return LumbungErrorView(message: _error!, onRetry: _load);

    final filtered = _campaigns.where((c) {
      if (_search.isEmpty) return true;
      return (c['name'] ?? '').toString().toLowerCase().contains(_search.toLowerCase());
    }).toList();

    return RefreshIndicator(
      color: AppColors.primaryDark,
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SvgPageIntro(
            eyebrow: 'Manajemen Kampanye',
            title: 'Daftar Kampanye & Workspace',
          ),
          const SizedBox(height: 14),
          LumbungCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SectionHeader(
                  title: 'Ringkasan',
                  subtitle: '${filtered.length} kampanye aktif dalam cakupan',
                  trailing: canCreate
                      ? SvgPrimaryButton(
                          label: 'Tambah',
                          icon: Icons.add_rounded,
                          onPressed: _openAddCampaignSheet,
                        )
                      : null,
                ),
                const SizedBox(height: 14),
                TextField(
                  onChanged: (v) => setState(() => _search = v),
                  decoration: const InputDecoration(
                    hintText: 'Cari nama kampanye atau wilayah...',
                    prefixIcon: Icon(Icons.search_rounded, color: AppColors.iconMuted, size: 20),
                  ),
                ),
                const SizedBox(height: 14),
                if (filtered.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Center(
                      child: Text(
                        'Belum ada kampanye dalam cakupan unit Anda.',
                        style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                      ),
                    ),
                  )
                else
                  ...filtered.map((c) {
                    final status = (c['status'] ?? 'ACTIVE').toString().toUpperCase();
                    final tone = status == 'ACTIVE'
                        ? BadgeTone.green
                        : status == 'COMPLETED'
                            ? BadgeTone.neutral
                            : BadgeTone.amber;
                    final eventsCount = c['_count']?['events'] ?? (c['events'] as List?)?.length ?? 0;

                    return Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: LumbungCard(
                        color: AppColors.inputBg,
                        padding: const EdgeInsets.all(14),
                        onTap: () => _openCampaignDetail(c),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    (c['name'] ?? '-').toString(),
                                    style: const TextStyle(
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                                StatusBadge(label: status, tone: tone),
                              ],
                            ),
                            if ((c['description'] ?? '').toString().isNotEmpty) ...[
                              const SizedBox(height: 5),
                              Text(
                                c['description'].toString(),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                              ),
                            ],
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                const Icon(Icons.event_note_outlined, size: 15, color: AppColors.iconMuted),
                                const SizedBox(width: 5),
                                Text(
                                  '$eventsCount kegiatan',
                                  style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                                ),
                                const Spacer(),
                                const Text(
                                  'Buka Workspace →',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.primaryDark,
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

class _CampaignDetailSheet extends ConsumerStatefulWidget {
  final String campaignId;
  final Map<String, dynamic> campaign;

  const _CampaignDetailSheet({required this.campaignId, required this.campaign});

  @override
  ConsumerState<_CampaignDetailSheet> createState() => _CampaignDetailSheetState();
}

class _CampaignDetailSheetState extends ConsumerState<_CampaignDetailSheet> {
  bool _loading = true;
  List<Map<String, dynamic>> _events = [];

  @override
  void initState() {
    super.initState();
    _loadEvents();
  }

  Future<void> _loadEvents() async {
    setState(() => _loading = true);
    try {
      final res = await ref.read(apiClientProvider).dio.get('/campaigns/${widget.campaignId}/events');
      final raw = res.data is Map ? (res.data['data'] ?? res.data['events'] ?? []) : [];
      final list = raw is List ? raw : [];
      setState(() {
        _events = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (_) {
      setState(() => _loading = false);
    }
  }

  Future<void> _addEvent() async {
    final titleCtrl = TextEditingController();
    final locationCtrl = TextEditingController();
    bool saving = false;

    await showLumbungBottomSheet(
      context: context,
      title: 'Tambah Agenda Kegiatan',
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SvgLabeledField(
              label: 'Judul Kegiatan *',
              child: TextField(
                controller: titleCtrl,
                decoration: const InputDecoration(hintText: 'Misal: Kunjungan Posko Bandung'),
              ),
            ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Lokasi / Posko',
              child: TextField(
                controller: locationCtrl,
                decoration: const InputDecoration(hintText: 'Kecamatan / Alamat posko'),
              ),
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      if (titleCtrl.text.trim().isEmpty) return;
                      setModal(() => saving = true);
                      try {
                        await ref.read(apiClientProvider).dio.post(
                          '/campaigns/${widget.campaignId}/events',
                          data: {
                            'title': titleCtrl.text.trim(),
                            'locationName': locationCtrl.text.trim(),
                            'scheduledAt': DateTime.now().add(const Duration(days: 1)).toIso8601String(),
                          },
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        _loadEvents();
                      } catch (e) {
                        setModal(() => saving = false);
                        if (mounted) {
                          showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                        }
                      }
                    },
              child: Text(saving ? 'Menyimpan...' : 'Simpan Agenda'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _doCheckInOut(Map<String, dynamic> event, {required bool isCheckOut}) async {
    final notesCtrl = TextEditingController();
    XFile? photo;
    Position? pos;
    bool busy = false;

    await showLumbungBottomSheet(
      context: context,
      title: isCheckOut ? 'Check-Out & Laporan Lapangan' : 'Check-In Lapangan (Kamera + GPS)',
      subtitle: (event['title'] ?? '').toString(),
      child: StatefulBuilder(
        builder: (ctx, setModal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () async {
                      final picker = ImagePicker();
                      final img = await picker.pickImage(
                        source: ImageSource.camera,
                        imageQuality: 75,
                      );
                      if (img != null) setModal(() => photo = img);
                    },
                    icon: const Icon(Icons.camera_alt_outlined, size: 18),
                    label: Text(photo == null ? 'Ambil Foto' : 'Foto Siap ✓'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () async {
                      try {
                        LocationPermission perm = await Geolocator.checkPermission();
                        if (perm == LocationPermission.denied) {
                          perm = await Geolocator.requestPermission();
                        }
                        if (perm == LocationPermission.denied ||
                            perm == LocationPermission.deniedForever) {
                          if (mounted) {
                            showLumbungSnack(context, 'Izin lokasi GPS ditolak', isError: true);
                          }
                          return;
                        }
                        final current = await Geolocator.getCurrentPosition();
                        setModal(() => pos = current);
                      } catch (e) {
                        if (mounted) showLumbungSnack(context, 'Gagal ambil GPS: $e', isError: true);
                      }
                    },
                    icon: const Icon(Icons.my_location_rounded, size: 18),
                    label: Text(pos == null ? 'Ambil GPS' : 'GPS Siap ✓'),
                  ),
                ),
              ],
            ),
            if (pos != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  'Koordinat: ${pos!.latitude.toStringAsFixed(5)}, ${pos!.longitude.toStringAsFixed(5)}',
                  style: const TextStyle(fontSize: 12, color: AppColors.greenText),
                ),
              ),
            const SizedBox(height: 12),
            SvgLabeledField(
              label: 'Catatan Lapangan',
              child: TextField(
                controller: notesCtrl,
                maxLines: 3,
                decoration: const InputDecoration(hintText: 'Tuliskan ringkasan kondisi lapangan...'),
              ),
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: busy
                  ? null
                  : () async {
                      setModal(() => busy = true);
                      try {
                        String? photoUrl;
                        if (photo != null) {
                          final form = FormData.fromMap({
                            'file': await MultipartFile.fromFile(photo!.path, filename: photo!.name),
                          });
                          final up = await ref.read(apiClientProvider).dio.post('/reports/upload', data: form);
                          final upData = up.data is Map ? (up.data['data'] ?? up.data) : {};
                          photoUrl = (upData['url'] ?? upData['fileUrl'])?.toString();
                        }

                        final eventId = event['id'].toString();
                        final endpoint = isCheckOut
                            ? '/campaigns/events/$eventId/checkout'
                            : '/campaigns/events/$eventId/checkin';
                        await ref.read(apiClientProvider).dio.post(
                          endpoint,
                          data: {
                            'latitude': pos?.latitude,
                            'longitude': pos?.longitude,
                            'notes': notesCtrl.text.trim(),
                            'photoUrl': ?photoUrl,
                          },
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        if (mounted) {
                          showLumbungSnack(
                            context,
                            isCheckOut ? 'Check-out berhasil dicatat' : 'Check-in berhasil dicatat',
                          );
                        }
                        _loadEvents();
                      } catch (e) {
                        setModal(() => busy = false);
                        if (mounted) {
                          showLumbungSnack(context, ApiClient.extractErrorMessage(e), isError: true);
                        }
                      }
                    },
              child: Text(busy ? 'Mengirim...' : (isCheckOut ? 'Kirim Check-Out' : 'Kirim Check-In')),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final canAddEvent = user != null &&
        {'SUPER_ADMIN', 'CAMPAIGN_DIRECTOR', 'CAMPAIGN_MANAGER', 'ADMIN_WILAYAH', 'KOORDINATOR_WILAYAH'}
            .contains(user.roleCode);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (canAddEvent) ...[
          SvgPrimaryButton(
            label: 'Tambah Agenda Kegiatan',
            icon: Icons.add_rounded,
            onPressed: _addEvent,
          ),
          const SizedBox(height: 12),
        ],
        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 20),
            child: LumbungLoading(message: 'Memuat agenda kegiatan...'),
          )
        else if (_events.isEmpty)
          const LumbungEmptyState(
            icon: Icons.event_busy_outlined,
            title: 'Belum ada kegiatan',
            subtitle: 'Tambahkan agenda kegiatan untuk mulai menugaskan tim lapangan.',
          )
        else
          ..._events.map((ev) {
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: LumbungCard(
                color: AppColors.inputBg,
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            (ev['title'] ?? '-').toString(),
                            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                          ),
                        ),
                        StatusBadge(
                          label: (ev['status'] ?? 'SCHEDULED').toString(),
                          tone: BadgeTone.neutral,
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${ev['locationName'] ?? 'Lokasi belum diisi'} • ${formatShortDate(ev['scheduledAt']?.toString())}',
                      style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () => _doCheckInOut(ev, isCheckOut: false),
                            child: const Text('Check-In'),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: ElevatedButton(
                            onPressed: () => _doCheckInOut(ev, isCheckOut: true),
                            child: const Text('Check-Out'),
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
    );
  }
}
