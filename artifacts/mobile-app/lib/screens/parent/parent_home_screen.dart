import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';

class ParentHomeScreen extends StatefulWidget {
  const ParentHomeScreen({super.key});

  @override
  State<ParentHomeScreen> createState() => _ParentHomeScreenState();
}

class _ParentHomeScreenState extends State<ParentHomeScreen> {
  List<ChildItem> _children = [];
  int? _selectedId;
  List<SessionItem> _sessions = [];
  List<HomeworkItem> _homework = [];
  List<EvaluationItem> _evals = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadChildren();
  }

  Future<void> _loadChildren() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ApiClient.instance.get('/parents/me/children');
      final list = ((res['children'] as List?) ?? const [])
          .whereType<Map>()
          .map((e) => ChildItem.fromJson(Map<String, dynamic>.from(e)))
          .toList();
      setState(() {
        _children = list;
        _selectedId = list.isNotEmpty ? list.first.id : null;
      });
      if (_selectedId != null) {
        await _loadChildDetails(_selectedId!);
      }
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadChildDetails(int childId) async {
    try {
      final res = await Future.wait([
        ApiClient.instance.get('/parents/me/children/$childId/sessions'),
        ApiClient.instance.get('/parents/me/children/$childId/homework'),
        ApiClient.instance.get('/parents/me/children/$childId/evaluations'),
      ]);
      setState(() {
        _sessions = ((res[0]['sessions'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => SessionItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        _homework = ((res[1]['homework'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => HomeworkItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        _evals = ((res[2]['evaluations'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => EvaluationItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
      });
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const AkfeenLogo(size: 34, showWordmark: true)),
      body: _loading
          ? const Center(
              child: CircularProgressIndicator(color: AkfeenColors.gold))
          : _error != null
              ? ErrorRetryView(message: _error!, onRetry: _loadChildren)
              : _children.isEmpty
                  ? const EmptyPlaceholder(
                      icon: Icons.family_restroom_rounded,
                      title: 'لا يوجد أبناء مرتبطون بحسابك حالياً',
                    )
                  : RefreshIndicator(
                      onRefresh: _loadChildren,
                      child: ListView(
                        padding: const EdgeInsets.all(16),
                        children: [
                          SingleChildScrollView(
                            scrollDirection: Axis.horizontal,
                            child: Row(
                              children: _children.map((c) {
                                final selected = c.id == _selectedId;
                                return Padding(
                                  padding: const EdgeInsetsDirectional.only(end: 8),
                                  child: ChoiceChip(
                                    label: Text(c.name),
                                    selected: selected,
                                    selectedColor: AkfeenColors.gold,
                                    labelStyle: TextStyle(
                                      color: selected
                                          ? AkfeenColors.bg
                                          : AkfeenColors.ivory,
                                      fontWeight: FontWeight.w800,
                                    ),
                                    onSelected: (_) {
                                      setState(() => _selectedId = c.id);
                                      _loadChildDetails(c.id);
                                    },
                                  ),
                                );
                              }).toList(),
                            ),
                          ),
                          const SizedBox(height: 14),
                          const SectionHeading(title: 'الجلسات القادمة والسابقة'),
                          const SizedBox(height: 8),
                          if (_sessions.isEmpty)
                            const AkfeenCard(
                              child: Text('لا توجد جلسات مسجلة',
                                  style: TextStyle(color: AkfeenColors.muted)),
                            )
                          else
                            ..._sessions.take(5).map(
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
                                              Text(s.surah ?? 'حلقة قرآن',
                                                  style: const TextStyle(
                                                      color: AkfeenColors.ivory,
                                                      fontWeight:
                                                          FontWeight.w700)),
                                              Text(
                                                '${formatShortDate(s.scheduledAt)} · ${s.teacherName ?? ''}',
                                                style: const TextStyle(
                                                    color: AkfeenColors.muted,
                                                    fontSize: 11),
                                              ),
                                            ],
                                          ),
                                          StatusBadge(
                                            label: sessionStatusLabel(s.status),
                                            color: sessionStatusColor(s.status),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                          const SizedBox(height: 14),
                          SectionHeading(
                              title: 'الواجبات (${_homework.length}) · التقييمات (${_evals.length})'),
                          const SizedBox(height: 8),
                          ..._evals.take(3).map(
                                (e) => Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: AkfeenCard(
                                    child: Text(
                                      'التجويد: ${e.tajweedScore}٪ · الحفظ: ${e.memorizationScore}٪ · الانتباه: ${e.attentionScore}٪',
                                      style: const TextStyle(
                                          color: AkfeenColors.emerald,
                                          fontWeight: FontWeight.w700,
                                          fontSize: 12),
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
