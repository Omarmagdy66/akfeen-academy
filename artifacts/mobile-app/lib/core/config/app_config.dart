import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

class AppConfig {
  AppConfig._();

  static const String _keyApiUrl = 'akfeen_api_base_url';
  static const String _keyWebUrl = 'akfeen_web_base_url';

  static const String _envApiBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const String _envWebBaseUrl = String.fromEnvironment('WEB_BASE_URL');

  /// Production Render.com backend URL used by release APKs unless overridden.
  static const String productionApiBaseUrl =
      'https://akfeen-academy.onrender.com/api';
  static const String productionWebBaseUrl =
      'https://akfeen-academy.onrender.com';

  /// Default assumes `adb reverse tcp:5000 tcp:5000` in debug mode.
  static const String defaultApiBaseUrl = _envApiBaseUrl != ''
      ? _envApiBaseUrl
      : (kReleaseMode ? productionApiBaseUrl : 'http://127.0.0.1:5000/api');
  static const String emulatorApiBaseUrl = 'http://10.0.2.2:5000/api';
  static const String defaultWebBaseUrl = _envWebBaseUrl != ''
      ? _envWebBaseUrl
      : (kReleaseMode ? productionWebBaseUrl : 'http://127.0.0.1:5173');

  static String _apiBaseUrl = defaultApiBaseUrl;
  static String _webBaseUrl = defaultWebBaseUrl;

  static String get apiBaseUrl => _apiBaseUrl;
  static String get webBaseUrl => _webBaseUrl;

  static Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedApi = prefs.getString(_keyApiUrl);
      final savedWeb = prefs.getString(_keyWebUrl);
      if (savedApi != null && savedApi.trim().isNotEmpty) {
        _apiBaseUrl = _normalizeUrl(savedApi);
      }
      if (savedWeb != null && savedWeb.trim().isNotEmpty) {
        _webBaseUrl = _normalizeUrl(savedWeb);
      }
    } catch (_) {
      // Keep defaults in test/headless environments
    }
  }

  static Future<void> setApiBaseUrl(String url) async {
    final normalized = _normalizeUrl(url);
    _apiBaseUrl = normalized;
    final uri = Uri.tryParse(normalized);
    if (uri != null && uri.hasAuthority) {
      if (uri.hasPort) {
        final webPort = uri.port == 5000 ? 5173 : uri.port;
        _webBaseUrl = '${uri.scheme}://${uri.host}:$webPort';
      } else {
        _webBaseUrl = '${uri.scheme}://${uri.host}';
      }
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyApiUrl, _apiBaseUrl);
      await prefs.setString(_keyWebUrl, _webBaseUrl);
    } catch (_) {
      // Ignore persistence errors
    }
  }

  static String _normalizeUrl(String raw) {
    final trimmed = raw.trim().replaceAll(RegExp(r'/+$'), '');
    return trimmed.isEmpty ? defaultApiBaseUrl : trimmed;
  }
}
