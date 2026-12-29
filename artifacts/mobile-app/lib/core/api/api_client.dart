import 'dart:io';

import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:path_provider/path_provider.dart';

import '../config/app_config.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;

  ApiException(this.message, {this.statusCode});

  @override
  String toString() => message;
}

class ApiClient {
  ApiClient._();

  static final ApiClient instance = ApiClient._();

  late final Dio _dio = Dio(
    BaseOptions(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: const Duration(seconds: 12),
      receiveTimeout: const Duration(seconds: 20),
      headers: const {'Content-Type': 'application/json'},
      validateStatus: (status) => status != null && status < 500,
    ),
  );

  CookieJar _cookieJar = CookieJar();
  bool _initialized = false;

  Future<void> init() async {
    if (_initialized) return;
    await AppConfig.load();
    _dio.options.baseUrl = AppConfig.apiBaseUrl;
    try {
      final dir = await getApplicationDocumentsDirectory();
      final cookieDir = Directory('${dir.path}/.akfeen_cookies');
      if (!cookieDir.existsSync()) {
        cookieDir.createSync(recursive: true);
      }
      _cookieJar = PersistCookieJar(storage: FileStorage(cookieDir.path));
    } catch (_) {
      _cookieJar = CookieJar();
    }
    _dio.interceptors.clear();
    _dio.interceptors.add(CookieManager(_cookieJar));
    _initialized = true;
  }

  void syncBaseUrl() {
    _dio.options.baseUrl = AppConfig.apiBaseUrl;
  }

  Future<void> clearCookies() async {
    await _cookieJar.deleteAll();
  }

  Future<String> getCookieHeader(Uri uri) async {
    await init();
    final cookies = await _cookieJar.loadForRequest(uri);
    return cookies.map((c) => '${c.name}=${c.value}').join('; ');
  }

  Uri buildWebSocketUri(String wsPath) {
    final apiUri = Uri.parse(AppConfig.apiBaseUrl);
    final wsScheme = apiUri.scheme == 'https' ? 'wss' : 'ws';
    final wsUri = Uri.parse(wsPath.startsWith('/') ? wsPath : '/$wsPath');
    return Uri(
      scheme: wsScheme,
      host: apiUri.host,
      port: apiUri.hasPort ? apiUri.port : null,
      path: wsUri.path,
      query: wsUri.hasQuery ? wsUri.query : null,
    );
  }

  Future<Map<String, dynamic>> get(
    String path, {
    Map<String, dynamic>? query,
  }) async {
    return _request(() => _dio.get(path, queryParameters: query));
  }

  Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? data,
  }) async {
    return _request(() => _dio.post(path, data: data));
  }

  Future<Map<String, dynamic>> put(
    String path, {
    Map<String, dynamic>? data,
  }) async {
    return _request(() => _dio.put(path, data: data));
  }

  Future<Map<String, dynamic>> patch(
    String path, {
    Map<String, dynamic>? data,
  }) async {
    return _request(() => _dio.patch(path, data: data));
  }

  Future<Map<String, dynamic>> delete(String path) async {
    return _request(() => _dio.delete(path));
  }

  Future<Response<ResponseBody>> openSseStream(
    String path, {
    CancelToken? cancelToken,
  }) async {
    await init();
    return _dio.get<ResponseBody>(
      path,
      cancelToken: cancelToken,
      options: Options(
        responseType: ResponseType.stream,
        receiveTimeout: const Duration(hours: 1),
        headers: const {
          'Accept': 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
        validateStatus: (status) => status != null && status < 500,
      ),
    );
  }

  Future<Map<String, dynamic>> _request(
    Future<Response<dynamic>> Function() run,
  ) async {
    try {
      final res = await run();
      final raw = res.data;
      final Map<String, dynamic> body = raw is Map<String, dynamic>
          ? raw
          : raw is Map
              ? Map<String, dynamic>.from(raw)
              : <String, dynamic>{};
      final status = res.statusCode ?? 0;
      if (status >= 200 && status < 300) {
        return body;
      }
      final err = body['error'] ?? body['message'] ?? 'حدث خطأ غير متوقع ($status)';
      throw ApiException(err.toString(), statusCode: status);
    } on ApiException {
      rethrow;
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.connectionError) {
        throw ApiException(
          'تعذر الاتصال بالخادم (${AppConfig.apiBaseUrl}). تأكد من تشغيل الخادم وضبط العنوان.',
        );
      }
      final data = e.response?.data;
      if (data is Map && (data['error'] != null || data['message'] != null)) {
        throw ApiException(
          (data['error'] ?? data['message']).toString(),
          statusCode: e.response?.statusCode,
        );
      }
      throw ApiException('فشل الاتصال بالخادم، حاول مرة أخرى.');
    }
  }
}
