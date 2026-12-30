import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/auth/auth_provider.dart';
import '../../features/notifications/notifications_sheet.dart';
import '../auth/rbac_config.dart';
import '../theme/app_theme.dart';
import 'common_widgets.dart';

final unreadNotificationCountProvider = FutureProvider.autoDispose<int>((ref) async {
  final auth = ref.watch(authProvider);
  if (!auth.isAuthenticated) return 0;
  try {
    final res = await ref.read(apiClientProvider).dio.get('/notifications');
    final raw = res.data is Map ? (res.data['data'] ?? res.data['notifications'] ?? []) : [];
    final list = raw is List ? raw : (raw is Map && raw['items'] is List ? raw['items'] as List : []);
    return list.whereType<Map>().where((n) => n['isRead'] != true).length;
  } catch (_) {
    return 0;
  }
});

/// AppShell + Top Header 85dp + Circular Notification Bell Badge + Sidebar Drawer 324dp
/// 100% mengikuti layout SVG mobile Lumbung Plus.
class AppShell extends ConsumerWidget {
  final String currentLocation;
  final Widget child;

  const AppShell({
    super.key,
    required this.currentLocation,
    required this.child,
  });

  String _titleForLocation(String loc) {
    switch (loc) {
      case '/dashboard/database-bank':
        return 'Bank Data Warga & Pemilih';
      case '/dashboard/logistik':
        return 'Peta & Logistik Lapangan';
      case '/dashboard/laporan':
        return 'Pusat Dokumentasi & Laporan';
    }
    for (final item in RbacConfig.navItems) {
      if (item.route == loc) return item.label;
    }
    return 'Lumbung+';
  }

  String _eyebrowForLocation(String loc, String? orgId) {
    final shortOrg = (orgId != null && orgId.length >= 6)
        ? orgId.substring(0, 8).toUpperCase()
        : 'TENANT';
    switch (loc) {
      case '/dashboard':
        return 'TENANT ISOLATED · $shortOrg';
      case '/dashboard/kampanye':
        return 'MANAJEMEN KAMPANYE';
      case '/dashboard/organisasi':
        return 'MANAJEMEN ORGANISASI';
      case '/dashboard/tim':
        return 'DIREKTORI PERSONEL';
      case '/dashboard/sumber-daya':
        return 'INVENTARIS & LOGISTIK';
      case '/dashboard/logistik':
        return 'OPERASIONAL LAPANGAN';
      case '/dashboard/anggaran':
        return 'ARSALYNT BUDGETING ENGINE';
      case '/dashboard/database-bank':
        return 'DATA TERSTRUKTUR · RESIDENT';
      case '/dashboard/laporan':
        return 'AUDIT & DOKUMENTASI';
      default:
        return 'TENANT ISOLATED · $shortOrg';
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    final user = auth.user;
    final roleCode = user?.roleCode ?? 'OPERATOR';
    final navItems = RbacConfig.visibleNavForRole(roleCode);
    final allowed = RbacConfig.canAccessRoute(roleCode, currentLocation);
    final unreadCount = ref.watch(unreadNotificationCountProvider).valueOrNull ?? 0;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(85),
        child: Container(
          color: AppColors.surface,
          child: SafeArea(
            bottom: false,
            child: Container(
              height: 85,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: const BoxDecoration(
                color: AppColors.surface,
                border: Border(
                  bottom: BorderSide(color: AppColors.border, width: 0.6),
                ),
              ),
              child: Row(
                children: [
                  // Hamburger Menu (#7A8188 sesuai SVG)
                  Builder(
                    builder: (ctx) => IconButton(
                      onPressed: () => Scaffold.of(ctx).openDrawer(),
                      icon: const Icon(Icons.menu_rounded, color: AppColors.iconMuted, size: 26),
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(minWidth: 40, minHeight: 40),
                    ),
                  ),
                  const SizedBox(width: 8),
                  // Eyebrow Label + Bold Black Title
                  Expanded(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _eyebrowForLocation(currentLocation, user?.organizationId),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textMuted,
                            letterSpacing: 0.5,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          _titleForLocation(currentLocation),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textPrimary,
                            letterSpacing: -0.3,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  // Circular Notification Bell + Dark Badge (#272B30) sesuai SVG
                  GestureDetector(
                    onTap: () async {
                      await showNotificationsSheet(context, ref);
                      ref.invalidate(unreadNotificationCountProvider);
                    },
                    child: SizedBox(
                      width: 52,
                      height: 52,
                      child: Stack(
                        clipBehavior: Clip.none,
                        alignment: Alignment.center,
                        children: [
                          Container(
                            width: 46,
                            height: 46,
                            decoration: BoxDecoration(
                              color: AppColors.surface,
                              shape: BoxShape.circle,
                              border: Border.all(color: AppColors.border, width: 0.8),
                            ),
                            child: const Icon(
                              Icons.notifications_none_rounded,
                              color: AppColors.primaryDark,
                              size: 22,
                            ),
                          ),
                          Positioned(
                            top: 0,
                            right: 0,
                            child: Container(
                              constraints: const BoxConstraints(minWidth: 21, minHeight: 21),
                              padding: const EdgeInsets.symmetric(horizontal: 5),
                              alignment: Alignment.center,
                              decoration: const BoxDecoration(
                                color: AppColors.primaryDark,
                                shape: BoxShape.circle,
                              ),
                              child: Text(
                                unreadCount > 99 ? '99+' : '$unreadCount',
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.inputBg,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      drawer: Drawer(
        width: 324,
        backgroundColor: AppColors.surface,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.horizontal(right: Radius.circular(20)),
        ),
        child: SafeArea(
          child: Column(
            children: [
              // Brand & Tenant Box (sesuai Sidebar.svg)
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 18, 20, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 34,
                          height: 34,
                          decoration: BoxDecoration(
                            color: AppColors.primaryDark,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(Icons.home_work_rounded, color: Colors.white, size: 19),
                        ),
                        const SizedBox(width: 10),
                        const Text(
                          'Lumbung+',
                          style: TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            color: AppColors.textPrimary,
                            letterSpacing: -0.4,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    if (user != null)
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(13),
                        decoration: BoxDecoration(
                          color: AppColors.inputBg,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: AppColors.border, width: 0.8),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    user.organizationName ?? 'Organisasi Tenant',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                                StatusBadge(label: user.roleCode, tone: BadgeTone.green),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${user.name}${user.activeUnitName != null ? ' • ${user.activeUnitName}' : ''}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                            ),
                            if (user.unitScopes.length > 1) ...[
                              const SizedBox(height: 10),
                              OutlinedButton.icon(
                                onPressed: () {
                                  Navigator.of(context).pop();
                                  _showSwitchContextSheet(context, ref);
                                },
                                icon: const Icon(Icons.swap_horiz_rounded, size: 16),
                                label: const Text('Ganti Unit / Role'),
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(double.infinity, 34),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 6),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    'MENU AKSES (${navItems.length})',
                    style: const TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textMuted,
                      letterSpacing: 0.6,
                    ),
                  ),
                ),
              ),
              Expanded(
                child: ListView.builder(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                  itemCount: navItems.length,
                  itemBuilder: (ctx, i) {
                    final item = navItems[i];
                    final active = currentLocation == item.route;
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: InkWell(
                        onTap: () {
                          Navigator.of(ctx).pop();
                          context.go(item.route);
                        },
                        borderRadius: BorderRadius.circular(AppRadius.navPill),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                          decoration: BoxDecoration(
                            color: active ? AppColors.background : Colors.transparent,
                            borderRadius: BorderRadius.circular(AppRadius.navPill),
                          ),
                          child: Row(
                            children: [
                              Icon(
                                item.icon,
                                size: 20,
                                color: active ? AppColors.textPrimary : AppColors.iconMuted,
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  item.label,
                                  style: TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                                    color: active ? AppColors.textPrimary : AppColors.textMuted,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const Divider(),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
                child: Row(
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(
                        color: AppColors.greenText,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text(
                        'Isolasi Tenant & DPoP Aktif',
                        style: TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                      ),
                    ),
                    TextButton.icon(
                      onPressed: () async {
                        Navigator.of(context).pop();
                        await ref.read(authProvider.notifier).logout();
                        if (context.mounted) context.go('/login');
                      },
                      icon: const Icon(Icons.logout_rounded, size: 17, color: AppColors.redText),
                      label: const Text('Keluar', style: TextStyle(color: AppColors.redText)),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      body: allowed
          ? child
          : AccessDeniedView(
              roleCode: roleCode,
              onGoHome: () => context.go('/dashboard'),
            ),
    );
  }

  void _showSwitchContextSheet(BuildContext context, WidgetRef ref) {
    final user = ref.read(authProvider).user;
    if (user == null) return;

    showLumbungBottomSheet(
      context: context,
      title: 'Ganti Cakupan Unit & Role',
      subtitle: 'Pilih konteks penugasan aktif Anda',
      child: Column(
        children: user.unitScopes.map((scope) {
          final isCurrent = scope.unitId == user.activeUnitId && scope.roleCode == user.roleCode;
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: LumbungCard(
              color: isCurrent ? AppColors.background : AppColors.surface,
              onTap: () async {
                Navigator.of(context).pop();
                final ok = await ref
                    .read(authProvider.notifier)
                    .switchContext(unitId: scope.unitId, roleId: scope.roleId);
                if (context.mounted) {
                  showLumbungSnack(
                    context,
                    ok
                        ? 'Konteks beralih ke ${scope.unitName} (${scope.roleCode})'
                        : 'Gagal mengganti konteks.',
                    isError: !ok,
                  );
                  if (ok) context.go('/dashboard');
                }
              },
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          scope.unitName,
                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          RbacConfig.formatRoleLabel(scope.roleCode),
                          style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  if (isCurrent) const StatusBadge(label: 'Aktif', tone: BadgeTone.green),
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}
