import 'package:flutter_dotenv/flutter_dotenv.dart';

class EnvConfig {
  static const String _dartDefineUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: '',
  );

  /// Prioritas:
  /// 1. --dart-define=API_BASE_URL=... (jika diberikan saat build/run)
  /// 2. File .env (API_BASE_URL)
  /// 3. Fallback default backend lokal PORT 4000 emulator Android
  static String get apiBaseUrl {
    if (_dartDefineUrl.trim().isNotEmpty) return _dartDefineUrl.trim();
    final fromEnv = dotenv.maybeGet('API_BASE_URL')?.trim();
    if (fromEnv != null && fromEnv.isNotEmpty) return fromEnv;
    return 'http://10.0.2.2:4000/api';
  }

  static String get appEnv => dotenv.maybeGet('APP_ENV')?.trim() ?? 'development';

  static String get normalizedBaseUrl {
    var trimmed = apiBaseUrl;
    while (trimmed.endsWith('/')) {
      trimmed = trimmed.substring(0, trimmed.length - 1);
    }
    if (!trimmed.endsWith('/api')) {
      trimmed = '$trimmed/api';
    }
    return trimmed;
  }
}
