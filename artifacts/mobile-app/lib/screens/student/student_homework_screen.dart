import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';

class StudentHomeworkScreen extends StatefulWidget {
  const StudentHomeworkScreen({super.key});

  @override
  State<StudentHomeworkScreen> createState() => _StudentHomeworkScreenState();
}

class _StudentHomeworkScreenState extends State<StudentHomeworkScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 2, vsync: this);
  List<HomeworkItem> _hw = [];
  List<CertificateItem> _certs = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await Future.wait([
        ApiClient.instance.get('/students/me/homework'),
        ApiClient.instance.get('/certificates'),
      ]);
      setState(() {
        _hw = ((res[0]['homework'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => HomeworkItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        _certs = ((res[1]['certificates'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => CertificateItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submitHw(HomeworkItem item) async {
    final notesCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AkfeenColors.surfaceDark,
        title: Text('تسليم: ${item.title}'),
        content: TextField(
          controller: notesCtrl,
          maxLines: 3,
          decoration: const InputDecoration(
            labelText: 'ملاحظات الطالب أو ملخص التسميع',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('إلغاء'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(minimumSize: const Size(96, 40)),
            onPressed: () async {
              try {
                await ApiClient.instance.post(
                  '/homework/${item.id}/submit',
                  data: {'notes': notesCtrl.text.trim()},
                );
                if (ctx.mounted) Navigator.pop(ctx);
                await _load();
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('تم تسليم الواجب بنجاح')),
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
            child: const Text('تسليم'),
          ),
        ],
      ),
    );
    notesCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('الواجبات والشهادات'),
        bottom: TabBar(
          controller: _tabs,
          indicatorColor: AkfeenColors.gold,
          labelColor: AkfeenColors.goldLight,
          unselectedLabelColor: AkfeenColors.muted,
          tabs: [
            Tab(text: 'الواجبات (${_hw.length})'),
            Tab(text: 'الشهادات (${_certs.length})'),
          ],
        ),
      ),
      body: _loading
          ? const Center(
              child: CircularProgressIndicator(color: AkfeenColors.gold))
          : _error != null
              ? ErrorRetryView(message: _error!, onRetry: _load)
              : TabBarView(
                  controller: _tabs,
                  children: [
                    RefreshIndicator(
                      onRefresh: _load,
                      child: _hw.isEmpty
                          ? const EmptyPlaceholder(
                              icon: Icons.assignment_turned_in_outlined,
                              title: 'لا توجد واجبات حالياً',
                            )
                          : ListView.separated(
                              padding: const EdgeInsets.all(16),
                              itemCount: _hw.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: 10),
                              itemBuilder: (_, i) {
                                final h = _hw[i];
                                return AkfeenCard(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        mainAxisAlignment:
                                            MainAxisAlignment.spaceBetween,
                                        children: [
                                          Expanded(
                                            child: Text(
                                              h.title,
                                              style: const TextStyle(
                                                color: AkfeenColors.ivory,
                                                fontWeight: FontWeight.w800,
                                              ),
                                            ),
                                          ),
                                          StatusBadge(
                                            label: h.status,
                                            color: h.status == 'مكتمل'
                                                ? AkfeenColors.emerald
                                                : AkfeenColors.gold,
                                          ),
                                        ],
                                      ),
                                      if (h.instructions != null) ...[
                                        const SizedBox(height: 6),
                                        Text(
                                          h.instructions!,
                                          style: const TextStyle(
                                            color: AkfeenColors.muted,
                                            fontSize: 12,
                                          ),
                                        ),
                                      ],
                                      if (h.teacherFeedback != null) ...[
                                        const SizedBox(height: 8),
                                        Text(
                                          'تعليق المعلم: ${h.teacherFeedback}',
                                          style: const TextStyle(
                                            color: AkfeenColors.emerald,
                                            fontSize: 12,
                                          ),
                                        ),
                                      ],
                                      if (h.status != 'مكتمل') ...[
                                        const SizedBox(height: 10),
                                        OutlinedButton(
                                          onPressed: () => _submitHw(h),
                                          child: const Text('تسليم الواجب'),
                                        ),
                                      ],
                                    ],
                                  ),
                                );
                              },
                            ),
                    ),
                    _certs.isEmpty
                        ? const EmptyPlaceholder(
                            icon: Icons.workspace_premium_outlined,
                            title: 'لا توجد شهادات رسمية بعد',
                          )
                        : ListView.separated(
                            padding: const EdgeInsets.all(16),
                            itemCount: _certs.length,
                            separatorBuilder: (_, __) =>
                                const SizedBox(height: 10),
                            itemBuilder: (_, i) {
                              final c = _certs[i];
                              return AkfeenCard(
                                borderColor: AkfeenColors.gold.withOpacity(0.4),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        const Icon(
                                          Icons.workspace_premium_rounded,
                                          color: AkfeenColors.goldLight,
                                        ),
                                        const SizedBox(width: 8),
                                        Expanded(
                                          child: Text(
                                            c.title,
                                            style: const TextStyle(
                                              color: AkfeenColors.ivory,
                                              fontWeight: FontWeight.w800,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      'التقدير: ${c.grade} · كود التحقق: ${c.verificationCode}',
                                      style: const TextStyle(
                                        color: AkfeenColors.muted,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                  ],
                ),
    );
  }
}
