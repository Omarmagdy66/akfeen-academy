import 'package:flutter/material.dart';

import '../../core/theme/app_theme.dart';
import '../../widgets/akfeen_widgets.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AkfeenColors.bg,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const AkfeenLogo(size: 108),
            const SizedBox(height: 20),
            const Text(
              'أكاديمية عاكفين',
              style: TextStyle(
                color: AkfeenColors.goldLight,
                fontSize: 26,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'منصة تعليم القرآن الكريم والتجويد والحفظ',
              style: TextStyle(color: AkfeenColors.muted, fontSize: 13),
            ),
            const SizedBox(height: 28),
            const SizedBox(
              width: 28,
              height: 28,
              child: CircularProgressIndicator(
                strokeWidth: 2.5,
                color: AkfeenColors.gold,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
