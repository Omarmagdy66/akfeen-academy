import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';

class AdminCampaignsScreen extends StatefulWidget {
  const AdminCampaignsScreen({super.key});

  @override
  State<AdminCampaignsScreen> createState() => _AdminCampaignsScreenState();
}

class _AdminCampaignsScreenState extends State<AdminCampaignsScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 3, vsync: this);
  List<CampaignSummary> _campaigns = [];
  List<DiscountCoupon> _coupons = [];
  List<AutomationRuleItem> _rules = [];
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
        ApiClient.instance.get('/admin/notifications/campaigns'),
        ApiClient.instance.get('/admin/coupons'),
        ApiClient.instance.get('/admin/notifications/automations'),
      ]);
      setState(() {
        _campaigns = ((res[0]['campaigns'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => CampaignSummary.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        _coupons = ((res[1]['coupons'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => DiscountCoupon.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        _rules = ((res[2]['rules'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => AutomationRuleItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _createCouponDialog() async {
    final codeCtrl = TextEditingController();
    final titleCtrl = TextEditingController();
    final valueCtrl = TextEditingController(text: '20');
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AkfeenColors.surfaceDark,
        title: const Text('إنشاء كوبون خصم'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: codeCtrl,
              textDirection: TextDirection.ltr,
              decoration: const InputDecoration(
                labelText: 'الكود (مثال: RENEW20)',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: titleCtrl,
              decoration: const InputDecoration(labelText: 'عنوان العرض'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: valueCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'نسبة الخصم (%)'),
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
              try {
                await ApiClient.instance.post(
                  '/admin/coupons',
                  data: {
                    'code': codeCtrl.text.trim().toUpperCase(),
                    'title': titleCtrl.text.trim(),
                    'discountType': 'percent',
                    'discountValue': double.tryParse(valueCtrl.text) ?? 10,
                  },
                );
                if (ctx.mounted) Navigator.pop(ctx);
                await _load();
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
    );
    codeCtrl.dispose();
    titleCtrl.dispose();
    valueCtrl.dispose();
  }

  Future<void> _runRule(AutomationRuleItem rule) async {
    try {
      final res = await ApiClient.instance
          .post('/admin/notifications/automations/${rule.id}/run');
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'تم تشغيل القاعدة (أُرسلت إلى ${res['triggeredCount'] ?? 0})',
            ),
          ),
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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('الحملات والكوبونات والأتمتة'),
        actions: [
          IconButton(
            tooltip: 'كوبون جديد',
            icon: const Icon(Icons.add_rounded, color: AkfeenColors.goldLight),
            onPressed: _createCouponDialog,
          ),
        ],
        bottom: TabBar(
          controller: _tabs,
          indicatorColor: AkfeenColors.gold,
          labelColor: AkfeenColors.goldLight,
          unselectedLabelColor: AkfeenColors.muted,
          tabs: const [
            Tab(text: 'الحملات'),
            Tab(text: 'الكوبونات'),
            Tab(text: 'الأتمتة'),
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
                    _campaigns.isEmpty
                        ? const EmptyPlaceholder(
                            icon: Icons.campaign_outlined,
                            title: 'لا توجد حملات مسجلة بعد',
                          )
                        : ListView.separated(
                            padding: const EdgeInsets.all(16),
                            itemCount: _campaigns.length,
                            separatorBuilder: (_, __) =>
                                const SizedBox(height: 10),
                            itemBuilder: (_, i) {
                              final c = _campaigns[i];
                              return AkfeenCard(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        Expanded(
                                          child: Text(
                                            c.name,
                                            style: const TextStyle(
                                              color: AkfeenColors.ivory,
                                              fontWeight: FontWeight.w800,
                                            ),
                                          ),
                                        ),
                                        StatusBadge(
                                          label: c.status,
                                          color: c.status == 'sent'
                                              ? AkfeenColors.emerald
                                              : AkfeenColors.gold,
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      'المستلمون: ${c.targetCount} · القراءة: ${c.readRatePct}٪'
                                      '${c.couponCode != null ? ' · كود: ${c.couponCode}' : ''}',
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
                    _coupons.isEmpty
                        ? const EmptyPlaceholder(
                            icon: Icons.local_offer_outlined,
                            title: 'لا توجد كوبونات خصم بعد',
                          )
                        : ListView.separated(
                            padding: const EdgeInsets.all(16),
                            itemCount: _coupons.length,
                            separatorBuilder: (_, __) =>
                                const SizedBox(height: 10),
                            itemBuilder: (_, i) {
                              final c = _coupons[i];
                              return AkfeenCard(
                                child: Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          InkWell(
                                            onTap: () => Clipboard.setData(
                                              ClipboardData(text: c.code),
                                            ),
                                            child: Text(
                                              c.code,
                                              style: const TextStyle(
                                                color: AkfeenColors.goldLight,
                                                fontFamily: 'monospace',
                                                fontSize: 16,
                                                fontWeight: FontWeight.w900,
                                              ),
                                            ),
                                          ),
                                          Text(
                                            '${c.title} · خصم ${c.discountLabel} · استخدام ${c.usedCount}/${c.maxUses ?? '∞'}',
                                            style: const TextStyle(
                                              color: AkfeenColors.muted,
                                              fontSize: 11,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    Switch(
                                      value: c.isActive,
                                      activeColor: AkfeenColors.gold,
                                      onChanged: (v) async {
                                        await ApiClient.instance.patch(
                                          '/admin/coupons/${c.id}',
                                          data: {'isActive': v},
                                        );
                                        await _load();
                                      },
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                    ListView.separated(
                      padding: const EdgeInsets.all(16),
                      itemCount: _rules.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (_, i) {
                        final r = _rules[i];
                        return AkfeenCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      r.name,
                                      style: const TextStyle(
                                        color: AkfeenColors.ivory,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ),
                                  Switch(
                                    value: r.isEnabled,
                                    activeColor: AkfeenColors.gold,
                                    onChanged: (v) async {
                                      await ApiClient.instance.patch(
                                        '/admin/notifications/automations/${r.id}',
                                        data: {'isEnabled': v},
                                      );
                                      await _load();
                                    },
                                  ),
                                ],
                              ),
                              Text(
                                r.description,
                                style: const TextStyle(
                                  color: AkfeenColors.muted,
                                  fontSize: 11,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    'مرسل: ${r.totalTriggered} · المدة: ${r.thresholdDays} أيام',
                                    style: const TextStyle(
                                      color: AkfeenColors.muted,
                                      fontSize: 11,
                                    ),
                                  ),
                                  OutlinedButton.icon(
                                    style: OutlinedButton.styleFrom(
                                      minimumSize: const Size(0, 34),
                                    ),
                                    onPressed: () => _runRule(r),
                                    icon: const Icon(Icons.play_arrow_rounded,
                                        size: 16),
                                    label: const Text('تشغيل الآن'),
                                  ),
                                ],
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
