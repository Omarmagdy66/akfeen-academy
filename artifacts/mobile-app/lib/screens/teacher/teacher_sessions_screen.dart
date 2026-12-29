import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';
import '../shared/classroom_screen.dart';

class TeacherSessionsScreen extends StatefulWidget {
  const TeacherSessionsScreen({super.key});

  @override
  State<TeacherSessionsScreen> createState() => _TeacherSessionsScreenState();
}

class _TeacherSessionsScreenState extends State<TeacherSessionsScreen> {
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
      final res = await ApiClient.instance.get('/teachers/me/sessions');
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

  Future<void> _setStatus(int id, String status) async {
    try {
      await ApiClient.instance.patch('/sessions/$id', data: {'status': status});
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('إدارة الجلسات')),
      body: _loading
          ? const Center(
              child: CircularProgressIndicator(color: AkfeenColors.gold))
          : _error != null
              ? ErrorRetryView(message: _error!, onRetry: _load)
              : _sessions.isEmpty
                  ? const EmptyPlaceholder(
                      icon: Icons.video_call_outlined,
                      title: 'لا توجد جلسات مسجلة',
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: _sessions.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 10),
                        itemBuilder: (_, i) {
                          final s = _sessions[i];
                          return AkfeenCard(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Text(
                                      s.studentName ?? 'طالب',
                                      style: const TextStyle(
                                        color: AkfeenColors.ivory,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    StatusBadge(
                                      label: sessionStatusLabel(s.status),
                                      color: sessionStatusColor(s.status),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '${s.surah ?? 'حلقة قرآن'} · ${formatShortDate(s.scheduledAt)} ${formatShortTime(s.scheduledAt)}',
                                  style: const TextStyle(
                                    color: AkfeenColors.muted,
                                    fontSize: 12,
                                  ),
                                ),
                                if (s.status == 'scheduled' ||
                                    s.status == 'live') ...[
                                  const SizedBox(height: 10),
                                  SizedBox(
                                    width: double.infinity,
                                    child: ElevatedButton.icon(
                                      style: ElevatedButton.styleFrom(
                                        minimumSize: const Size(0, 40),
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
                                      icon: const Icon(
                                        Icons.video_call_rounded,
                                        size: 18,
                                      ),
                                      label: const Text('دخول القاعة المباشرة'),
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Row(
                                    children: [
                                      if (s.status == 'scheduled')
                                        Expanded(
                                          child: ElevatedButton(
                                            style: ElevatedButton.styleFrom(
                                              minimumSize: const Size(0, 38),
                                            ),
                                            onPressed: () =>
                                                _setStatus(s.id, 'live'),
                                            child: const Text('بدء الحلقة'),
                                          ),
                                        ),
                                      if (s.status == 'scheduled')
                                        const SizedBox(width: 8),
                                      Expanded(
                                        child: OutlinedButton(
                                          style: OutlinedButton.styleFrom(
                                            minimumSize: const Size(0, 38),
                                          ),
                                          onPressed: () =>
                                              _setStatus(s.id, 'completed'),
                                          child: const Text('إنهاء كمكتملة'),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ],
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}
