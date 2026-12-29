# تطبيق أكاديمية عاكفين (Flutter Mobile App)

تطبيق أندرويد وiOS كامل باللغة العربية (`RTL`) متصل مباشرة بخادم أكاديمية عاكفين (`http://localhost:5000/api`) ويدعم جميع الأدوار الأربعة:
- **الطالب:** لوحة التحكم، الجلسات، متابعة السور (114 سورة / 6236 آية)، خطة الحفظ الذكية، المسمّع الذكي بالذكاء الاصطناعي، الواجبات والشهادات، الرسائل، الإشعارات والعروض، وتطبيق كوبونات الخصم عند الدفع.
- **المعلم:** لوحة المعلم، الطلاب المسندون مع نموذج التقييم (التجويد/الحفظ/الانتباه)، إدارة الجلسات، الإشعارات، والرسائل.
- **ولي الأمر:** متابعة الأبناء وجلساتهم وتقييماتهم، الفواتير والاشتراكات مع كوبونات الخصم، والإشعارات.
- **مدير النظام:** مؤشرات الأكاديمية، ملخص الإشعارات، إدارة الحملات، كوبونات الخصم، وقواعد الأتمتة التلقائية مع زر التشغيل الفوري.

---

## متطلبات البناء والتشغيل (عند رغبتك ببناء APK)
1. تثبيت **Flutter SDK** (`>= 3.4.0`) و**JDK 17** (Android SDK وADB مثبتان بالفعل على الجهاز).
2. داخل مجلد التطبيق:
   ```powershell
   Set-Location 'F:\Digitell\Quran-Academy-Hub\Quran-Academy-Hub\artifacts\mobile-app'
   flutter pub get
   flutter test
   flutter build apk --debug
   ```
3. عند توصيل الهاتف بكابل USB وتفعيل **USB Debugging**:
   ```powershell
   C:\platform-tools\adb.exe reverse tcp:5000 tcp:5000
   flutter install
   ```

> العنوان الافتراضي للخادم داخل التطبيق هو `http://127.0.0.1:5000/api` (يعمل تلقائياً مع `adb reverse`). ويمكن تغييره من زر الإعدادات ⚙️ في شاشة تسجيل الدخول أو صفحة **حسابي** (مثل `http://10.0.2.2:5000/api` للمحاكي).

---

## التشغيل والاختبار باستخدام Google ARTEMIS
تم تحميل أداة **Google ARTEMIS** (`google/artemis`) محلياً في:
`F:\Digitell\Quran-Academy-Hub\artemis`

> **ملاحظة مهمة:** أداة Google ARTEMIS ليست هاتفاً سحابياً (Cloud Android Phone)؛ هي وكيل اختبار ذكاء اصطناعي محلي يتحكم في هاتف أندرويد متصل بـ **USB** أو **محاكي أندرويد محلي** عبر `ADB`، وتحتاج إلى مفتاح LLM API (مثل `GEMINI_API_KEY` المجاني من Google AI Studio).

### خطوات التشغيل:
1. افتح الملف `F:\Digitell\Quran-Academy-Hub\artemis\.env` وأضف مفتاح المزوّد، مثال:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```
2. وصّل هاتف أندرويد (مع USB Debugging) أو شغّل محاكي أندرويد، وثبّت التطبيق.
3. شغّل سكربت الاختبار المساعد:
   ```powershell
   .\artemis_tests\run_artemis_tests.ps1 -Mode ui
   ```
   أو نفّذ سيناريو مباشر من ملف `artemis_tests\akfeen_test_scenarios.md`:
   ```powershell
   .\artemis_tests\run_artemis_tests.ps1 -Mode run -Profile flash -Prompt "..."
   ```
