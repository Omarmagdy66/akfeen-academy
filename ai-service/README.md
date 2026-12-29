# خدمة المسمّع الذكي المفتوحة المصدر — أكاديمية عاكفين

خدمة **FastAPI** اختيارية ومستقلة تماماً لحماية خصوصية صوت الطلاب (لا تغادر التسجيلات خادمك)، وتعمل بأفضل الموديلات المفتوحة المصدر لتصحيح التلاوة والتجويد:

- **`tarteel-ai/whisper-base-ar-quran`** — تتبّع الكلمات واكتشاف أخطاء الحفظ والنسيان بسرعة عالية.
- **`obadx/muaalem-model-v3_2`** — (اختياري عبر `ENABLE_MUAALEM=true`) تحليل الفونيمات وأحكام التجويد وفق رخصة **Quran Muaalem License (QML)**.

> تنبيه شرعي وتقني: نتائج الذكاء الاصطناعي استرشادية لمساعدة الطالب على المراجعة الذاتية، ولا تُغني عن التلقي والمشافهة مع معلم مجاز.

## التشغيل عبر Docker Compose (الأسهل)

```bash
docker compose --profile ai up -d --build
```

ثم أضف في ملف `.env` الرئيسي:

```env
AI_RECITATION_URL=http://ai-reciter:8001
```

## التشغيل المحلي بـ Python (للتطوير)

```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate  # Windows
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8001
```

ثم اضبط في `.env`:

```env
AI_RECITATION_URL=http://127.0.0.1:8001
```

## تفعيل موديل التجويد المتقدم (Quran Muaalem v3.2)

```env
ENABLE_MUAALEM=true
MUAALEM_MODEL_ID=obadx/muaalem-model-v3_2
```
