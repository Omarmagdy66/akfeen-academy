import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';

class BillingScreen extends StatefulWidget {
  final bool isParent;
  final String? initialCouponCode;

  const BillingScreen({
    super.key,
    this.isParent = false,
    this.initialCouponCode,
  });

  @override
  State<BillingScreen> createState() => _BillingScreenState();
}

class _BillingScreenState extends State<BillingScreen> {
  List<SubscriptionItem> _subs = [];
  List<PaymentItem> _payments = [];
  List<PackageItem> _packages = [];
  List<ChildItem> _children = [];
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
      final futures = <Future<Map<String, dynamic>>>[
        ApiClient.instance.get('/billing/my'),
        ApiClient.instance.get('/public/packages'),
        if (widget.isParent) ApiClient.instance.get('/parents/me/children'),
      ];
      final res = await Future.wait(futures);
      setState(() {
        _subs = ((res[0]['subscriptions'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => SubscriptionItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        _payments = ((res[0]['payments'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => PaymentItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        _packages = ((res[1]['packages'] as List?) ?? const [])
            .whereType<Map>()
            .map((e) => PackageItem.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        if (widget.isParent && res.length > 2) {
          _children = ((res[2]['children'] as List?) ?? const [])
              .whereType<Map>()
              .map((e) => ChildItem.fromJson(Map<String, dynamic>.from(e)))
              .toList();
        }
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openCheckoutSheet(PackageItem pkg) async {
    final couponCtrl =
        TextEditingController(text: widget.initialCouponCode ?? '');
    final refCtrl = TextEditingController();
    int? selectedChildId = _children.isNotEmpty ? _children.first.id : null;
    CouponValidation? applied;
    String? couponErr;
    bool checking = false;
    bool submitting = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AkfeenColors.surfaceDark,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Padding(
          padding: EdgeInsets.only(
            left: 20,
            right: 20,
            top: 20,
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'الاشتراك في باقة ${pkg.name}',
                  style: const TextStyle(
                    color: AkfeenColors.ivory,
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 12),
                if (widget.isParent) ...[
                  DropdownButtonFormField<int>(
                    value: selectedChildId,
                    decoration: const InputDecoration(labelText: 'اختر الابن'),
                    items: _children
                        .map((c) => DropdownMenuItem(
                              value: c.id,
                              child: Text(c.name),
                            ))
                        .toList(),
                    onChanged: (v) => setModalState(() => selectedChildId = v),
                  ),
                  const SizedBox(height: 12),
                ],
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: couponCtrl,
                        textDirection: TextDirection.ltr,
                        decoration: const InputDecoration(
                          labelText: 'كود الخصم (اختياري)',
                          hintText: 'RAMADAN20',
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size(82, 48),
                      ),
                      onPressed: checking
                          ? null
                          : () async {
                              final code = couponCtrl.text.trim().toUpperCase();
                              if (code.isEmpty) return;
                              setModalState(() {
                                checking = true;
                                couponErr = null;
                              });
                              try {
                                final r = await ApiClient.instance.post(
                                  '/billing/validate-coupon',
                                  data: {'code': code, 'packageId': pkg.id},
                                );
                                setModalState(() {
                                  applied = CouponValidation.fromJson(r);
                                });
                              } catch (e) {
                                setModalState(() {
                                  applied = null;
                                  couponErr = e.toString();
                                });
                              } finally {
                                setModalState(() => checking = false);
                              }
                            },
                      child: Text(checking ? '...' : 'تطبيق'),
                    ),
                  ],
                ),
                if (couponErr != null) ...[
                  const SizedBox(height: 6),
                  Text(couponErr!,
                      style: const TextStyle(
                          color: AkfeenColors.danger, fontSize: 12)),
                ],
                const SizedBox(height: 10),
                AkfeenCard(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        applied != null
                            ? 'بعد خصم ${applied!.discountAmount} ر.س (${applied!.code})'
                            : 'الإجمالي الشهري',
                        style: TextStyle(
                          color: applied != null
                              ? AkfeenColors.emerald
                              : AkfeenColors.muted,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Text(
                        '${applied?.finalAmount ?? pkg.priceMonthly} ر.س',
                        style: const TextStyle(
                          color: AkfeenColors.goldLight,
                          fontSize: 16,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: refCtrl,
                  decoration: const InputDecoration(
                    labelText: 'مرجع التحويل البنكي (اختياري)',
                  ),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: submitting
                      ? null
                      : () async {
                          if (widget.isParent && selectedChildId == null) return;
                          setModalState(() => submitting = true);
                          try {
                            final r = await ApiClient.instance.post(
                              '/billing/checkout',
                              data: {
                                'packageId': pkg.id,
                                if (widget.isParent && selectedChildId != null)
                                  'studentId': selectedChildId,
                                'provider': 'bank_transfer',
                                if (refCtrl.text.trim().isNotEmpty)
                                  'reference': refCtrl.text.trim(),
                                if (applied != null)
                                  'couponCode': applied!.code,
                              },
                            );
                            if (ctx.mounted) Navigator.pop(ctx);
                            await _load();
                            if (mounted) {
                              final inv = (r['payment'] as Map?)?['invoiceNumber'];
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    'تم تسجيل طلب الاشتراك بنجاح (فاتورة: $inv)',
                                  ),
                                ),
                              );
                            }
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
                            setModalState(() => submitting = false);
                          }
                        },
                  child: Text(
                    submitting ? 'جارٍ التسجيل...' : 'تأكيد طلب الاشتراك',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    couponCtrl.dispose();
    refCtrl.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('الاشتراك والفواتير')),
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
                      if (widget.initialCouponCode != null &&
                          widget.initialCouponCode!.isNotEmpty) ...[
                        AkfeenCard(
                          borderColor: AkfeenColors.gold,
                          child: Row(
                            children: [
                              const Icon(Icons.local_offer_rounded,
                                  color: AkfeenColors.goldLight),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'كود الخصم ${widget.initialCouponCode} جاهز للتطبيق عند اختيار باقة!',
                                  style: const TextStyle(
                                    color: AkfeenColors.ivory,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 14),
                      ],
                      const SectionHeading(title: 'الاشتراكات'),
                      const SizedBox(height: 8),
                      if (_subs.isEmpty)
                        const AkfeenCard(
                          child: Text(
                            'لا يوجد اشتراك نشط حالياً',
                            style: TextStyle(color: AkfeenColors.muted),
                          ),
                        )
                      else
                        ..._subs.map(
                          (s) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: AkfeenCard(
                              child: Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          '${s.studentName} — ${s.packageName}',
                                          style: const TextStyle(
                                            color: AkfeenColors.ivory,
                                            fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                        Text(
                                          '${s.priceMonthly} ر.س/شهر'
                                          '${s.endDate != null ? ' · ينتهي ${formatShortDate(s.endDate)}' : ''}',
                                          style: const TextStyle(
                                            color: AkfeenColors.muted,
                                            fontSize: 11,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  StatusBadge(
                                    label: s.status == 'active'
                                        ? 'نشط'
                                        : s.status == 'pending_payment'
                                            ? 'بانتظار السداد'
                                            : 'ملغي',
                                    color: s.status == 'active'
                                        ? AkfeenColors.emerald
                                        : AkfeenColors.gold,
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      const SizedBox(height: 18),
                      const SectionHeading(title: 'الباقات المتاحة'),
                      const SizedBox(height: 8),
                      ..._packages.map(
                        (pkg) => Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: AkfeenCard(
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        pkg.name,
                                        style: const TextStyle(
                                          color: AkfeenColors.ivory,
                                          fontSize: 15,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                      Text(
                                        '${pkg.sessionsPerWeek} جلسات أسبوعياً · ${pkg.sessionDurationMinutes} د',
                                        style: const TextStyle(
                                          color: AkfeenColors.muted,
                                          fontSize: 12,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        '${pkg.priceMonthly} ر.س/شهر',
                                        style: const TextStyle(
                                          color: AkfeenColors.goldLight,
                                          fontSize: 16,
                                          fontWeight: FontWeight.w900,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                ElevatedButton(
                                  style: ElevatedButton.styleFrom(
                                    minimumSize: const Size(100, 42),
                                  ),
                                  onPressed: () => _openCheckoutSheet(pkg),
                                  child: const Text('اشترك الآن'),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 18),
                      const SectionHeading(title: 'سجل الفواتير'),
                      const SizedBox(height: 8),
                      if (_payments.isEmpty)
                        const AkfeenCard(
                          child: Text(
                            'لا توجد فواتير مسجلة',
                            style: TextStyle(color: AkfeenColors.muted),
                          ),
                        )
                      else
                        ..._payments.map(
                          (p) => Padding(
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
                                        p.invoiceNumber,
                                        style: const TextStyle(
                                          color: AkfeenColors.ivory,
                                          fontFamily: 'monospace',
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      Text(
                                        '${p.packageName ?? ''} · ${p.amount} ر.س'
                                        '${p.couponCode != null ? ' · كود ${p.couponCode}' : ''}',
                                        style: const TextStyle(
                                          color: AkfeenColors.muted,
                                          fontSize: 11,
                                        ),
                                      ),
                                    ],
                                  ),
                                  StatusBadge(
                                    label: p.status == 'paid'
                                        ? 'مدفوعة'
                                        : p.status == 'pending'
                                            ? 'قيد المراجعة'
                                            : p.status,
                                    color: p.status == 'paid'
                                        ? AkfeenColors.emerald
                                        : AkfeenColors.gold,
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
