import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../core/notifications/system_notification_service.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/theme/app_theme.dart';
import '../../widgets/akfeen_widgets.dart';
import 'billing_screen.dart';
import 'messages_screen.dart';
import 'notifications_screen.dart';

class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final user = auth.user;

    return Scaffold(
      appBar: AppBar(title: const Text('حسابي والإعدادات')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          AkfeenCard(
            child: Row(
              children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: AkfeenColors.gold,
                  child: Text(
                    (user?.name.isNotEmpty ?? false) ? user!.name[0] : '؟',
                    style: const TextStyle(
                      color: AkfeenColors.bg,
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user?.name ?? '',
                        style: const TextStyle(
                          color: AkfeenColors.ivory,
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Text(
                        user?.email ?? '',
                        style: const TextStyle(
                          color: AkfeenColors.muted,
                          fontSize: 12,
                        ),
                      ),
                      const SizedBox(height: 6),
                      StatusBadge(
                        label: roleLabelAr(user?.role ?? 'student'),
                        color: roleColor(user?.role ?? 'student'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          AkfeenCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.notifications_outlined,
                      color: AkfeenColors.gold),
                  title: const Text('الإشعارات والتفضيلات'),
                  trailing: const Icon(Icons.chevron_left_rounded),
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute<void>(
                      builder: (_) => NotificationsScreen(
                        isParent: user?.role == 'parent',
                      ),
                    ),
                  ),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.notifications_active_outlined,
                      color: AkfeenColors.gold),
                  title: const Text('اختبار إشعار شريط الهاتف'),
                  subtitle: const Text(
                    'يرسل تنبيهاً فورياً للتأكد من ظهور إشعارات الأكاديمية في الشريط العلوي',
                    style: TextStyle(fontSize: 11),
                  ),
                  onTap: () async {
                    await SystemNotificationService.instance
                        .showLocalTestNotification();
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('تم إرسال إشعار تجريبي إلى شريط الهاتف'),
                        ),
                      );
                    }
                  },
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.chat_bubble_outline_rounded,
                      color: AkfeenColors.gold),
                  title: const Text('الرسائل'),
                  trailing: const Icon(Icons.chevron_left_rounded),
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute<void>(
                      builder: (_) => const MessagesScreen(),
                    ),
                  ),
                ),
                if (user?.role == 'student' || user?.role == 'parent') ...[
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.credit_card_rounded,
                        color: AkfeenColors.gold),
                    title: const Text('الاشتراك والفواتير وكوبونات الخصم'),
                    trailing: const Icon(Icons.chevron_left_rounded),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute<void>(
                        builder: (_) => BillingScreen(
                          isParent: user?.role == 'parent',
                        ),
                      ),
                    ),
                  ),
                ],
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.dns_outlined,
                      color: AkfeenColors.gold),
                  title: const Text('إعداد عنوان الخادم'),
                  subtitle: Text(
                    AppConfig.apiBaseUrl,
                    textDirection: TextDirection.ltr,
                    style: const TextStyle(fontSize: 11),
                  ),
                  onTap: () => showServerSettingsSheet(context),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.lock_reset_rounded,
                      color: AkfeenColors.gold),
                  title: const Text('تغيير كلمة المرور'),
                  onTap: () => _showChangePasswordDialog(context),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: AkfeenColors.danger,
              side: BorderSide(color: AkfeenColors.danger.withOpacity(0.5)),
            ),
            onPressed: () => auth.logout(),
            icon: const Icon(Icons.logout_rounded),
            label: const Text('تسجيل الخروج'),
          ),
        ],
      ),
    );
  }

  Future<void> _showChangePasswordDialog(BuildContext context) async {
    final oldCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AkfeenColors.surfaceDark,
        title: const Text('تغيير كلمة المرور'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: oldCtrl,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'كلمة المرور الحالية'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: newCtrl,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'كلمة المرور الجديدة'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('إلغاء'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(minimumSize: const Size(90, 40)),
            onPressed: () async {
              final err = await context.read<AuthProvider>().changePassword(
                    currentPassword: oldCtrl.text,
                    newPassword: newCtrl.text,
                  );
              if (ctx.mounted) Navigator.pop(ctx);
              if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(
                      err ?? 'تم تغيير كلمة المرور بنجاح',
                    ),
                  ),
                );
              }
            },
            child: const Text('حفظ'),
          ),
        ],
      ),
    );
    oldCtrl.dispose();
    newCtrl.dispose();
  }
}
