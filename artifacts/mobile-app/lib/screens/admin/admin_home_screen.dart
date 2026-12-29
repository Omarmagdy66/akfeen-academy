import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';

class AdminHomeScreen extends StatefulWidget {
  const AdminHomeScreen({super.key});

  @override
  State<AdminHomeScreen> createState() => _AdminHomeScreenState();
}

class _AdminHomeScreenState extends State<AdminHomeScreen> {
  AdminStats? _stats;
  NotificationOverview? _overview;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await Future.wait([
        ApiClient.instance.get('/admin/stats'),
        ApiClient.instance.get('/admin/notifications/overview'),
      ]);
      setState(() {
        _stats = AdminStats.fromJson(res[0]);
        _overview = NotificationOverview.fromJson(res[1]);
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const AkfeenLogo(size: 34, showWordmark: true)),
      body: _loading
          ? const Center(
              child: CircularProgressIndicator(color: AkfeenColors.gold))
          : _error != null
              ? ErrorRetryView(message: _error!, onRetry: _load)
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      const SectionHeading(title: 'إحصائيات الأكاديمية'),
                      const SizedBox(height: 8),
                      GridView.count(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        crossAxisCount: 2,
                        crossAxisSpacing: 10,
                        mainAxisSpacing: 10,
                        childAspectRatio: 1.2,
                        children: [
                          StatTile(
                            icon: Icons.school_rounded,
                            value: '${_stats?.totalStudents ?? 0}',
                            label: 'الطلاب',
                          ),
                          StatTile(
                            icon: Icons.person_rounded,
                            value: '${_stats?.totalTeachers ?? 0}',
                            label: 'المعلمون',
                            color: AkfeenColors.blue,
                          ),
                          StatTile(
                            icon: Icons.video_call_rounded,
                            value: '${_stats?.totalSessions ?? 0}',
                            label: 'الجلسات',
                            color: AkfeenColors.emerald,
                          ),
                          StatTile(
                            icon: Icons.warning_amber_rounded,
                            value: '${_overview?.expiring7d ?? 0}',
                            label: 'تنتهي خلال 7 أيام',
                            color: AkfeenColors.amber,
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      const SectionHeading(title: 'ملخص نظام الإشعارات والحملات'),
                      const SizedBox(height: 8),
                      GridView.count(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        crossAxisCount: 2,
                        crossAxisSpacing: 10,
                        mainAxisSpacing: 10,
                        childAspectRatio: 1.2,
                        children: [
                          StatTile(
                            icon: Icons.notifications_active_rounded,
                            value: '${_overview?.totalSent ?? 0}',
                            label: 'إشعارات مرسلة',
                            sub: 'قراءة: ${_overview?.readRatePct ?? 0}٪',
                          ),
                          StatTile(
                            icon: Icons.local_offer_rounded,
                            value: '${_overview?.activeCoupons ?? 0}',
                            label: 'كوبونات فعّالة',
                            sub: 'استخدام: ${_overview?.totalCouponUses ?? 0}',
                            color: AkfeenColors.emerald,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
    );
  }
}
