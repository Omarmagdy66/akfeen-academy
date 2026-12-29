import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';
import 'billing_screen.dart';

class NotificationsScreen extends StatefulWidget {
  final bool isParent;
  final VoidCallback? onUnreadChanged;

  const NotificationsScreen({
    super.key,
    this.isParent = false,
    this.onUnreadChanged,
  });

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 2, vsync: this);
  List<RichNotification> _items = [];
  NotificationPreferences _prefs = const NotificationPreferences();
  String _filter = 'all';
  bool _loading = true;
  bool _savingPrefs = false;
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
      final results = await Future.wait([
        ApiClient.instance.get('/notifications'),
        ApiClient.instance.get('/notifications/preferences'),
      ]);
      final rawList = (results[0]['notifications'] as List?) ?? const [];
      final rawPrefs = results[1]['preferences'];
      setState(() {
        _items = rawList
            .whereType<Map>()
            .map((j) => RichNotification.fromJson(Map<String, dynamic>.from(j)))
            .toList();
        if (rawPrefs is Map) {
          _prefs = NotificationPreferences.fromJson(
            Map<String, dynamic>.from(rawPrefs),
          );
        }
      });
      widget.onUnreadChanged?.call();
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _markAllRead() async {
    try {
      await ApiClient.instance.post('/notifications/read-all');
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تم تحديد جميع الإشعارات كمقروءة')),
        );
      }
    } catch (_) {}
  }

  Future<void> _markRead(RichNotification n) async {
    if (n.read) return;
    try {
      await ApiClient.instance.patch('/notifications/${n.id}/read');
      await _load();
    } catch (_) {}
  }

  Future<void> _delete(RichNotification n) async {
    try {
      await ApiClient.instance.delete('/notifications/${n.id}');
      await _load();
    } catch (_) {}
  }

  Future<void> _savePrefs() async {
    setState(() => _savingPrefs = true);
    try {
      await ApiClient.instance.put(
        '/notifications/preferences',
        data: _prefs.toJson(),
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تم حفظ تفضيلات الإشعارات بنجاح')),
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
      if (mounted) setState(() => _savingPrefs = false);
    }
  }

  void _openAction(RichNotification n) async {
    await _markRead(n);
    if (!mounted) return;
    final url = n.actionUrl ?? '';
    if (url.contains('billing')) {
      final uri = Uri.tryParse('http://local$url');
      final coupon = uri?.queryParameters['coupon'] ?? n.couponCode;
      Navigator.push(
        context,
        MaterialPageRoute<void>(
          builder: (_) => BillingScreen(
            isParent: widget.isParent,
            initialCouponCode: coupon,
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final unread = _items.where((n) => !n.read).length;
    final filtered = _items.where((n) {
      if (_filter == 'unread') return !n.read;
      if (_filter == 'discount') return n.type == 'discount';
      if (_filter == 'subscription') {
        return n.type == 'subscription' ||
            n.type.startsWith('auto:sub_') ||
            n.type == 'payment';
      }
      return true;
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('الإشعارات والعروض'),
        actions: [
          if (unread > 0)
            IconButton(
              tooltip: 'قراءة الكل',
              icon: const Icon(Icons.done_all_rounded, color: AkfeenColors.gold),
              onPressed: _markAllRead,
            ),
        ],
        bottom: TabBar(
          controller: _tabs,
          indicatorColor: AkfeenColors.gold,
          labelColor: AkfeenColors.goldLight,
          unselectedLabelColor: AkfeenColors.muted,
          tabs: [
            Tab(text: 'الصندوق ($unread)'),
            const Tab(text: 'التفضيلات'),
          ],
        ),
      ),
      body: _loading
          ? const Center(
              child: CircularProgressIndicator(color: AkfeenColors.gold),
            )
          : _error != null
              ? ErrorRetryView(message: _error!, onRetry: _load)
              : TabBarView(
                  controller: _tabs,
                  children: [
                    RefreshIndicator(
                      onRefresh: _load,
                      child: ListView(
                        padding: const EdgeInsets.all(16),
                        children: [
                          SingleChildScrollView(
                            scrollDirection: Axis.horizontal,
                            child: Row(
                              children: [
                                _chip('all', 'الكل'),
                                _chip('unread', 'غير مقروءة ($unread)'),
                                _chip('discount', 'العروض والخصومات'),
                                _chip('subscription', 'الاشتراكات'),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                          if (filtered.isEmpty)
                            const EmptyPlaceholder(
                              icon: Icons.notifications_none_rounded,
                              title: 'لا توجد إشعارات حالياً',
                            )
                          else
                            ...filtered.map(_buildNotifCard),
                        ],
                      ),
                    ),
                    _buildPreferencesTab(),
                  ],
                ),
    );
  }

  Widget _chip(String value, String label) {
    final selected = _filter == value;
    return Padding(
      padding: const EdgeInsetsDirectional.only(end: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: selected,
        selectedColor: AkfeenColors.gold,
        labelStyle: TextStyle(
          color: selected ? AkfeenColors.bg : AkfeenColors.ivory,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
        onSelected: (_) => setState(() => _filter = value),
      ),
    );
  }

  Widget _buildNotifCard(RichNotification n) {
    final borderColor = n.priority == 'urgent'
        ? AkfeenColors.danger.withOpacity(0.55)
        : n.priority == 'high'
            ? AkfeenColors.gold.withOpacity(0.55)
            : AkfeenColors.border;

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: AkfeenCard(
        borderColor: borderColor,
        onTap: () => _markRead(n),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                if (!n.read)
                  Container(
                    width: 8,
                    height: 8,
                    margin: const EdgeInsetsDirectional.only(end: 6),
                    decoration: const BoxDecoration(
                      color: AkfeenColors.gold,
                      shape: BoxShape.circle,
                    ),
                  ),
                Expanded(
                  child: Text(
                    n.title,
                    style: const TextStyle(
                      color: AkfeenColors.ivory,
                      fontSize: 14,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.delete_outline_rounded,
                      size: 18, color: AkfeenColors.danger),
                  onPressed: () => _delete(n),
                ),
              ],
            ),
            Text(
              n.body,
              style: const TextStyle(
                color: AkfeenColors.muted,
                fontSize: 12,
                height: 1.5,
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                if (n.couponCode != null && n.couponCode!.isNotEmpty)
                  InkWell(
                    onTap: () async {
                      await Clipboard.setData(ClipboardData(text: n.couponCode!));
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text('تم نسخ كود الخصم: ${n.couponCode}'),
                          ),
                        );
                      }
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: AkfeenColors.gold.withOpacity(0.15),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: AkfeenColors.gold),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.local_offer_rounded,
                              size: 14, color: AkfeenColors.goldLight),
                          const SizedBox(width: 4),
                          Text(
                            n.couponCode!,
                            style: const TextStyle(
                              color: AkfeenColors.goldLight,
                              fontFamily: 'monospace',
                              fontWeight: FontWeight.w800,
                              fontSize: 12,
                            ),
                          ),
                          const SizedBox(width: 4),
                          const Icon(Icons.copy_rounded,
                              size: 13, color: AkfeenColors.goldLight),
                        ],
                      ),
                    ),
                  ),
                if (n.actionUrl != null && n.actionUrl!.startsWith('/'))
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      minimumSize: const Size(0, 34),
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                    ),
                    onPressed: () => _openAction(n),
                    child: Text(
                      n.actionLabel ?? 'فتح التفاصيل',
                      style: const TextStyle(fontSize: 12),
                    ),
                  ),
                Text(
                  '${formatShortDate(n.createdAt)} · ${formatShortTime(n.createdAt)}',
                  style: TextStyle(
                    color: AkfeenColors.muted.withOpacity(0.55),
                    fontSize: 10,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPreferencesTab() {
    Widget sw(String title, String sub, bool val, ValueChanged<bool> onChanged) {
      return SwitchListTile(
        value: val,
        activeColor: AkfeenColors.gold,
        title: Text(title,
            style: const TextStyle(
                color: AkfeenColors.ivory,
                fontSize: 13,
                fontWeight: FontWeight.w700)),
        subtitle: Text(sub,
            style: const TextStyle(color: AkfeenColors.muted, fontSize: 11)),
        onChanged: onChanged,
      );
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        AkfeenCard(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              sw(
                'إشعارات داخل التطبيق',
                'عرض التنبيهات في صندوق الإشعارات',
                _prefs.inAppEnabled,
                (v) => setState(() => _prefs = NotificationPreferences(
                      inAppEnabled: v,
                      emailEnabled: _prefs.emailEnabled,
                      whatsappEnabled: _prefs.whatsappEnabled,
                      promotionsEnabled: _prefs.promotionsEnabled,
                      sessionRemindersEnabled: _prefs.sessionRemindersEnabled,
                      billingAlertsEnabled: _prefs.billingAlertsEnabled,
                    )),
              ),
              const Divider(height: 1),
              sw(
                'البريد الإلكتروني',
                'تذكيرات الجلسات والفواتير والعروض عبر البريد',
                _prefs.emailEnabled,
                (v) => setState(() => _prefs = NotificationPreferences(
                      inAppEnabled: _prefs.inAppEnabled,
                      emailEnabled: v,
                      whatsappEnabled: _prefs.whatsappEnabled,
                      promotionsEnabled: _prefs.promotionsEnabled,
                      sessionRemindersEnabled: _prefs.sessionRemindersEnabled,
                      billingAlertsEnabled: _prefs.billingAlertsEnabled,
                    )),
              ),
              const Divider(height: 1),
              sw(
                'رسائل واتساب',
                'التنبيهات العاجلة وتذكير تجديد الاشتراك',
                _prefs.whatsappEnabled,
                (v) => setState(() => _prefs = NotificationPreferences(
                      inAppEnabled: _prefs.inAppEnabled,
                      emailEnabled: _prefs.emailEnabled,
                      whatsappEnabled: v,
                      promotionsEnabled: _prefs.promotionsEnabled,
                      sessionRemindersEnabled: _prefs.sessionRemindersEnabled,
                      billingAlertsEnabled: _prefs.billingAlertsEnabled,
                    )),
              ),
              const Divider(height: 1),
              sw(
                'تنبيهات الاشتراكات والفواتير',
                'إشعارات قبل انتهاء الباقة وحالة الدفع',
                _prefs.billingAlertsEnabled,
                (v) => setState(() => _prefs = NotificationPreferences(
                      inAppEnabled: _prefs.inAppEnabled,
                      emailEnabled: _prefs.emailEnabled,
                      whatsappEnabled: _prefs.whatsappEnabled,
                      promotionsEnabled: _prefs.promotionsEnabled,
                      sessionRemindersEnabled: _prefs.sessionRemindersEnabled,
                      billingAlertsEnabled: v,
                    )),
              ),
              const Divider(height: 1),
              sw(
                'تذكيرات الحلقات',
                'التنبيه قبل موعد الحلقة والتشجيع على المواظبة',
                _prefs.sessionRemindersEnabled,
                (v) => setState(() => _prefs = NotificationPreferences(
                      inAppEnabled: _prefs.inAppEnabled,
                      emailEnabled: _prefs.emailEnabled,
                      whatsappEnabled: _prefs.whatsappEnabled,
                      promotionsEnabled: _prefs.promotionsEnabled,
                      sessionRemindersEnabled: v,
                      billingAlertsEnabled: _prefs.billingAlertsEnabled,
                    )),
              ),
              const Divider(height: 1),
              sw(
                'العروض وكوبونات الخصم',
                'استلام حملات الخصم وعروض التجديد المبكر',
                _prefs.promotionsEnabled,
                (v) => setState(() => _prefs = NotificationPreferences(
                      inAppEnabled: _prefs.inAppEnabled,
                      emailEnabled: _prefs.emailEnabled,
                      whatsappEnabled: _prefs.whatsappEnabled,
                      promotionsEnabled: v,
                      sessionRemindersEnabled: _prefs.sessionRemindersEnabled,
                      billingAlertsEnabled: _prefs.billingAlertsEnabled,
                    )),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        ElevatedButton.icon(
          onPressed: _savingPrefs ? null : _savePrefs,
          icon: const Icon(Icons.save_rounded),
          label: Text(_savingPrefs ? 'جارٍ الحفظ...' : 'حفظ التفضيلات'),
        ),
      ],
    );
  }
}
