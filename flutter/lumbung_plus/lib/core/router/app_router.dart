import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/auth/auth_provider.dart';
import '../../features/auth/login_screen.dart';
import '../../features/budgets/budgets_screen.dart';
import '../../features/campaigns/campaigns_screen.dart';
import '../../features/dashboard/dashboard_screen.dart';
import '../../features/logistics/logistics_screen.dart';
import '../../features/organization/organization_screen.dart';
import '../../features/reports/reports_screen.dart';
import '../../features/residents/residents_screen.dart';
import '../../features/resources/resources_screen.dart';
import '../../features/team/team_screen.dart';
import '../widgets/app_shell.dart';
import '../widgets/common_widgets.dart';

final appRouterProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authProvider);

  return GoRouter(
    initialLocation: '/dashboard',
    redirect: (context, state) {
      if (authState.isInitializing) return '/splash';

      final isAuth = authState.isAuthenticated;
      final loc = state.matchedLocation;

      if (!isAuth && loc != '/login') return '/login';
      if (isAuth && (loc == '/login' || loc == '/splash' || loc == '/')) {
        return '/dashboard';
      }
      return null;
    },
    routes: [
      GoRoute(
        path: '/splash',
        builder: (context, state) => const Scaffold(
          body: LumbungLoading(message: 'Memverifikasi sesi DPoP...'),
        ),
      ),
      GoRoute(
        path: '/login',
        builder: (context, state) => const LoginScreen(),
      ),
      ShellRoute(
        builder: (context, state, child) => AppShell(
          currentLocation: state.matchedLocation,
          child: child,
        ),
        routes: [
          GoRoute(
            path: '/dashboard',
            builder: (context, state) => const DashboardScreen(),
          ),
          GoRoute(
            path: '/dashboard/kampanye',
            builder: (context, state) => const CampaignsScreen(),
          ),
          GoRoute(
            path: '/dashboard/organisasi',
            builder: (context, state) => const OrganizationScreen(),
          ),
          GoRoute(
            path: '/dashboard/tim',
            builder: (context, state) => const TeamScreen(),
          ),
          GoRoute(
            path: '/dashboard/sumber-daya',
            builder: (context, state) => const ResourcesScreen(),
          ),
          GoRoute(
            path: '/dashboard/logistik',
            builder: (context, state) => const LogisticsScreen(),
          ),
          GoRoute(
            path: '/dashboard/anggaran',
            builder: (context, state) => const BudgetsScreen(),
          ),
          GoRoute(
            path: '/dashboard/database-bank',
            builder: (context, state) => const ResidentsScreen(),
          ),
          GoRoute(
            path: '/dashboard/laporan',
            builder: (context, state) => const ReportsScreen(),
          ),
        ],
      ),
    ],
  );
});
