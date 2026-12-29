import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';
import '../shared/billing_screen.dart';
import '../shared/classroom_screen.dart';
import 'student_shell.dart';

class StudentHomeScreen extends StatefulWidget {
  final int unreadCount;
  final VoidCallback onOpenNotifications;
  final ValueChanged<int> onNavigateTab;

  const StudentHomeScreen({
    super.key,
    required this.unreadCount,
    required this.onOpenNotifications,
    required this.onNavigateTab,
  });

  @override
  State<StudentHomeScreen> createState() => _StudentHomeScreenState();
}

class _StudentHomeScreenState extends State<StudentHomeScreen> {
  StudentProfile? _profile;
  List<SessionItem> _sessions = [];
  List<HomeworkItem> _homework = [];
  MemorizationProgress? _mem;
  List<EvaluationItem> _evals = [];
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
        ApiClient.instance.get('/students/me/profile'),
        ApiClient.instance.get('/students/me/sessions'),
        ApiClient.instance.get('/students/me/homework'),
        ApiClient.instance.get('/students/me/memorization'),
        ApiClient.instance.get('/students/me/evaluations'),
      ]);
      setState(() {
        if (res[0]['student'] is Map) {
          _profile = StudentProfile.fromJson(
            Map<String, dynamic>.from(res[0]['student'] as Map),
          );
        }
        _sessions = ((res[1]['sessions'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => SessionItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        _homework = ((res[2]['homework'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => HomeworkItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        if (res[3]['progress'] is Map) {
          _mem = MemorizationProgress.fromJson(
            Map<String, dynamic>.from(res[3]['progress'] as Map),
          );
        }
        _evals = ((res[4]['evaluations'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => EvaluationItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openClassroom(int sessionId, {String? title}) async {
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => ClassroomScreen(
          sessionId: sessionId,
          initialTitle: title,
        ),
      ),
    );
    if (mounted) {
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final upcoming = _sessions
        .where((s) => s.status == 'live' || s.status == 'scheduled')
        .toList();
    final nextSession = upcoming.isNotEmpty ? upcoming.first : null;
    final completedCount = _sessions.where((s) => s.status == 'completed').length;
    final avgTajweed = _evals.isEmpty
        ? '—'
        : '${(_evals.fold<int>(0, (sum, e) => sum + e.tajweedScore) / _evals.length).round()}٪';
    final hifzPct = (_mem?.hifzPct ?? 0).round();
    final streak = _profile?.streak ?? 0;
    final activeHw = _homework.where((h) => h.status != 'مكتمل').toList();

    return Scaffold(
      appBar: AppBar(
        title: const AkfeenLogo(size: 36, showWordmark: true),
        actions: [
          buildBellButton(widget.unreadCount, widget.onOpenNotifications),
        ],
      ),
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
                        borderColor: AkfeenColors.gold.withOpacity(0.38),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'أهلاً بك، ${_profile?.name ?? 'طالبنا'}',
                                    style: const TextStyle(
                                      color: AkfeenColors.ivory,
                                      fontSize: 18,
                                      fontWeight: FontWeight.w900,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'السورة الحالية: ${_mem?.currentSurah ?? _profile?.currentSurah ?? 'الفاتحة'} · المستوى: ${_profile?.level ?? 'مبتدئ'}',
                                    style: const TextStyle(
                                      color: AkfeenColors.muted,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 12, vertical: 8),
                              decoration: BoxDecoration(
                                color: AkfeenColors.bg,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                    color: AkfeenColors.gold.withOpacity(0.3)),
                              ),
                              child: Column(
                                children: [
                                  const Icon(Icons.local_fire_department_rounded,
                                      color: AkfeenColors.goldLight, size: 22),
                                  Text(
                                    '$streak يوم',
                                    style: const TextStyle(
                                      color: AkfeenColors.ivory,
                                      fontWeight: FontWeight.w900,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (nextSession != null) ...[
                        const SizedBox(height: 14),
                        AkfeenCard(
                          borderColor: nextSession.status == 'live'
                              ? AkfeenColors.emerald
                              : AkfeenColors.gold,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    nextSession.status == 'live'
                                        ? 'جلستك جارية الآن'
                                        : 'جلستك القادمة',
                                    style: TextStyle(
                                      color: nextSession.status == 'live'
                                          ? AkfeenColors.emerald
                                          : AkfeenColors.goldLight,
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                  StatusBadge(
                                    label: sessionStatusLabel(nextSession.status),
                                    color:
                                        sessionStatusColor(nextSession.status),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text(
                                nextSession.surah ?? 'حلقة قرآن كريم',
                                style: const TextStyle(
                                  color: AkfeenColors.ivory,
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              Text(
                                '${formatShortDate(nextSession.scheduledAt)} · ${formatShortTime(nextSession.scheduledAt)} · ${nextSession.teacherName ?? 'المعلم'}',
                                style: const TextStyle(
                                  color: AkfeenColors.muted,
                                  fontSize: 12,
                                ),
                              ),
                              const SizedBox(height: 12),
                              ElevatedButton.icon(
                                onPressed: () => _openClassroom(
                                  nextSession.id,
                                  title: nextSession.surah,
                                ),
                                icon: const Icon(Icons.video_call_rounded),
                                label: Text(
                                  nextSession.status == 'live'
                                      ? 'دخول القاعة الآن'
                                      : 'فتح قاعة الحلقة',
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                      const SizedBox(height: 14),
                      GridView.count(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        crossAxisCount: 2,
                        crossAxisSpacing: 10,
                        mainAxisSpacing: 10,
                        childAspectRatio: 1.18,
                        children: [
                          StatTile(
                            icon: Icons.menu_book_rounded,
                            value: '$completedCount',
                            label: 'الجلسات المكتملة',
                          ),
                          StatTile(
                            icon: Icons.auto_graph_rounded,
                            value: '$hifzPct٪',
                            label: 'نسبة الحفظ',
                            color: AkfeenColors.emerald,
                          ),
                          StatTile(
                            icon: Icons.star_rounded,
                            value: avgTajweed,
                            label: 'متوسط التجويد',
                            color: AkfeenColors.blue,
                          ),
                          StatTile(
                            icon: Icons.layers_rounded,
                            value: '${_mem?.totalJuzMemorized ?? 0}/30',
                            label: 'الأجزاء المحفوظة',
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => widget.onNavigateTab(2),
                              icon: const Icon(Icons.auto_awesome_rounded,
                                  size: 18),
                              label: const Text('المسمّع الذكي'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => Navigator.push(
                                context,
                                MaterialPageRoute<void>(
                                  builder: (_) => const BillingScreen(),
                                ),
                              ),
                              icon: const Icon(Icons.credit_card_rounded,
                                  size: 18),
                              label: const Text('الاشتراك والعروض'),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      SectionHeading(
                        title: 'الواجبات النشطة (${activeHw.length})',
                        actionLabel: 'عرض الكل',
                        onAction: () => widget.onNavigateTab(3),
                      ),
                      const SizedBox(height: 8),
                      if (activeHw.isEmpty)
                        const AkfeenCard(
                          child: Text(
                            'أحسنت! لا توجد واجبات معلقة حالياً.',
                            style: TextStyle(color: AkfeenColors.emerald),
                          ),
                        )
                      else
                        ...activeHw.take(3).map(
                              (h) => Padding(
                                padding: const EdgeInsets.only(bottom: 8),
                                child: AkfeenCard(
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              h.title,
                                              style: const TextStyle(
                                                color: AkfeenColors.ivory,
                                                fontWeight: FontWeight.w700,
                                              ),
                                            ),
                                            if (h.surah != null)
                                              Text(
                                                h.surah!,
                                                style: const TextStyle(
                                                  color: AkfeenColors.muted,
                                                  fontSize: 11,
                                                ),
                                              ),
                                          ],
                                        ),
                                      ),
                                      StatusBadge(
                                        label: h.status,
                                        color: AkfeenColors.gold,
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
