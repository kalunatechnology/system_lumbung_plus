import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../core/auth/auth_models.dart';
import '../../core/network/api_client.dart';
import '../../core/network/dpop_service.dart';

final secureStorageProvider = Provider<FlutterSecureStorage>(
  (ref) => const FlutterSecureStorage(),
);

final dpopServiceProvider = Provider<DpopService>(
  (ref) => DpopService(ref.watch(secureStorageProvider)),
);

final tokenStorageProvider = Provider<TokenStorage>(
  (ref) => TokenStorage(ref.watch(secureStorageProvider)),
);

final apiClientProvider = Provider<ApiClient>(
  (ref) => ApiClient(
    tokenStorage: ref.watch(tokenStorageProvider),
    dpopService: ref.watch(dpopServiceProvider),
  ),
);

class AuthState {
  final AuthUser? user;
  final bool isInitializing;
  final bool isLoading;
  final String? error;

  const AuthState({
    this.user,
    this.isInitializing = true,
    this.isLoading = false,
    this.error,
  });

  bool get isAuthenticated => user != null;

  AuthState copyWith({
    AuthUser? user,
    bool clearUser = false,
    bool? isInitializing,
    bool? isLoading,
    String? error,
    bool clearError = false,
  }) {
    return AuthState(
      user: clearUser ? null : (user ?? this.user),
      isInitializing: isInitializing ?? this.isInitializing,
      isLoading: isLoading ?? this.isLoading,
      error: clearError ? null : (error ?? this.error),
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  final ApiClient _api;
  final TokenStorage _tokenStorage;

  AuthNotifier(this._api, this._tokenStorage) : super(const AuthState()) {
    restoreSession();
  }

  Future<void> restoreSession() async {
    state = state.copyWith(isInitializing: true, clearError: true);
    try {
      final token = await _tokenStorage.getAccessToken();
      if (token == null || token.isEmpty) {
        state = state.copyWith(clearUser: true, isInitializing: false);
        return;
      }
      await fetchMe();
      state = state.copyWith(isInitializing: false);
    } catch (_) {
      await _tokenStorage.clear();
      state = state.copyWith(clearUser: true, isInitializing: false);
    }
  }

  Future<bool> login({required String email, required String password}) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final res = await _api.dio.post(
        '/auth/login',
        data: {'email': email.trim(), 'password': password},
      );
      final body = res.data is Map ? (res.data['data'] ?? res.data) : <String, dynamic>{};
      final accessToken = (body['accessToken'] ?? body['token'])?.toString();
      final refreshToken = body['refreshToken']?.toString();
      final tokenType = (body['tokenType']?.toString() ?? 'DPoP');

      if (accessToken == null || accessToken.isEmpty) {
        throw Exception('Token akses tidak ditemukan pada respons login.');
      }

      await _tokenStorage.saveTokens(
        accessToken: accessToken,
        refreshToken: refreshToken,
        tokenType: tokenType,
      );

      final rawUser = body['user'];
      if (rawUser is Map<String, dynamic>) {
        state = state.copyWith(
          user: AuthUser.fromJson(rawUser),
          isLoading: false,
          isInitializing: false,
          clearError: true,
        );
      } else {
        await fetchMe();
        state = state.copyWith(isLoading: false, isInitializing: false);
      }
      return true;
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: ApiClient.extractErrorMessage(e),
      );
      return false;
    }
  }

  Future<void> fetchMe() async {
    final res = await _api.dio.get('/auth/me');
    final body = res.data is Map ? (res.data['data'] ?? res.data) : <String, dynamic>{};
    if (body is Map<String, dynamic>) {
      final userJson = body['user'] is Map<String, dynamic>
          ? <String, dynamic>{...body['user'] as Map<String, dynamic>, ...body}
          : body;
      state = state.copyWith(user: AuthUser.fromJson(userJson), clearError: true);
    }
  }

  Future<bool> switchContext({required String unitId, required String roleId}) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final res = await _api.dio.post(
        '/auth/switch-context',
        data: {'unitId': unitId, 'roleId': roleId},
      );
      final body = res.data is Map ? (res.data['data'] ?? res.data) : null;
      final nextToken = body is Map ? (body['accessToken'] ?? body['token']) : null;
      if (nextToken != null) {
        await _tokenStorage.saveTokens(
          accessToken: nextToken.toString(),
          refreshToken: body['refreshToken']?.toString(),
          tokenType: (body['tokenType']?.toString() ?? 'DPoP'),
        );
      }
      await fetchMe();
      state = state.copyWith(isLoading: false);
      return true;
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: ApiClient.extractErrorMessage(e),
      );
      return false;
    }
  }

  Future<void> logout() async {
    try {
      final refreshToken = await _tokenStorage.getRefreshToken();
      await _api.dio.post(
        '/auth/logout',
        data: refreshToken != null ? {'refreshToken': refreshToken} : {},
      );
    } catch (_) {
      // Abaikan error jaringan saat logout lokal
    } finally {
      await _tokenStorage.clear();
      state = const AuthState(isInitializing: false);
    }
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier(
    ref.watch(apiClientProvider),
    ref.watch(tokenStorageProvider),
  );
});
