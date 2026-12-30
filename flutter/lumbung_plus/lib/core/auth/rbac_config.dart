import 'package:flutter/material.dart';

class NavItemConfig {
  final String route;
  final String label;
  final IconData icon;
  final Set<String> allowedRoles;

  const NavItemConfig({
    required this.route,
    required this.label,
    required this.icon,
    required this.allowedRoles,
  });
}

/// Sinkron 100% dengan 13 Role V3 pada frontend/components/dashboard/DashboardShell.tsx
/// dan backend/src/config/roles.v3.config.js.
class RbacConfig {
  static const List<NavItemConfig> navItems = [
    NavItemConfig(
      route: '/dashboard',
      label: 'Dasbor Umum',
      icon: Icons.grid_view_rounded,
      allowedRoles: {
        'SUPER_ADMIN',
        'CAMPAIGN_DIRECTOR',
        'CAMPAIGN_MANAGER',
        'FINANCE_APPROVER',
        'MANAJEMEN',
        'ADMIN_WILAYAH',
        'KOORDINATOR_WILAYAH',
        'SEKRETARIS_WILAYAH',
        'BENDAHARA_WILAYAH',
        'FIELD_SUPERVISOR',
        'OPERATOR',
        'AUDITOR',
        'DONOR',
      },
    ),
    NavItemConfig(
      route: '/dashboard/kampanye',
      label: 'Kampanye & Wilayah',
      icon: Icons.campaign_outlined,
      allowedRoles: {
        'SUPER_ADMIN',
        'CAMPAIGN_DIRECTOR',
        'CAMPAIGN_MANAGER',
        'MANAJEMEN',
        'ADMIN_WILAYAH',
        'KOORDINATOR_WILAYAH',
        'FIELD_SUPERVISOR',
        'OPERATOR',
        'AUDITOR',
        'DONOR',
      },
    ),
    NavItemConfig(
      route: '/dashboard/organisasi',
      label: 'Organisasi & Akses',
      icon: Icons.account_tree_outlined,
      allowedRoles: {
        'SUPER_ADMIN',
        'ADMIN_WILAYAH',
      },
    ),
    NavItemConfig(
      route: '/dashboard/tim',
      label: 'Manajemen Tim',
      icon: Icons.groups_outlined,
      allowedRoles: {
        'SUPER_ADMIN',
        'CAMPAIGN_DIRECTOR',
        'CAMPAIGN_MANAGER',
        'MANAJEMEN',
        'ADMIN_WILAYAH',
        'KOORDINATOR_WILAYAH',
        'SEKRETARIS_WILAYAH',
        'FIELD_SUPERVISOR',
      },
    ),
    NavItemConfig(
      route: '/dashboard/sumber-daya',
      label: 'Perencanaan Sumber Daya',
      icon: Icons.inventory_2_outlined,
      allowedRoles: {
        'SUPER_ADMIN',
        'CAMPAIGN_DIRECTOR',
        'CAMPAIGN_MANAGER',
        'ADMIN_WILAYAH',
        'KOORDINATOR_WILAYAH',
        'SEKRETARIS_WILAYAH',
        'FIELD_SUPERVISOR',
      },
    ),
    NavItemConfig(
      route: '/dashboard/anggaran',
      label: 'Rancangan Anggaran',
      icon: Icons.account_balance_wallet_outlined,
      allowedRoles: {
        'SUPER_ADMIN',
        'CAMPAIGN_DIRECTOR',
        'FINANCE_APPROVER',
        'MANAJEMEN',
        'BENDAHARA_WILAYAH',
        'AUDITOR',
        'DONOR',
      },
    ),
    NavItemConfig(
      route: '/dashboard/database-bank',
      label: 'Bank Data Warga',
      icon: Icons.badge_outlined,
      allowedRoles: {
        'SUPER_ADMIN',
        'CAMPAIGN_DIRECTOR',
        'CAMPAIGN_MANAGER',
        'SEKRETARIS_WILAYAH',
        'FIELD_SUPERVISOR',
        'OPERATOR',
      },
    ),
    NavItemConfig(
      route: '/dashboard/logistik',
      label: 'Peta Logistik Lapangan',
      icon: Icons.map_outlined,
      allowedRoles: {
        'SUPER_ADMIN',
        'CAMPAIGN_DIRECTOR',
        'CAMPAIGN_MANAGER',
        'ADMIN_WILAYAH',
        'KOORDINATOR_WILAYAH',
        'FIELD_SUPERVISOR',
        'OPERATOR',
      },
    ),
    NavItemConfig(
      route: '/dashboard/laporan',
      label: 'Pusat Laporan',
      icon: Icons.description_outlined,
      allowedRoles: {
        'SUPER_ADMIN',
        'CAMPAIGN_DIRECTOR',
        'CAMPAIGN_MANAGER',
        'FINANCE_APPROVER',
        'MANAJEMEN',
        'ADMIN_WILAYAH',
        'KOORDINATOR_WILAYAH',
        'SEKRETARIS_WILAYAH',
        'BENDAHARA_WILAYAH',
        'FIELD_SUPERVISOR',
        'OPERATOR',
        'AUDITOR',
        'DONOR',
      },
    ),
  ];

  static List<NavItemConfig> visibleNavForRole(String roleCode) {
    final code = roleCode.toUpperCase();
    return navItems.where((item) => item.allowedRoles.contains(code)).toList();
  }

  static bool canAccessRoute(String roleCode, String location) {
    final code = roleCode.toUpperCase();
    if (code == 'SUPER_ADMIN' || code == 'PLATFORM_OWNER') return true;
    for (final item in navItems) {
      if (location == item.route) {
        return item.allowedRoles.contains(code);
      }
    }
    return true;
  }

  static String formatRoleLabel(String roleCode) {
    switch (roleCode.toUpperCase()) {
      case 'SUPER_ADMIN':
        return 'Super Admin (Organisasi)';
      case 'CAMPAIGN_DIRECTOR':
        return 'Campaign Director';
      case 'CAMPAIGN_MANAGER':
        return 'Campaign Manager';
      case 'FINANCE_APPROVER':
        return 'Finance Approver';
      case 'MANAJEMEN':
        return 'Manajemen Eksekutif';
      case 'ADMIN_WILAYAH':
        return 'Admin Wilayah';
      case 'KOORDINATOR_WILAYAH':
        return 'Koordinator (Wilayah/Unit)';
      case 'SEKRETARIS_WILAYAH':
        return 'Sekretaris (Wilayah/Unit)';
      case 'BENDAHARA_WILAYAH':
        return 'Bendahara (Wilayah/Unit)';
      case 'FIELD_SUPERVISOR':
        return 'Field Supervisor';
      case 'OPERATOR':
        return 'Petugas Lapangan';
      case 'AUDITOR':
        return 'Auditor Independen';
      case 'DONOR':
        return 'Donor / Mitra';
      default:
        return roleCode;
    }
  }
}
