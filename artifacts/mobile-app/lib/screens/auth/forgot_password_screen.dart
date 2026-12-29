import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/providers/auth_provider.dart';
import '../../core/theme/app_theme.dart';
import '../../widgets/akfeen_widgets.dart';

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _emailCtrl = TextEditingController();
  bool _sending = false;
  bool _sent = false;

  @override
  void dispose() {
    _emailCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_emailCtrl.text.contains('@')) return;
    setState(() => _sending = true);
    final err = await context.read<AuthProvider>().forgotPassword(_emailCtrl.text);
    if (!mounted) return;
    setState(() {
      _sending = false;
      if (err == null) _sent = true;
    });
    if (err != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(err), backgroundColor: AkfeenColors.danger),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('استعادة كلمة المرور')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: AkfeenCard(
          padding: const EdgeInsets.all(20),
          child: _sent
              ? Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.mark_email_read_rounded,
                        size: 48, color: AkfeenColors.emerald),
                    const SizedBox(height: 12),
                    const Text(
                      'تم إرسال رابط إعادة التعيين إلى بريدك الإلكتروني إن كان مسجلاً لدينا.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: AkfeenColors.ivory, fontSize: 13),
                    ),
                    const SizedBox(height: 16),
                    ElevatedButton(
                      onPressed: () => Navigator.pop(context),
                      child: const Text('العودة لتسجيل الدخول'),
                    ),
                  ],
                )
              : Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'أدخل بريدك الإلكتروني المسجّل لإرسال رابط إعادة تعيين كلمة المرور.',
                      style: TextStyle(color: AkfeenColors.muted, fontSize: 13),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: _emailCtrl,
                      textDirection: TextDirection.ltr,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(
                        labelText: 'البريد الإلكتروني',
                        hintText: 'name@example.com',
                      ),
                    ),
                    const SizedBox(height: 16),
                    ElevatedButton(
                      onPressed: _sending ? null : _submit,
                      child: Text(_sending ? 'جارٍ الإرسال...' : 'إرسال الرابط'),
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}
