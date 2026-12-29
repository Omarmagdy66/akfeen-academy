import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';

class TeacherStudentsScreen extends StatefulWidget {
  const TeacherStudentsScreen({super.key});

  @override
  State<TeacherStudentsScreen> createState() => _TeacherStudentsScreenState();
}

class _TeacherStudentsScreenState extends State<TeacherStudentsScreen> {
  List<TeacherStudentItem> _students = [];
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
      final res = await ApiClient.instance.get('/teachers/me/students');
      setState(() {
        _students = ((res['students'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => TeacherStudentItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _evaluateDialog(TeacherStudentItem student) async {
    double tajweed = 90;
    double mem = 88;
    double attn = 92;
    final commentCtrl = TextEditingController();

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          backgroundColor: AkfeenColors.surfaceDark,
          title: Text('تقييم الطالب: ${student.name}'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('التجويد: ${tajweed.round()}٪'),
                Slider(
                  value: tajweed,
                  min: 0,
                  max: 100,
                  activeColor: AkfeenColors.gold,
                  onChanged: (v) => setDlg(() => tajweed = v),
                ),
                Text('الحفظ: ${mem.round()}٪'),
                Slider(
                  value: mem,
                  min: 0,
                  max: 100,
                  activeColor: AkfeenColors.emerald,
                  onChanged: (v) => setDlg(() => mem = v),
                ),
                Text('الانتباه: ${attn.round()}٪'),
                Slider(
                  value: attn,
                  min: 0,
                  max: 100,
                  activeColor: AkfeenColors.blue,
                  onChanged: (v) => setDlg(() => attn = v),
                ),
                TextField(
                  controller: commentCtrl,
                  decoration: const InputDecoration(labelText: 'ملاحظة المعلم'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('إلغاء'),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(minimumSize: const Size(90, 40)),
              onPressed: () async {
                try {
                  await ApiClient.instance.post(
                    '/evaluations',
                    data: {
                      'studentId': student.id,
                      'tajweedScore': tajweed.round(),
                      'memorizationScore': mem.round(),
                      'attentionScore': attn.round(),
                      if (commentCtrl.text.trim().isNotEmpty)
                        'comment': commentCtrl.text.trim(),
                    },
                  );
                  if (ctx.mounted) Navigator.pop(ctx);
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('تم حفظ التقييم بنجاح')),
                    );
                  }
                } catch (e) {
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(e.toString())),
                    );
                  }
                }
              },
              child: const Text('حفظ'),
            ),
          ],
        ),
      ),
    );
    commentCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('طلابي')),
      body: _loading
          ? const Center(
              child: CircularProgressIndicator(color: AkfeenColors.gold))
          : _error != null
              ? ErrorRetryView(message: _error!, onRetry: _load)
              : _students.isEmpty
                  ? const EmptyPlaceholder(
                      icon: Icons.groups_outlined,
                      title: 'لا يوجد طلاب مسندون إليك حالياً',
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: _students.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 10),
                        itemBuilder: (_, i) {
                          final s = _students[i];
                          return AkfeenCard(
                            child: Row(
                              children: [
                                CircleAvatar(
                                  backgroundColor:
                                      AkfeenColors.gold.withOpacity(0.18),
                                  child: Text(
                                    s.name.isNotEmpty ? s.name[0] : 'ط',
                                    style: const TextStyle(
                                      color: AkfeenColors.goldLight,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        s.name,
                                        style: const TextStyle(
                                          color: AkfeenColors.ivory,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                      Text(
                                        'السورة: ${s.currentSurah} · حفظ: ${s.hifzPct.round()}٪ · مواظبة: ${s.streak} يوم',
                                        style: const TextStyle(
                                          color: AkfeenColors.muted,
                                          fontSize: 11,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                OutlinedButton(
                                  style: OutlinedButton.styleFrom(
                                    minimumSize: const Size(74, 36),
                                  ),
                                  onPressed: () => _evaluateDialog(s),
                                  child: const Text('تقييم'),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}
