import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/network/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_provider.dart';

Future<void> showNotificationsSheet(BuildContext context, WidgetRef ref) {
  return showLumbungBottomSheet(
    context: context,
    title: 'Notifikasi Lintas Role',
    subtitle: 'Persetujuan, penugasan, dan revisi terbaru',
    child: const _NotificationsSheetBody(),
  );
}

class _NotificationsSheetBody extends ConsumerStatefulWidget {
  const _NotificationsSheetBody();

  @override
  ConsumerState<_NotificationsSheetBody> createState() => _NotificationsSheetBodyState();
}

class _NotificationsSheetBodyState extends ConsumerState<_NotificationsSheetBody> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _items = [];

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
      final res = await ref.read(apiClientProvider).dio.get('/notifications');
      final raw = res.data is Map ? (res.data['data'] ?? res.data['notifications'] ?? []) : [];
      final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
      setState(() {
        _items = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = ApiClient.extractErrorMessage(e);
        _loading = false;
      });
    }
  }

  Future<void> _openNotification(Map<String, dynamic> item) async {
    final id = item['id']?.toString();
    if (id != null && id.isNotEmpty && item['isRead'] != true) {
      try {
        await ref.read(apiClientProvider).dio.patch('/notifications/$id/read');
      } catch (_) {}
    }

    if (!mounted) return;
    Navigator.of(context).pop();

    final link = (item['link'] ?? item['actionUrl'] ?? '').toString();
    if (link.startsWith('/dashboard')) {
      context.go(link);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 28),
        child: LumbungLoading(message: 'Memuat notifikasi...'),
      );
    }
    if (_error != null) {
      return LumbungErrorView(message: _error!, onRetry: _load);
    }
    if (_items.isEmpty) {
      return const LumbungEmptyState(
        icon: Icons.notifications_none_rounded,
        title: 'Belum ada notifikasi',
        subtitle: 'Aktivitas persetujuan, penugasan, dan laporan akan tampil di sini.',
      );
    }

    return Column(
      children: _items.map((item) {
        final isRead = item['isRead'] == true;
        return Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: LumbungCard(
            color: isRead ? AppColors.surface : const Color(0xFFF9FAFB),
            padding: const EdgeInsets.all(12),
            onTap: () => _openNotification(item),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 8,
                  height: 8,
                  margin: const EdgeInsets.only(top: 6, right: 10),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: isRead ? AppColors.border : AppColors.primaryDark,
                  ),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        (item['title'] ?? 'Notifikasi').toString(),
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: isRead ? FontWeight.w500 : FontWeight.w700,
                          color: AppColors.textPrimary,
                        ),
                      ),
                      if (item['message'] != null) ...[
                        const SizedBox(height: 3),
                        Text(
                          item['message'].toString(),
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary,
                          ),
                        ),
                      ],
                      const SizedBox(height: 5),
                      Text(
                        formatShortDate(item['createdAt']?.toString()),
                        style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      }).toList(),
    );
  }
}
