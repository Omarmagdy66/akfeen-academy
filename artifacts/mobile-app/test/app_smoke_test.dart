import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

import 'package:akfeen_academy/core/api/api_client.dart';
import 'package:akfeen_academy/core/data/quran_surahs.dart';
import 'package:akfeen_academy/core/providers/auth_provider.dart';
import 'package:akfeen_academy/core/theme/app_theme.dart';
import 'package:akfeen_academy/models/models.dart';
import 'package:akfeen_academy/screens/auth/login_screen.dart';

void main() {
  group('Quran Surah Catalog Parity', () {
    test('contains exactly 114 surahs totaling 6236 ayahs', () {
      expect(kQuranSurahs.length, 114);
      final totalAyahs = kQuranSurahs.fold<int>(0, (sum, s) => sum + s.ayahs);
      expect(totalAyahs, kTotalQuranAyahs);
      expect(totalAyahs, 6236);
      expect(kQuranSurahs.first.name, 'الفاتحة');
      expect(kQuranSurahs.last.name, 'الناس');
    });
  });

  group('Model JSON Parsing', () {
    test('parses AuthUser, RichNotification, DiscountCoupon, and CouponValidation', () {
      final user = AuthUser.fromJson({
        'id': 7,
        'name': 'أحمد الطالب',
        'email': 'student@test.com',
        'role': 'student',
        'isActive': true,
      });
      expect(user.id, 7);
      expect(user.role, 'student');

      final notif = RichNotification.fromJson({
        'id': 12,
        'userId': 7,
        'type': 'discount',
        'title': 'خصم 20%',
        'body': 'استخدم الكود الآن',
        'priority': 'high',
        'actionUrl': '/dashboard/student/billing?coupon=AKF20',
        'actionLabel': 'تجديد الاشتراك',
        'couponCode': 'AKF20',
        'read': false,
        'createdAt': '2026-12-29T10:00:00.000Z',
      });
      expect(notif.couponCode, 'AKF20');
      expect(notif.priority, 'high');
      expect(notif.read, false);

      final coupon = DiscountCoupon.fromJson({
        'id': 1,
        'code': 'AKF20',
        'title': 'خصم التجديد',
        'discountLabel': '20%',
        'usedCount': 2,
        'maxUses': 50,
        'isActive': true,
      });
      expect(coupon.code, 'AKF20');
      expect(coupon.discountLabel, '20%');

      final validation = CouponValidation.fromJson({
        'valid': true,
        'coupon': {'code': 'AKF20', 'title': 'خصم التجديد'},
        'originalAmount': 499,
        'discountAmount': 99.8,
        'finalAmount': 399.2,
      });
      expect(validation.finalAmount, 399.2);
    });

    test('parses ClassroomRoomInfo, ClassroomPeer, and builds WebSocket URI', () {
      final room = ClassroomRoomInfo.fromJson({
        'sessionId': 4,
        'meetingRoom': 'akfeen-room-4',
        'provider': 'webrtc',
        'wsPath': '/api/ws/classroom?sessionId=4',
        'iceServers': [],
        'displayName': 'أحمد الطالب',
        'role': 'student',
        'status': 'live',
        'surah': 'الفاتحة',
        'durationMinutes': 45,
        'studentName': 'أحمد الطالب',
        'teacherName': 'الشيخ محمد',
      });
      expect(room.sessionId, 4);
      expect(room.provider, 'webrtc');
      expect(room.iceServers, isNotEmpty);

      final peer = ClassroomPeer.fromJson({
        'peerId': 'abc-123',
        'userId': 9,
        'name': 'الشيخ محمد',
        'role': 'teacher',
        'audioEnabled': true,
        'videoEnabled': false,
        'screenSharing': false,
        'handRaised': false,
      });
      expect(peer.videoEnabled, false);
      final raised = peer.copyWith(handRaised: true, audioEnabled: false);
      expect(raised.handRaised, true);
      expect(raised.audioEnabled, false);
      expect(raised.name, 'الشيخ محمد');

      final wsUri = ApiClient.instance
          .buildWebSocketUri('/api/ws/classroom?sessionId=4');
      expect(
        wsUri.toString(),
        'ws://127.0.0.1:5000/api/ws/classroom?sessionId=4',
      );
    });
  });

  group('LoginScreen Widget Smoke', () {
    testWidgets('renders RTL login form and validates empty inputs',
        (tester) async {
      await tester.pumpWidget(
        ChangeNotifierProvider(
          create: (_) => AuthProvider(),
          child: MaterialApp(
            theme: AkfeenTheme.dark,
            home: const Directionality(
              textDirection: TextDirection.rtl,
              child: LoginScreen(),
            ),
          ),
        ),
      );

      expect(find.text('أكاديمية عاكفين'), findsOneWidget);
      expect(find.text('تسجيل الدخول'), findsOneWidget);

      await tester.tap(find.text('تسجيل الدخول'));
      await tester.pumpAndSettle();

      expect(find.text('يرجى إدخال البريد الإلكتروني'), findsOneWidget);
      expect(find.text('يرجى إدخال كلمة المرور'), findsOneWidget);
    });
  });
}
