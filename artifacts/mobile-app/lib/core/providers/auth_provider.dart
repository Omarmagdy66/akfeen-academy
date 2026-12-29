import 'package:flutter/foundation.dart';

import '../../models/models.dart';
import '../api/api_client.dart';
import '../notifications/system_notification_service.dart';

class AuthProvider extends ChangeNotifier {
  AuthUser? _user;
  bool _loading = true;
  bool _busy = false;
  String? _error;

  AuthUser? get user => _user;
  bool get loading => _loading;
  bool get busy => _busy;
  String? get error => _error;
  bool get isAuthenticated => _user != null;

  Future<void> restoreSession() async {
    _loading = true;
    notifyListeners();
    try {
      await ApiClient.instance.init();
      final res = await ApiClient.instance.get('/auth/me');
      final u = res['user'];
      if (u is Map) {
        _user = AuthUser.fromJson(Map<String, dynamic>.from(u));
        await SystemNotificationService.instance.startListening(
          userId: _user!.id,
          role: _user!.role,
        );
      } else {
        _user = null;
        SystemNotificationService.instance.stopListening();
      }
    } catch (_) {
      _user = null;
      SystemNotificationService.instance.stopListening();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<bool> login(String email, String password) async {
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      final res = await ApiClient.instance.post(
        '/auth/login',
        data: {'email': email.trim(), 'password': password},
      );
      _user = AuthUser.fromJson(Map<String, dynamic>.from(res['user'] as Map));
      await SystemNotificationService.instance.startListening(
        userId: _user!.id,
        role: _user!.role,
      );
      return true;
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<bool> register({
    required String name,
    required String email,
    String? phone,
    required String password,
    required String role,
  }) async {
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      final res = await ApiClient.instance.post(
        '/auth/register',
        data: {
          'name': name.trim(),
          'email': email.trim(),
          if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
          'password': password,
          'role': role,
        },
      );
      _user = AuthUser.fromJson(Map<String, dynamic>.from(res['user'] as Map));
      await SystemNotificationService.instance.startListening(
        userId: _user!.id,
        role: _user!.role,
      );
      return true;
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    SystemNotificationService.instance.stopListening();
    try {
      await ApiClient.instance.post('/auth/logout');
    } catch (_) {
      // Clear local session regardless
    } finally {
      await ApiClient.instance.clearCookies();
      _user = null;
      notifyListeners();
    }
  }

  Future<String?> forgotPassword(String email) async {
    try {
      await ApiClient.instance.post(
        '/auth/forgot-password',
        data: {'email': email.trim()},
      );
      return null;
    } catch (e) {
      return e.toString();
    }
  }

  Future<String?> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    try {
      await ApiClient.instance.post(
        '/auth/change-password',
        data: {
          'currentPassword': currentPassword,
          'newPassword': newPassword,
        },
      );
      return null;
    } catch (e) {
      return e.toString();
    }
  }

  void clearError() {
    _error = null;
    notifyListeners();
  }
}
