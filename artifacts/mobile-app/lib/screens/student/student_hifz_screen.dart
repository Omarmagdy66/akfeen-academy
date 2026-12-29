import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/data/quran_surahs.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';

class StudentHifzScreen extends StatefulWidget {
  const StudentHifzScreen({super.key});

  @override
  State<StudentHifzScreen> createState() => _StudentHifzScreenState();
}

class _StudentHifzScreenState extends State<StudentHifzScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 3, vsync: this);
  Map<int, SurahProgressItem> _surahMap = {};
  HifzPlan? _plan;
  String _search = '';
  bool _loading = true;
  String? _error;

  // AI reciter state
  final _expectedCtrl = TextEditingController(
    text: 'بسم الله الرحمن الرحيم الحمد لله رب العالمين',
  );
  final _spokenCtrl = TextEditingController();
  String _strictness = 'normal';
  bool _checkingAi = false;
  AiAlignmentResult? _aiResult;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    _expectedCtrl.dispose();
    _spokenCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await Future.wait([
        ApiClient.instance.get('/students/me/memorization'),
        ApiClient.instance.get('/hifz-plan/me'),
      ]);
      final map = <int, SurahProgressItem>{};
      final rawSurahs = (res[0]['surahProgress'] as List?) ?? const [];
      for (final item in rawSurahs.whereType<Map>()) {
        final s = SurahProgressItem.fromJson(Map<String, dynamic>.from(item));
        map[s.surahNumber] = s;
      }
      setState(() {
        _surahMap = map;
        if (res[1]['plan'] is Map) {
          _plan = HifzPlan.fromJson(
            Map<String, dynamic>.from(res[1]['plan'] as Map),
          );
        }
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _updateSurahStatus(QuranSurah surah, String status) async {
    final pct = status == 'memorized'
        ? 100
        : status == 'in_progress'
            ? 50
            : 0;
    try {
      await ApiClient.instance.put(
        '/memorization/surah',
        data: {
          'surahNumber': surah.number,
          'status': status,
          'pct': pct,
        },
      );
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('تم تحديث سورة ${surah.name}')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  Future<void> _checkInPlan() async {
    try {
      await ApiClient.instance.post('/hifz-plan/me/checkin');
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تقبّل الله! تم تسجيل ورد اليوم بنجاح')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  Future<void> _runAiCheck() async {
    if (_expectedCtrl.text.trim().isEmpty || _spokenCtrl.text.trim().isEmpty) {
      return;
    }
    setState(() => _checkingAi = true);
    try {
      final res = await ApiClient.instance.post(
        '/ai/recitation/check',
        data: {
          'expectedText': _expectedCtrl.text.trim(),
          'spokenText': _spokenCtrl.text.trim(),
          'strictness': _strictness,
        },
      );
      setState(() => _aiResult = AiAlignmentResult.fromJson(res));
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString()),
            backgroundColor: AkfeenColors.danger,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _checkingAi = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final surahs = kQuranSurahs.where((s) {
      final q = _search.trim();
      if (q.isEmpty) return true;
      return s.name.contains(q) || s.number.toString() == q;
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('الحفظ والمسمّع الذكي'),
        bottom: TabBar(
          controller: _tabs,
          indicatorColor: AkfeenColors.gold,
          labelColor: AkfeenColors.goldLight,
          unselectedLabelColor: AkfeenColors.muted,
          tabs: const [
            Tab(text: 'السور (114)'),
            Tab(text: 'خطة الحفظ'),
            Tab(text: 'المسمّع الذكي'),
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
                    Column(
                      children: [
                        Padding(
                          padding: const EdgeInsets.all(14),
                          child: TextField(
                            decoration: const InputDecoration(
                              hintText: 'ابحث باسم السورة أو رقمها...',
                              prefixIcon: Icon(Icons.search_rounded),
                            ),
                            onChanged: (v) => setState(() => _search = v),
                          ),
                        ),
                        Expanded(
                          child: ListView.builder(
                            padding: const EdgeInsets.symmetric(horizontal: 14),
                            itemCount: surahs.length,
                            itemBuilder: (_, i) {
                              final s = surahs[i];
                              final prog = _surahMap[s.number];
                              final status = prog?.status ?? 'not_started';
                              return Padding(
                                padding: const EdgeInsets.only(bottom: 8),
                                child: AkfeenCard(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 14, vertical: 10),
                                  child: Row(
                                    children: [
                                      CircleAvatar(
                                        radius: 17,
                                        backgroundColor: AkfeenColors.bg,
                                        child: Text(
                                          '${s.number}',
                                          style: const TextStyle(
                                            color: AkfeenColors.goldLight,
                                            fontSize: 11,
                                            fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 10),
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
                                              '${s.ayahs} آية · جزء ${s.juz} · ${s.revelationType}',
                                              style: const TextStyle(
                                                color: AkfeenColors.muted,
                                                fontSize: 11,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      DropdownButton<String>(
                                        value: status,
                                        underline: const SizedBox.shrink(),
                                        dropdownColor: AkfeenColors.surfaceDark,
                                        items: const [
                                          DropdownMenuItem(
                                            value: 'not_started',
                                            child: Text('لم يبدأ',
                                                style: TextStyle(fontSize: 11)),
                                          ),
                                          DropdownMenuItem(
                                            value: 'in_progress',
                                            child: Text('قيد الحفظ',
                                                style: TextStyle(fontSize: 11)),
                                          ),
                                          DropdownMenuItem(
                                            value: 'memorized',
                                            child: Text('محفوظة',
                                                style: TextStyle(
                                                    fontSize: 11,
                                                    color:
                                                        AkfeenColors.emerald)),
                                          ),
                                        ],
                                        onChanged: (v) {
                                          if (v != null) {
                                            _updateSurahStatus(s, v);
                                          }
                                        },
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                        ),
                      ],
                    ),
                    _buildPlanTab(),
                    _buildAiTab(),
                  ],
                ),
    );
  }

  Widget _buildPlanTab() {
    final p = _plan;
    if (p == null) {
      return const EmptyPlaceholder(
        icon: Icons.calendar_today_rounded,
        title: 'لم يتم إعداد خطة حفظ بعد',
        message: 'يمكنك تفعيل خطة الحفظ الذكية من لوحة الطالب.',
      );
    }
    final pct = p.targetDays > 0
        ? (p.completedDays / p.targetDays).clamp(0.0, 1.0)
        : 0.0;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        AkfeenCard(
          borderColor: AkfeenColors.gold.withOpacity(0.4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                p.goalTitle,
                style: const TextStyle(
                  color: AkfeenColors.ivory,
                  fontSize: 18,
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 8),
              LinearProgressIndicator(
                value: pct,
                minHeight: 8,
                borderRadius: BorderRadius.circular(999),
                backgroundColor: AkfeenColors.bg,
                color: AkfeenColors.gold,
              ),
              const SizedBox(height: 6),
              Text(
                '${p.completedDays} / ${p.targetDays} يوماً مكتمل (${(pct * 100).round()}٪)',
                style: const TextStyle(
                  color: AkfeenColors.goldLight,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 14),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _planChip('حفظ جديد', '${p.dailyNewPages} ص'),
                  _planChip('مراجعة قريبة', '${p.dailyNearReviewPages} ص'),
                  _planChip('مراجعة بعيدة', '${p.dailyFarReviewPages} ص'),
                ],
              ),
              const SizedBox(height: 18),
              ElevatedButton.icon(
                onPressed: _checkInPlan,
                icon: const Icon(Icons.check_circle_rounded),
                label: const Text('تسجيل إتمام ورد اليوم'),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _planChip(String label, String val) {
    return Column(
      children: [
        Text(val,
            style: const TextStyle(
                color: AkfeenColors.ivory,
                fontSize: 16,
                fontWeight: FontWeight.w900)),
        Text(label,
            style: const TextStyle(color: AkfeenColors.muted, fontSize: 11)),
      ],
    );
  }

  Widget _buildAiTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        AkfeenCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'فحص التلاوة ومقارنة الكلمات بالذكاء الاصطناعي',
                style: TextStyle(
                  color: AkfeenColors.ivory,
                  fontWeight: FontWeight.w800,
                  fontSize: 14,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _expectedCtrl,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'النص القرآني المطلوب'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _spokenCtrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'تلاوة الطالب (نص أو تفريغ صوتي)',
                  hintText: 'اكتب ما قرأته للمقارنة الفورية...',
                ),
              ),
              const SizedBox(height: 10),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'easy', label: Text('متساهل')),
                  ButtonSegment(value: 'normal', label: Text('عادي')),
                  ButtonSegment(value: 'strict', label: Text('دقيق')),
                ],
                selected: {_strictness},
                onSelectionChanged: (s) =>
                    setState(() => _strictness = s.first),
              ),
              const SizedBox(height: 14),
              ElevatedButton.icon(
                onPressed: _checkingAi ? null : _runAiCheck,
                icon: const Icon(Icons.auto_awesome_rounded),
                label: Text(_checkingAi ? 'جارٍ التحليل...' : 'تحليل التلاوة الآن'),
              ),
            ],
          ),
        ),
        if (_aiResult != null) ...[
          const SizedBox(height: 14),
          AkfeenCard(
            borderColor: _aiResult!.accuracyPct >= 85
                ? AkfeenColors.emerald
                : AkfeenColors.gold,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'الدقة: ${_aiResult!.accuracyPct}٪',
                      style: const TextStyle(
                        color: AkfeenColors.ivory,
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    StatusBadge(
                      label: 'الأخطاء: ${_aiResult!.mistakesCount}',
                      color: _aiResult!.mistakesCount == 0
                          ? AkfeenColors.emerald
                          : AkfeenColors.danger,
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: _aiResult!.words.map((w) {
                    final ok = w.status == 'correct';
                    return Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: (ok ? AkfeenColors.emerald : AkfeenColors.danger)
                            .withOpacity(0.18),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        w.expected,
                        style: TextStyle(
                          color:
                              ok ? AkfeenColors.emerald : AkfeenColors.danger,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}
