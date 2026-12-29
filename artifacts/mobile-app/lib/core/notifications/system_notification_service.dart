import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../models/models.dart';
import '../../screens/shared/billing_screen.dart';
import '../../screens/shared/notifications_screen.dart';
import '../api/api_client.dart';

class SystemNotificationService {
  SystemNotificationService._();

  static final SystemNotificationService instance =
      SystemNotificationService._();

  static const String channelUrgentId = 'akfeen_urgent';
  static const String channelCampaignsId = 'akfeen_campaigns';
  static const String channelGeneralId = 'akfeen_general';

  final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();
  final FlutterLocalNotificationsPlugin _plugin =
      FlutterLocalNotificationsPlugin();

  bool _initialized = false;
  bool _listening = false;
  bool _pollBusy = false;
  int? _currentUserId;
  String _currentRole = 'student';
  int _lastSeenId = 0;
  int _sseBackoffSeconds = 3;
  int _sessionEpoch = 0;

  CancelToken? _sseCancelToken;
  StreamSubscription<String>? _sseSub;
  Timer? _pollTimer;
  Timer? _reconnectTimer;
  String? _pendingLaunchPayload;

  String _prefsKeyForUser(int userId) => 'akfeen_last_notif_id_$userId';

  Future<void> init() async {
    if (_initialized || kIsWeb) return;
    try {
      const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
      const initSettings = InitializationSettings(android: androidInit);

      await _plugin.initialize(
        initSettings,
        onDidReceiveNotificationResponse: (NotificationResponse response) {
          _handlePayload(response.payload);
        },
      );

      final androidPlugin = _plugin.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
      if (androidPlugin != null) {
        await androidPlugin.createNotificationChannel(
          const AndroidNotificationChannel(
            channelUrgentId,
            'تذكيرات الجلسات والتنبيهات العاجلة',
            description: 'تنبيهات اقتراب موعد الحلقة والرسائل العاجلة',
            importance: Importance.max,
            playSound: true,
            enableVibration: true,
          ),
        );
        await androidPlugin.createNotificationChannel(
          const AndroidNotificationChannel(
            channelCampaignsId,
            'عروض وخصومات أكاديمية عاكفين',
            description: 'حملات الخصومات وكوبونات التجديد والعروض الخاصة',
            importance: Importance.high,
            playSound: true,
            enableVibration: true,
          ),
        );
        await androidPlugin.createNotificationChannel(
          const AndroidNotificationChannel(
            channelGeneralId,
            'إشعارات أكاديمية عاكفين',
            description: 'التحديثات العامة والواجبات والتقييمات',
            importance: Importance.defaultImportance,
            playSound: true,
          ),
        );
        await androidPlugin.requestNotificationsPermission();
      }

      final launchDetails = await _plugin.getNotificationAppLaunchDetails();
      if (launchDetails?.didNotificationLaunchApp == true) {
        _pendingLaunchPayload = launchDetails?.notificationResponse?.payload;
        if (_pendingLaunchPayload != null && _pendingLaunchPayload!.isNotEmpty) {
          Future<void>.delayed(const Duration(milliseconds: 800), () {
            final pending = _pendingLaunchPayload;
            _pendingLaunchPayload = null;
            if (pending != null) _handlePayload(pending);
          });
        }
      }

      _initialized = true;
    } catch (_) {
      // Safe no-op in headless widget tests or unsupported platforms
    }
  }

  Future<void> startListening({
    required int userId,
    required String role,
  }) async {
    if (kIsWeb) return;
    if (_listening && _currentUserId == userId) {
      _currentRole = role;
      return;
    }

    stopListening();
    final epoch = ++_sessionEpoch;
    _listening = true;
    _currentUserId = userId;
    _currentRole = role;
    _sseBackoffSeconds = 3;

    await init();
    if (!_listening || epoch != _sessionEpoch) return;

    await _seedOrCatchUp(userId, epoch);
    if (!_listening || epoch != _sessionEpoch) return;

    unawaited(_connectSse(epoch));
    _pollTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (!_listening || epoch != _sessionEpoch) return;
      unawaited(_pollOnce(epoch));
    });
  }

  void stopListening() {
    _listening = false;
    _sessionEpoch++;
    _currentUserId = null;
    _pollTimer?.cancel();
    _pollTimer = null;
    _reconnectTimer?.cancel();
    _reconnectTimer = null;
    unawaited(_sseSub?.cancel());
    _sseSub = null;
    _sseCancelToken?.cancel('stopped');
    _sseCancelToken = null;
  }

  Future<void> _seedOrCatchUp(int userId, int epoch) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final key = _prefsKeyForUser(userId);
      final hasStored = prefs.containsKey(key);
      _lastSeenId = prefs.getInt(key) ?? 0;

      final res = await ApiClient.instance.get('/notifications');
      if (!_listening || epoch != _sessionEpoch) return;

      final list = ((res['notifications'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => RichNotification.fromJson(Map<String, dynamic>.from(e)))
          .toList();

      if (list.isEmpty) {
        if (!hasStored) {
          await prefs.setInt(key, 0);
        }
        return;
      }

      int maxId = _lastSeenId;
      for (final n in list) {
        if (n.id > maxId) maxId = n.id;
      }

      if (!hasStored) {
        // First time on device: seed high-water mark so old history does not flood the shade.
        _lastSeenId = maxId;
        await prefs.setInt(key, maxId);
        return;
      }

      final freshUnread = list
          .where((n) => n.id > _lastSeenId && !n.read)
          .toList()
        ..sort((a, b) => a.id.compareTo(b.id));

      final toShow = freshUnread.length > 5
          ? freshUnread.sublist(freshUnread.length - 5)
          : freshUnread;

      for (final n in toShow) {
        await showNotification(n);
      }
      if (maxId > _lastSeenId) {
        _lastSeenId = maxId;
        await prefs.setInt(key, maxId);
      }
    } catch (_) {
      // Ignore transient network errors; SSE / polling will retry
    }
  }

  Future<void> _pollOnce(int epoch) async {
    if (_pollBusy || !_listening || _currentUserId == null) return;
    _pollBusy = true;
    try {
      final userId = _currentUserId!;
      final res = await ApiClient.instance.get('/notifications');
      if (!_listening || epoch != _sessionEpoch) return;

      final list = ((res['notifications'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => RichNotification.fromJson(Map<String, dynamic>.from(e)))
          .toList();

      if (list.isEmpty) return;

      final fresh = list
          .where((n) => n.id > _lastSeenId && !n.read)
          .toList()
        ..sort((a, b) => a.id.compareTo(b.id));

      int maxId = _lastSeenId;
      for (final n in list) {
        if (n.id > maxId) maxId = n.id;
      }

      for (final n in fresh) {
        await _markSeenAndShow(userId, n);
      }
      if (maxId > _lastSeenId) {
        await _saveLastSeenId(userId, maxId);
      }
    } catch (_) {
      // Silent retry on next interval
    } finally {
      _pollBusy = false;
    }
  }

  Future<void> _connectSse(int epoch) async {
    if (!_listening || epoch != _sessionEpoch || _currentUserId == null) return;
    final userId = _currentUserId!;

    final cancelToken = CancelToken();
    _sseCancelToken = cancelToken;

    try {
      final res = await ApiClient.instance.openSseStream(
        '/notifications/stream',
        cancelToken: cancelToken,
      );

      if (!_listening || epoch != _sessionEpoch) {
        cancelToken.cancel();
        return;
      }

      if (res.statusCode != 200 || res.data == null) {
        _scheduleReconnect(epoch);
        return;
      }

      _sseBackoffSeconds = 3;
      final buffer = StringBuffer();
      final decoded = res.data!.stream
          .cast<List<int>>()
          .transform(utf8.decoder);

      _sseSub = decoded.listen(
        (chunk) {
          if (!_listening || epoch != _sessionEpoch) return;
          buffer.write(chunk.replaceAll('\r\n', '\n'));
          var raw = buffer.toString();
          int boundary = raw.indexOf('\n\n');
          while (boundary != -1) {
            final frame = raw.substring(0, boundary);
            raw = raw.substring(boundary + 2);
            _handleSseFrame(userId, frame);
            boundary = raw.indexOf('\n\n');
          }
          buffer
            ..clear()
            ..write(raw);
        },
        onError: (_) => _scheduleReconnect(epoch),
        onDone: () => _scheduleReconnect(epoch),
        cancelOnError: true,
      );
    } catch (_) {
      if (_listening && epoch == _sessionEpoch) {
        _scheduleReconnect(epoch);
      }
    }
  }

  void _handleSseFrame(int userId, String frame) {
    if (frame.trim().isEmpty || frame.startsWith(':')) return;
    String eventName = 'message';
    final dataLines = <String>[];
    for (final line in frame.split('\n')) {
      if (line.startsWith('event:')) {
        eventName = line.substring(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.add(line.substring(5).trim());
      }
    }
    if (eventName != 'notification' || dataLines.isEmpty) return;
    try {
      final decoded = jsonDecode(dataLines.join('\n'));
      if (decoded is Map) {
        final n = RichNotification.fromJson(Map<String, dynamic>.from(decoded));
        if (n.id > _lastSeenId) {
          unawaited(_markSeenAndShow(userId, n));
        }
      }
    } catch (_) {
      // Ignore malformed frame
    }
  }

  void _scheduleReconnect(int epoch) {
    if (!_listening || epoch != _sessionEpoch) return;
    _reconnectTimer?.cancel();
    final delay = _sseBackoffSeconds;
    _sseBackoffSeconds = (_sseBackoffSeconds * 2).clamp(3, 30);
    _reconnectTimer = Timer(Duration(seconds: delay), () {
      if (_listening && epoch == _sessionEpoch) {
        unawaited(_connectSse(epoch));
      }
    });
  }

  Future<void> _markSeenAndShow(int userId, RichNotification n) async {
    if (n.id <= _lastSeenId) return;
    await _saveLastSeenId(userId, n.id);
    await showNotification(n);
  }

  Future<void> _saveLastSeenId(int userId, int id) async {
    if (id <= _lastSeenId) return;
    _lastSeenId = id;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt(_prefsKeyForUser(userId), id);
    } catch (_) {
      // Ignore persistence errors
    }
  }

  Future<void> showNotification(RichNotification n) async {
    if (kIsWeb) return;
    await init();
    try {
      final String channelId;
      final String channelName;
      final Importance importance;
      final Priority priority;

      if (n.priority == 'urgent' || n.type == 'session_reminder') {
        channelId = channelUrgentId;
        channelName = 'تذكيرات الجلسات والتنبيهات العاجلة';
        importance = Importance.max;
        priority = Priority.max;
      } else if (n.type == 'discount' ||
          n.type == 'campaign' ||
          (n.couponCode != null && n.couponCode!.isNotEmpty)) {
        channelId = channelCampaignsId;
        channelName = 'عروض وخصومات أكاديمية عاكفين';
        importance = Importance.high;
        priority = Priority.high;
      } else {
        channelId = channelGeneralId;
        channelName = 'إشعارات أكاديمية عاكفين';
        importance = Importance.defaultImportance;
        priority = Priority.defaultPriority;
      }

      final displayBody = (n.couponCode != null &&
              n.couponCode!.isNotEmpty &&
              !n.body.contains(n.couponCode!))
          ? '${n.body}\nكود الخصم: ${n.couponCode}'
          : n.body;

      final details = NotificationDetails(
        android: AndroidNotificationDetails(
          channelId,
          channelName,
          importance: importance,
          priority: priority,
          playSound: true,
          enableVibration: true,
          icon: '@mipmap/ic_launcher',
          styleInformation: BigTextStyleInformation(
            displayBody,
            contentTitle: n.title,
            summaryText: 'أكاديمية عاكفين',
          ),
        ),
      );

      final payload = jsonEncode({
        'notificationId': n.id,
        'type': n.type,
        'actionUrl': n.actionUrl,
        'couponCode': n.couponCode,
      });

      final notifId = n.id > 0 ? (n.id & 0x7fffffff) : DateTime.now().millisecondsSinceEpoch & 0x7fffffff;
      await _plugin.show(notifId, n.title, displayBody, details, payload: payload);
    } catch (_) {
      // Safe no-op in headless tests
    }
  }

  Future<void> showLocalTestNotification() async {
    if (kIsWeb) return;
    await init();
    try {
      const title = 'أكاديمية عاكفين — إشعار تجريبي';
      const body =
          'تم تفعيل إشعارات شريط الهاتف بنجاح! ستصلك تذكيرات الجلسات وعروض الخصم هنا.';
      const details = NotificationDetails(
        android: AndroidNotificationDetails(
          channelCampaignsId,
          'عروض وخصومات أكاديمية عاكفين',
          importance: Importance.high,
          priority: Priority.high,
          playSound: true,
          enableVibration: true,
          icon: '@mipmap/ic_launcher',
          styleInformation: BigTextStyleInformation(
            body,
            contentTitle: title,
            summaryText: 'أكاديمية عاكفين',
          ),
        ),
      );
      await _plugin.show(
        990001,
        title,
        body,
        details,
        payload: jsonEncode({'type': 'test'}),
      );
    } catch (_) {
      // Safe no-op in headless tests
    }
  }

  void _handlePayload(String? payload) {
    final nav = navigatorKey.currentState;
    if (nav == null) return;

    String? actionUrl;
    String? couponCode;
    if (payload != null && payload.isNotEmpty) {
      try {
        final decoded = jsonDecode(payload);
        if (decoded is Map) {
          actionUrl = decoded['actionUrl']?.toString();
          couponCode = decoded['couponCode']?.toString();
        }
      } catch (_) {
        // Ignore malformed payload
      }
    }

    if (couponCode == null || couponCode.isEmpty) {
      if (actionUrl != null && actionUrl.contains('coupon=')) {
        final uri = Uri.tryParse('http://local$actionUrl');
        couponCode = uri?.queryParameters['coupon'];
      }
    }

    final isBillingTarget =
        (couponCode != null && couponCode.isNotEmpty) ||
            (actionUrl != null && actionUrl.contains('billing'));

    if (isBillingTarget && (_currentRole == 'student' || _currentRole == 'parent')) {
      nav.push(
        MaterialPageRoute<void>(
          builder: (_) => BillingScreen(
            isParent: _currentRole == 'parent',
            initialCouponCode: couponCode,
          ),
        ),
      );
      return;
    }

    nav.push(
      MaterialPageRoute<void>(
        builder: (_) => NotificationsScreen(
          isParent: _currentRole == 'parent',
        ),
      ),
    );
  }
}
