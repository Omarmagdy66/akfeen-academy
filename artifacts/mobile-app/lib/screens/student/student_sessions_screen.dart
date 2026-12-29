import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';
import '../shared/classroom_screen.dart';

class StudentSessionsScreen extends StatefulWidget {
  const StudentSessionsScreen({super.key});

  @override
  State<StudentSessionsScreen> createState() => _StudentSessionsScreenState();
}

class _StudentSessionsScreenState extends State<StudentSessionsScreen> {
  List<SessionItem> _sessions = [];
  String _filter = 'all';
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
      final res = await ApiClient.instance.get('/students/me/sessions');
      setState(() {
        _sessions = ((res['sessions'] as List?) ?? const [])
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
    final items = _sessions.where((s) {
      if (_filter == 'upcoming') {
        return s.status == 'scheduled' || s.status == 'live';
      }
      if (_filter == 'completed') return s.status == 'completed';
      return true;
    }).toList();

    return Scaffold(
      appBar: AppBar(title: const Text('جلساتي القرآنية')),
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
                      Wrap(
                        spacing: 8,
                        children: [
                          for (final f in const [
                            ('all', 'الكل'),
                            ('upcoming', 'القادمة'),
                            ('completed', 'المكتملة'),
                          ])
                            ChoiceChip(
                              label: Text(f.$2),
                              selected: _filter == f.$1,
                              selectedColor: AkfeenColors.gold,
                              labelStyle: TextStyle(
                                color: _filter == f.$1
                                    ? AkfeenColors.bg
                                    : AkfeenColors.ivory,
                                fontWeight: FontWeight.w700,
                              ),
                              onSelected: (_) => setState(() => _filter = f.$1),
                            ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      if (items.isEmpty)
                        const EmptyPlaceholder(
                          icon: Icons.video_call_outlined,
                          title: 'لا توجد جلسات ضمن هذا التصنيف',
                        )
                      else
                        ...items.map(
                          (s) => Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: AkfeenCard(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment:
                                        MainAxisAlignment.spaceBetween,
                                    children: [
                                      Expanded(
                                        child: Text(
                                          s.surah ?? 'حلقة قرآن كريم',
                                          style: const TextStyle(
                                            color: AkfeenColors.ivory,
                                            fontSize: 15,
                                            fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                      ),
                                      StatusBadge(
                                        label: sessionStatusLabel(s.status),
                                        color: sessionStatusColor(s.status),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    'المعلم: ${s.teacherName ?? '—'} · ${s.durationMinutes} دقيقة',
                                    style: const TextStyle(
                                      color: AkfeenColors.muted,
                                      fontSize: 12,
                                    ),
                                  ),
                                  Text(
                                    '${formatShortDate(s.scheduledAt)} · ${formatShortTime(s.scheduledAt)}',
                                    style: const TextStyle(
                                      color: AkfeenColors.goldLight,
                                      fontSize: 12,
                                    ),
                                  ),
                                  if (s.teacherNotes != null &&
                                      s.teacherNotes!.isNotEmpty) ...[
                                    const SizedBox(height: 8),
                                    Text(
                                      'ملاحظة المعلم: ${s.teacherNotes}',
                                      style: const TextStyle(
                                        color: AkfeenColors.muted,
                                        fontSize: 11,
                                      ),
                                    ),
                                  ],
                                  if (s.status == 'live' ||
                                      s.status == 'scheduled') ...[
                                    const SizedBox(height: 10),
                                    OutlinedButton.icon(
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
                                      icon: const Icon(Icons.video_call_rounded),
                                      label: const Text('فتح قاعة الحلقة المباشرة'),
                                    ),
                                  ],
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
