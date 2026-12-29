import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'core/notifications/system_notification_service.dart';
import 'core/providers/auth_provider.dart';
import 'core/theme/app_theme.dart';
import 'screens/admin/admin_shell.dart';
import 'screens/auth/login_screen.dart';
import 'screens/auth/splash_screen.dart';
import 'screens/parent/parent_shell.dart';
import 'screens/student/student_shell.dart';
import 'screens/teacher/teacher_shell.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemNotificationService.instance.init();
  runApp(
    ChangeNotifierProvider(
      create: (_) => AuthProvider()..restoreSession(),
      child: const AkfeenAcademyApp(),
    ),
  );
}

class AkfeenAcademyApp extends StatelessWidget {
  const AkfeenAcademyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      navigatorKey: SystemNotificationService.instance.navigatorKey,
      title: 'أكاديمية عاكفين',
      debugShowCheckedModeBanner: false,
      theme: AkfeenTheme.dark,
      locale: const Locale('ar'),
      supportedLocales: const [Locale('ar'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: child ?? const SizedBox.shrink(),
      ),
      home: const _RootGate(),
    );
  }
}

class _RootGate extends StatelessWidget {
  const _RootGate();

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    if (auth.loading) return const SplashScreen();
    final user = auth.user;
    if (user == null) return const LoginScreen();

    switch (user.role) {
      case 'admin':
        return const AdminShell();
      case 'teacher':
        return const TeacherShell();
      case 'parent':
        return const ParentShell();
      case 'student':
      default:
        return const StudentShell();
    }
  }
}
