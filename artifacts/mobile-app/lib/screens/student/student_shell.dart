import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../shared/account_screen.dart';
import '../shared/notifications_screen.dart';
import 'student_hifz_screen.dart';
import 'student_home_screen.dart';
import 'student_homework_screen.dart';
import 'student_sessions_screen.dart';

class StudentShell extends StatefulWidget {
  const StudentShell({super.key});

  @override
  State<StudentShell> createState() => _StudentShellState();
}

class _StudentShellState extends State<StudentShell> {
  int _index = 0;
  int _unread = 0;

  @override
  void initState() {
    super.initState();
    _refreshUnread();
  }

  Future<void> _refreshUnread() async {
    try {
      final res = await ApiClient.instance.get('/notifications');
      final list = (res['notifications'] as List?) ?? const [];
      final count = list.whereType<Map>().where((n) => n['read'] != true).length;
      if (mounted) setState(() => _unread = count);
    } catch (_) {}
  }

  void _openNotifications() {
    Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => NotificationsScreen(onUnreadChanged: _refreshUnread),
      ),
    ).then((_) => _refreshUnread());
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      StudentHomeScreen(
        unreadCount: _unread,
        onOpenNotifications: _openNotifications,
        onNavigateTab: (i) => setState(() => _index = i),
      ),
      const StudentSessionsScreen(),
      const StudentHifzScreen(),
      const StudentHomeworkScreen(),
      const AccountScreen(),
    ];

    return Scaffold(
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home_rounded),
            label: 'الرئيسية',
          ),
          NavigationDestination(
            icon: Icon(Icons.video_call_outlined),
            selectedIcon: Icon(Icons.video_call_rounded),
            label: 'جلساتي',
          ),
          NavigationDestination(
            icon: Icon(Icons.menu_book_outlined),
            selectedIcon: Icon(Icons.menu_book_rounded),
            label: 'الحفظ والذكاء',
          ),
          NavigationDestination(
            icon: Icon(Icons.assignment_outlined),
            selectedIcon: Icon(Icons.assignment_rounded),
            label: 'الواجبات',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline_rounded),
            selectedIcon: Icon(Icons.person_rounded),
            label: 'حسابي',
          ),
        ],
      ),
    );
  }
}

Widget buildBellButton(int unread, VoidCallback onPressed) {
  return Stack(
    alignment: Alignment.center,
    children: [
      IconButton(
        tooltip: 'الإشعارات',
        icon: const Icon(Icons.notifications_outlined,
            color: AkfeenColors.goldLight),
        onPressed: onPressed,
      ),
      if (unread > 0)
        Positioned(
          top: 8,
          left: 8,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
            decoration: BoxDecoration(
              color: AkfeenColors.gold,
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(
              unread > 9 ? '9+' : '$unread',
              style: const TextStyle(
                color: AkfeenColors.bg,
                fontSize: 9,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
        ),
    ],
  );
}
