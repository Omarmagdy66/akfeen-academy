import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';
import '../shared/classroom_screen.dart';

class TeacherHomeScreen extends StatefulWidget {
  const TeacherHomeScreen({super.key});

  @override
  State<TeacherHomeScreen> createState() => _TeacherHomeScreenState();
}

class _TeacherHomeScreenState extends State<TeacherHomeScreen> {
  TeacherProfile? _profile;
  List<SessionItem> _sessions = [];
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
        ApiClient.instance.get('/teachers/me/profile'),
        ApiClient.instance.get('/teachers/me/sessions'),
      ]);
      setState(() {
        if (res[0]['teacher'] is Map) {
          _profile = TeacherProfile.fromJson(
            Map<String, dynamic>.from(res[0]['teacher'] as Map),
          );
        }
        _sessions = ((res[1]['sessions'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => SessionItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final upcoming = _sessions
        .where((s) => s.status == 'scheduled' || s.status == 'live')
        .toList();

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
                      AkfeenCard(
                        borderColor: AkfeenColors.blue.withOpacity(0.35),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'مرحباً، ${_profile?.name ?? 'معلمنا الفاضل'}',
                              style: const TextStyle(
                                color: AkfeenColors.ivory,
                                fontSize: 18,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                            Text(
                              _profile?.specialization ?? 'معلم قرآن كريم وتجويد',
                              style: const TextStyle(
                                color: AkfeenColors.muted,
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                      GridView.count(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        crossAxisCount: 2,
                        crossAxisSpacing: 10,
                        mainAxisSpacing: 10,
                        childAspectRatio: 1.25,
                        children: [
                          StatTile(
                            icon: Icons.groups_rounded,
                            value: '${_profile?.totalStudents ?? 0}',
                            label: 'الطلاب المسندون',
                            color: AkfeenColors.blue,
                          ),
                          StatTile(
                            icon: Icons.video_call_rounded,
                            value: '${_profile?.sessionCount ?? 0}',
                            label: 'إجمالي الجلسات',
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      SectionHeading(title: 'الجلسات القادمة (${upcoming.length})'),
                      const SizedBox(height: 8),
                      if (upcoming.isEmpty)
                        const AkfeenCard(
                          child: Text(
                            'لا توجد جلسات قادمة حالياً',
                            style: TextStyle(color: AkfeenColors.muted),
                          ),
                        )
                      else
                        ...upcoming.take(5).map(
                              (s) => Padding(
                                padding: const EdgeInsets.only(bottom: 8),
                                child: AkfeenCard(
                                  child: Row(
                                    mainAxisAlignment:
                                        MainAxisAlignment.spaceBetween,
                                    children: [
                                      Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            s.studentName ?? 'طالب',
                                            style: const TextStyle(
                                              color: AkfeenColors.ivory,
                                              fontWeight: FontWeight.w800,
                                            ),
                                          ),
                                          Text(
                                            '${s.surah ?? 'حلقة قرآن'} · ${formatShortDate(s.scheduledAt)}',
                                            style: const TextStyle(
                                              color: AkfeenColors.muted,
                                              fontSize: 11,
                                            ),
                                          ),
                                        ],
                                      ),
                                      Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          StatusBadge(
                                            label: sessionStatusLabel(s.status),
                                            color: sessionStatusColor(s.status),
                                          ),
                                          const SizedBox(width: 4),
                                          IconButton(
                                            tooltip: 'دخول القاعة المباشرة',
                                            icon: const Icon(
                                              Icons.video_call_rounded,
                                              color: AkfeenColors.gold,
                                            ),
                                            onPressed: () async {
                                              await Navigator.push(
                                                context,
                                                MaterialPageRoute<void>(
                                                  builder: (_) => ClassroomScreen(
                                                    sessionId: s.id,
                                                    initialTitle: s.surah,
                                                  ),
                                                ),
                                              );
                                              if (mounted) await _load();
                                            },
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                    ],
                  ),
                ),
    );
  }
}
