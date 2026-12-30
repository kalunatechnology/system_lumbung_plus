import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../config/env_config.dart';
import 'dpop_service.dart';

class TokenStorage {
  static const _accessKey = 'lumbung_access_token';
  static const _refreshKey = 'lumbung_refresh_token';
  static const _tokenTypeKey = 'lumbung_token_type';

  final FlutterSecureStorage _storage;
  String? _cachedAccess;
  String? _cachedRefresh;
  String? _cachedType;

  TokenStorage(this._storage);

  Future<String?> getAccessToken() async {
    if (_cachedAccess != null && _cachedAccess!.isNotEmpty) return _cachedAccess;
    try {
      _cachedAccess = await _storage.read(key: _accessKey);
    } catch (_) {}
    return _cachedAccess;
  }

  Future<String?> getRefreshToken() async {
    if (_cachedRefresh != null && _cachedRefresh!.isNotEmpty) return _cachedRefresh;
    try {
      _cachedRefresh = await _storage.read(key: _refreshKey);
    } catch (_) {}
    return _cachedRefresh;
  }

  Future<String> getTokenType() async {
    if (_cachedType != null && _cachedType!.isNotEmpty) return _cachedType!;
    try {
      _cachedType = await _storage.read(key: _tokenTypeKey);
    } catch (_) {}
    return _cachedType ?? 'DPoP';
  }

  Future<void> saveTokens({
    required String accessToken,
    String? refreshToken,
    String tokenType = 'DPoP',
  }) async {
    _cachedAccess = accessToken;
    _cachedType = tokenType;
    if (refreshToken != null && refreshToken.isNotEmpty) {
      _cachedRefresh = refreshToken;
    }
    try {
      await _storage.write(key: _accessKey, value: accessToken);
      if (refreshToken != null && refreshToken.isNotEmpty) {
        await _storage.write(key: _refreshKey, value: refreshToken);
      }
      await _storage.write(key: _tokenTypeKey, value: tokenType);
    } catch (_) {}
  }

  Future<void> clear() async {
    _cachedAccess = null;
    _cachedRefresh = null;
    _cachedType = null;
    try {
      await _storage.delete(key: _accessKey);
      await _storage.delete(key: _refreshKey);
      await _storage.delete(key: _tokenTypeKey);
    } catch (_) {}
  }
}

class ApiClient {
  late final Dio dio;
  final TokenStorage tokenStorage;
  final DpopService dpopService;
  bool _isRefreshing = false;

  ApiClient({
    required this.tokenStorage,
    required this.dpopService,
  }) {
    dio = Dio(
      BaseOptions(
        baseUrl: EnvConfig.normalizedBaseUrl,
        connectTimeout: const Duration(seconds: 20),
        receiveTimeout: const Duration(seconds: 25),
        headers: {'Accept': 'application/json'},
      ),
    );

    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          try {
            final isAuthPublic = options.path.endsWith('/auth/login') ||
                options.path.endsWith('/auth/refresh');
            final accessToken = isAuthPublic ? null : await tokenStorage.getAccessToken();
            final tokenType = await tokenStorage.getTokenType();

            final dpopProof = await dpopService.createProof(
              method: options.method,
              uri: options.uri,
              accessToken: accessToken,
            );
            options.headers['DPoP'] = dpopProof;

            if (accessToken != null && accessToken.isNotEmpty) {
              final authVal = '$tokenType $accessToken';
              options.headers['Authorization'] = authVal;
              options.headers['X-Authorization'] = authVal;
            }

            handler.next(options);
          } catch (e) {
            handler.reject(
              DioException(
                requestOptions: options,
                error: e,
                message: 'Gagal menyiapkan keamanan request (DPoP): $e',
              ),
            );
          }
        },
        onError: (err, handler) async {
          final status = err.response?.statusCode;
          final isRefreshReq = err.requestOptions.path.endsWith('/auth/refresh');
          final isLoginReq = err.requestOptions.path.endsWith('/auth/login');
          final alreadyRetried = err.requestOptions.extra['_retried'] == true;

          if (status == 401 && !isRefreshReq && !isLoginReq && !alreadyRetried && !_isRefreshing) {
            _isRefreshing = true;
            try {
              final refreshed = await _tryRefreshToken();
              if (refreshed) {
                final retryOptions = err.requestOptions;
                retryOptions.extra['_retried'] = true;
                final response = await dio.fetch(retryOptions);
                _isRefreshing = false;
                return handler.resolve(response);
              }
            } catch (_) {
              // Refresh gagal -> biarkan 401 diteruskan
            } finally {
              _isRefreshing = false;
            }
          }
          handler.next(err);
        },
      ),
    );
  }

  Future<bool> _tryRefreshToken() async {
    final refreshToken = await tokenStorage.getRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) return false;

    final res = await dio.post(
      '/auth/refresh',
      data: {'refreshToken': refreshToken},
    );
    final data = res.data is Map ? (res.data['data'] ?? res.data) : null;
    final nextToken = data is Map ? (data['accessToken'] ?? data['token']) : null;
    if (nextToken != null) {
      await tokenStorage.saveTokens(
        accessToken: nextToken.toString(),
        refreshToken: data['refreshToken']?.toString(),
        tokenType: (data['tokenType']?.toString() ?? 'DPoP'),
      );
      return true;
    }
    return false;
  }

  static String extractErrorMessage(Object error) {
    if (error is DioException) {
      final status = error.response?.statusCode;
      final data = error.response?.data;
      if (data is Map) {
        final msg = data['message'] ?? data['error'];
        if (msg != null && msg.toString().isNotEmpty) return msg.toString();
      }
      if (status == 403) {
        return 'Akses ditolak (403): role atau cakupan unit Anda tidak memiliki izin.';
      }
      if (status != null) {
        return 'Server mengembalikan HTTP $status (${EnvConfig.normalizedBaseUrl}).';
      }
      if (error.type == DioExceptionType.connectionTimeout ||
          error.type == DioExceptionType.receiveTimeout ||
          error.type == DioExceptionType.sendTimeout) {
        return 'Koneksi timeout ke server (${EnvConfig.normalizedBaseUrl}).';
      }
      if (error.type == DioExceptionType.connectionError) {
        return 'Tidak dapat terhubung ke server (${EnvConfig.normalizedBaseUrl}). Periksa internet/DNS HP Anda.';
      }
      if (error.message != null && error.message!.trim().isNotEmpty) {
        return error.message!;
      }
      if (error.error != null) {
        return 'Kesalahan koneksi: ${error.error}';
      }
      return 'Terjadi kesalahan jaringan (${error.type.name}).';
    }
    return error.toString();
  }
}
