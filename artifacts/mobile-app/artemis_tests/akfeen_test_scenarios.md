# سيناريوهات اختبار Google ARTEMIS لتطبيق أكاديمية عاكفين (Android)

هذه السيناريوهات مصممة للتشغيل مباشرة عبر أداة **Google ARTEMIS** (`F:\Digitell\Quran-Academy-Hub\artemis`) بعد تثبيت تطبيق **أكاديمية عاكفين (`com.akfeen.academy`)** على هاتف أندرويد حقيقي (USB Debugging) أو محاكي محلي، وتشغيل الخادم الخلفي على المنفذ `5000` مع `adb reverse tcp:5000 tcp:5000`.

> ⚠️ **تنبيه:** لا تضع كلمات مرور حقيقية داخل المستودعات العامة؛ استبدل `<STUDENT_EMAIL>` و`<STUDENT_PASSWORD>` بالحسابات التجريبية وقت التشغيل فقط.

---

## السيناريو 1 — تسجيل الدخول والتحقق من لوحة الطالب (Flash)
```text
Open the app "أكاديمية عاكفين". Verify the login screen is displayed in Arabic RTL with the Akfeen logo and email/password fields. Enter email "student@test.com" and password "<STUDENT_PASSWORD>", tap "تسجيل الدخول", and confirm the student home dashboard loads showing greeting, streak badge, and 4 KPI stat cards (الجلسات المكتملة، نسبة الحفظ، متوسط التجويد، الأجزاء المحفوظة). Take a screenshot and report any overlapping or clipped Arabic text.
```

## السيناريو 2 — التحقق من الشهادة الرسمية دون تسجيل دخول (Flash)
```text
On the login screen of "أكاديمية عاكفين", tap "التحقق من شهادة رسمية". Enter an invalid code "TEST" and tap "تحقق الآن". Verify an Arabic error card appears without crashing the app, and confirm the back button returns cleanly to the login screen.
```

## السيناريو 3 — متابعة السور (114) وخطة الحفظ اليومية (Pro)
```text
While logged in as a student in "أكاديمية عاكفين", tap the bottom navigation tab "الحفظ والذكاء". Verify all 114 surahs can be searched by typing "الفاتحة" in the search box. Switch to the "خطة الحفظ" tab and check that progress bar and daily pages appear clearly.
```

## السيناريو 4 — المسمّع الذكي بالذكاء الاصطناعي (Flash)
```text
In the "الحفظ والذكاء" screen, open the "المسمّع الذكي" tab. Keep the expected Quran text, enter a spoken comparison text with one intentional typo in "تلاوة الطالب", select strictness "عادي", and tap "تحليل التلاوة الآن". Confirm accuracy percentage and color-coded feedback words render accurately.
```

## السيناريو 5 — صندوق الإشعارات وتفضيلات الإشعارات وكوبون الخصم (Pro)
```text
From the student home screen, tap the bell icon in the top bar. Verify the "الإشعارات والعروض" screen opens with "الصندوق" and "التفضيلات" tabs. Filter by "العروض والخصومات". If a notification contains a coupon code pill, tap it to copy and verify the Arabic confirmation snackbar appears. Switch to "التفضيلات", toggle "العروض وكوبونات الخصم", tap "حفظ التفضيلات", and confirm the success message appears.
```

## السيناريو 6 — تطبيق كود الخصم في صفحة الاشتراك والفواتير (Pro)
```text
From the student home screen, tap "الاشتراك والعروض". Tap "اشترك الآن" on any package card. In the bottom sheet, enter a valid discount coupon code in "كود الخصم (اختياري)", tap "تطبيق", and verify the net discounted price updates in green/gold. Do not submit duplicate payments; close the sheet cleanly.
```

## السيناريو 7 — لوحة المعلم وتقييم طالب (Pro)
```text
Log out via "حسابي" -> "تسجيل الخروج". Log in with the teacher account. Open "طلابي", verify at least one assigned student card renders, tap "تقييم", adjust the Tajweed/Memorization/Attention sliders, type a short Arabic comment, and tap "حفظ". Verify the success confirmation appears.
```

## السيناريو 8 — لوحة المدير والحملات وكوبونات الخصم والأتمتة (Pro)
```text
Log in with the admin account. Verify the overview dashboard displays academy KPIs and expiring-subscription alerts. Open the "الحملات" bottom tab, inspect the "الحملات" list, switch to "الكوبونات" to verify active coupon codes, then switch to "الأتمتة" and confirm all 4 default automation rules appear with ON/OFF toggles and "تشغيل الآن" buttons.
```
