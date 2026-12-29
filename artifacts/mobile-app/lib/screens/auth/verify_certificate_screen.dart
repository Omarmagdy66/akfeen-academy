import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/theme/app_theme.dart';
import '../../models/models.dart';
import '../../widgets/akfeen_widgets.dart';

class VerifyCertificateScreen extends StatefulWidget {
  const VerifyCertificateScreen({super.key});

  @override
  State<VerifyCertificateScreen> createState() =>
      _VerifyCertificateScreenState();
}

class _VerifyCertificateScreenState extends State<VerifyCertificateScreen> {
  final _codeCtrl = TextEditingController();
  bool _loading = false;
  CertificateItem? _cert;
  String? _error;

  @override
  void dispose() {
    _codeCtrl.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    final code = _codeCtrl.text.trim();
    if (code.length < 4) {
      setState(() => _error = 'أدخل كود شهادة صالحاً (4 أحرف على الأقل)');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
      _cert = null;
    });
    try {
      final res = await ApiClient.instance.get('/public/certificates/$code');
      setState(() {
        _cert = CertificateItem.fromJson(
          Map<String, dynamic>.from(res['certificate'] as Map),
        );
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('التحقق من شهادة رسمية')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AkfeenCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _codeCtrl,
                    textDirection: TextDirection.ltr,
                    decoration: const InputDecoration(
                      labelText: 'كود التحقق',
                      hintText: 'AKF-2026-XXXXXX',
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: _loading ? null : _verify,
                    icon: const Icon(Icons.search_rounded),
                    label: Text(_loading ? 'جارٍ البحث...' : 'تحقق الآن'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            if (_error != null)
              AkfeenCard(
                borderColor: AkfeenColors.danger.withOpacity(0.5),
                child: Text(
                  _error!,
                  style: const TextStyle(color: AkfeenColors.danger),
                  textAlign: TextAlign.center,
                ),
              ),
            if (_cert != null)
              AkfeenCard(
                borderColor: AkfeenColors.emerald.withOpacity(0.5),
                child: Column(
                  children: [
                    const Icon(Icons.verified_rounded,
                        color: AkfeenColors.emerald, size: 42),
                    const SizedBox(height: 8),
                    const Text(
                      'شهادة رسمية موثّقة ومعتمدة',
                      style: TextStyle(
                        color: AkfeenColors.emerald,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      _cert!.title,
                      style: const TextStyle(
                        color: AkfeenColors.ivory,
                        fontSize: 16,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 4),
                    if (_cert!.studentName != null)
                      Text(
                        'الطالب: ${_cert!.studentName}',
                        style: const TextStyle(color: AkfeenColors.muted),
                      ),
                    Text(
                      'التقدير: ${_cert!.grade}',
                      style: const TextStyle(color: AkfeenColors.goldLight),
                    ),
                    const SizedBox(height: 8),
                    Directionality(
                      textDirection: TextDirection.ltr,
                      child: Text(
                        _cert!.verificationCode,
                        style: const TextStyle(
                          color: AkfeenColors.muted,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
