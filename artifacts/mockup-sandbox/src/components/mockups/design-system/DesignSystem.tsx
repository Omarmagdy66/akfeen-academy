const C = {
  // Backgrounds
  bg:        "#0B1F14",
  bgSurface: "#112A1B",
  bgCard:    "#162F20",
  bgRaised:  "#1C3828",

  // Gold palette
  gold:        "#C9A84C",
  goldLight:   "#E2C06E",
  goldDim:     "#A07B30",
  goldSubtle:  "rgba(201,168,76,0.12)",

  // Beige / cream text
  cream:    "#F0E6D3",
  creamDim: "#C8B89A",
  creamMid: "#9A8470",

  // Borders
  border:       "rgba(201,168,76,0.20)",
  borderStrong: "rgba(201,168,76,0.40)",

  // Semantic
  success: "#4CAF7D",
  error:   "#E57373",
  info:    "#64B5D9",
  warn:    "#FFB74D",
};

// ── Shared section wrapper ─────────────────────────────
function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 64 }}>
      <div style={{ marginBottom: 32, paddingBottom: 16, borderBottom: `1px solid ${C.border}` }}>
        <h2 style={{ fontFamily: "'Cairo', sans-serif", fontSize: 22, fontWeight: 700, color: C.gold, margin: 0, letterSpacing: "0.03em" }}>
          {title}
        </h2>
        {sub && <p style={{ fontFamily: "'Cairo', sans-serif", fontSize: 14, color: C.creamMid, margin: "6px 0 0", fontWeight: 400 }}>{sub}</p>}
      </div>
      {children}
    </div>
  );
}

// ── Color swatch ───────────────────────────────────────
function Swatch({ color, name, value, textDark }: { color: string; name: string; value: string; textDark?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: "1 1 100px", minWidth: 100 }}>
      <div style={{
        height: 72, borderRadius: 10, background: color,
        border: `1px solid ${C.border}`,
        boxShadow: "0 2px 12px rgba(0,0,0,0.3)"
      }} />
      <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 13, color: C.cream, fontWeight: 600 }}>{name}</div>
      <div style={{ fontFamily: "monospace", fontSize: 11, color: C.creamMid }}>{value}</div>
    </div>
  );
}

// ── Button ─────────────────────────────────────────────
function Btn({ label, variant = "primary", size = "md" }: { label: string; variant?: "primary"|"secondary"|"ghost"|"outline"|"danger"; size?: "sm"|"md"|"lg" }) {
  const sizes = { sm: { fontSize: 13, padding: "6px 16px" }, md: { fontSize: 15, padding: "10px 24px" }, lg: { fontSize: 17, padding: "14px 32px" } };
  const variants: Record<string, React.CSSProperties> = {
    primary:   { background: `linear-gradient(135deg, ${C.gold}, ${C.goldLight})`, color: C.bg, border: "none" },
    secondary: { background: C.bgRaised, color: C.cream, border: `1px solid ${C.border}` },
    ghost:     { background: "transparent", color: C.gold, border: "none" },
    outline:   { background: "transparent", color: C.gold, border: `1.5px solid ${C.gold}` },
    danger:    { background: "rgba(229,115,115,0.15)", color: C.error, border: `1px solid rgba(229,115,115,0.35)` },
  };
  return (
    <button style={{
      ...variants[variant],
      ...sizes[size],
      fontFamily: "'Cairo', sans-serif",
      fontWeight: 700,
      borderRadius: 8,
      cursor: "pointer",
      letterSpacing: "0.02em",
      transition: "all 0.2s ease",
    }}>
      {label}
    </button>
  );
}

// ── Badge ──────────────────────────────────────────────
function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span style={{
      display: "inline-block",
      padding: "3px 12px",
      borderRadius: 999,
      background: `${color}22`,
      border: `1px solid ${color}44`,
      color,
      fontFamily: "'Cairo', sans-serif",
      fontSize: 12,
      fontWeight: 600,
      letterSpacing: "0.03em",
    }}>{label}</span>
  );
}

// ── Stat Card ──────────────────────────────────────────
function StatCard({ icon, value, label, delta, deltaUp }: { icon: string; value: string; label: string; delta: string; deltaUp: boolean }) {
  return (
    <div style={{
      background: C.bgCard,
      border: `1px solid ${C.border}`,
      borderRadius: 16,
      padding: "24px 28px",
      display: "flex",
      flexDirection: "column",
      gap: 12,
      flex: 1,
      boxShadow: "0 4px 24px rgba(0,0,0,0.3)",
      position: "relative",
      overflow: "hidden",
    }}>
      <div style={{
        position: "absolute", top: -20, left: -20,
        width: 80, height: 80,
        background: C.goldSubtle,
        borderRadius: "50%",
      }} />
      <div style={{ fontSize: 28 }}>{icon}</div>
      <div>
        <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 30, fontWeight: 800, color: C.cream, lineHeight: 1.1 }}>{value}</div>
        <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 14, color: C.creamMid, marginTop: 4 }}>{label}</div>
      </div>
      <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 12, color: deltaUp ? C.success : C.error, fontWeight: 600 }}>
        {deltaUp ? "▲" : "▼"} {delta}
      </div>
    </div>
  );
}

// ── Session Card ───────────────────────────────────────
function SessionCard() {
  return (
    <div style={{
      background: C.bgCard,
      border: `1px solid ${C.border}`,
      borderRadius: 16,
      padding: "20px 24px",
      display: "flex",
      alignItems: "center",
      gap: 20,
      boxShadow: "0 4px 24px rgba(0,0,0,0.2)",
    }}>
      <div style={{ width: 48, height: 48, borderRadius: 12, background: `linear-gradient(135deg, ${C.gold}, ${C.goldDim})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>📖</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 16, fontWeight: 700, color: C.cream, marginBottom: 4 }}>سورة البقرة — الآيات ١-٢٠</div>
        <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 13, color: C.creamMid }}>الشيخ محمد أحمد  ·  السبت ٤:٠٠ م</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
        <Badge label="مجدول" color={C.info} />
        <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 12, color: C.creamMid }}>٤٥ دقيقة</div>
      </div>
    </div>
  );
}

// ── Hifz Progress Bar ──────────────────────────────────
function HifzBar({ juz, pct }: { juz: string; pct: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 14, color: C.creamDim, width: 80, textAlign: "right", flexShrink: 0 }}>{juz}</div>
      <div style={{ flex: 1, height: 8, background: "rgba(255,255,255,0.08)", borderRadius: 99 }}>
        <div style={{ height: "100%", width: `${pct}%`, background: pct === 100 ? C.success : `linear-gradient(90deg, ${C.goldDim}, ${C.gold})`, borderRadius: 99, transition: "width 0.6s ease" }} />
      </div>
      <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 12, color: pct === 100 ? C.success : C.gold, fontWeight: 700, width: 36, textAlign: "left", flexShrink: 0 }}>{pct}%</div>
    </div>
  );
}

// ── Sidebar Nav Item ───────────────────────────────────
function NavItem({ icon, label, active }: { icon: string; label: string; active?: boolean }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      gap: 14,
      padding: "12px 16px",
      borderRadius: 10,
      background: active ? C.goldSubtle : "transparent",
      borderRight: active ? `3px solid ${C.gold}` : "3px solid transparent",
      cursor: "pointer",
    }}>
      <span style={{ fontSize: 18 }}>{icon}</span>
      <span style={{ fontFamily: "'Cairo', sans-serif", fontSize: 15, fontWeight: active ? 700 : 500, color: active ? C.gold : C.creamDim }}>{label}</span>
    </div>
  );
}

// ── Input Field ────────────────────────────────────────
function InputField({ label, placeholder, type = "text" }: { label: string; placeholder: string; type?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1, minWidth: 200 }}>
      <label style={{ fontFamily: "'Cairo', sans-serif", fontSize: 14, fontWeight: 600, color: C.creamDim }}>{label}</label>
      <input
        type={type}
        placeholder={placeholder}
        readOnly
        style={{
          background: C.bgRaised,
          border: `1px solid ${C.border}`,
          borderRadius: 8,
          padding: "11px 14px",
          fontFamily: "'Cairo', sans-serif",
          fontSize: 15,
          color: C.cream,
          outline: "none",
          direction: "rtl",
        }}
      />
    </div>
  );
}

// ── Tajweed Rule Row ───────────────────────────────────
function TajweedRow({ rule, score, grade }: { rule: string; score: number; grade: "ممتاز" | "جيد" | "يحتاج تحسين" }) {
  const gradeColor = grade === "ممتاز" ? C.success : grade === "جيد" ? C.gold : C.error;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "10px 0", borderBottom: `1px solid ${C.border}` }}>
      <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 14, color: C.cream, flex: 1 }}>{rule}</div>
      <div style={{ flex: 2, height: 6, background: "rgba(255,255,255,0.08)", borderRadius: 99 }}>
        <div style={{ height: "100%", width: `${score}%`, background: gradeColor, borderRadius: 99 }} />
      </div>
      <Badge label={grade} color={gradeColor} />
    </div>
  );
}

// ══════════════════════════════════════════════════════
// MAIN DESIGN SYSTEM COMPONENT
// ══════════════════════════════════════════════════════
export function DesignSystem() {
  return (
    <div dir="rtl" style={{
      background: C.bg,
      minHeight: "100vh",
      color: C.cream,
      fontFamily: "'Cairo', sans-serif",
    }}>

      {/* ── TOP HEADER BAR ── */}
      <div style={{
        background: `linear-gradient(135deg, ${C.bgCard} 0%, #0D2819 100%)`,
        borderBottom: `1px solid ${C.borderStrong}`,
        padding: "0 64px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: 72,
        position: "sticky",
        top: 0,
        zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{
            width: 40, height: 40,
            background: `linear-gradient(135deg, ${C.gold}, ${C.goldDim})`,
            borderRadius: 10,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 20,
            boxShadow: `0 0 20px ${C.goldSubtle}`,
          }}>☽</div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, color: C.cream, letterSpacing: "0.05em" }}>عاكفين</div>
            <div style={{ fontSize: 11, color: C.gold, fontWeight: 600, letterSpacing: "0.08em" }}>AKFEEN ACADEMY</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Badge label="نظام التصميم v1.0" color={C.gold} />
        </div>
      </div>

      {/* ── HERO BANNER ── */}
      <div style={{
        background: `linear-gradient(135deg, ${C.bgCard} 0%, ${C.bgSurface} 60%, ${C.bg} 100%)`,
        padding: "72px 64px",
        borderBottom: `1px solid ${C.border}`,
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Decorative circles */}
        {[["-80px", "-80px", 300], ["70%", "-40px", 200], ["30%", "60px", 150]].map(([l, t, s], i) => (
          <div key={i} style={{
            position: "absolute", left: l as string, top: t as string,
            width: s as number, height: s as number,
            borderRadius: "50%",
            border: `1px solid ${C.border}`,
            opacity: 0.4,
          }} />
        ))}
        <div style={{ maxWidth: 700, position: "relative" }}>
          <div style={{ fontSize: 13, color: C.gold, fontWeight: 700, letterSpacing: "0.15em", marginBottom: 16, textTransform: "uppercase" }}>
            نظام التصميم الموحد
          </div>
          <h1 style={{
            fontFamily: "'Noto Naskh Arabic', 'Cairo', serif",
            fontSize: 52,
            fontWeight: 700,
            color: C.cream,
            margin: "0 0 16px",
            lineHeight: 1.3,
          }}>
            رحلتك مع القرآن الكريم
            <br />
            <span style={{ color: C.gold }}>تبدأ هنا</span>
          </h1>
          <p style={{ fontSize: 18, color: C.creamDim, lineHeight: 1.8, margin: 0 }}>
            منصة متكاملة لتعليم وحفظ القرآن الكريم مع أفضل المعلمين المتخصصين
          </p>
          <div style={{ display: "flex", gap: 16, marginTop: 32 }}>
            <Btn label="ابدأ رحلتك الآن" variant="primary" size="lg" />
            <Btn label="تعرف على المنصة" variant="outline" size="lg" />
          </div>
        </div>
      </div>

      {/* ── MAIN CONTENT ── */}
      <div style={{ padding: "64px 64px 80px" }}>

        {/* ─ COLOR PALETTE ─ */}
        <Section title="🎨  نظام الألوان" sub="Dark Green · Gold · Beige — الهوية البصرية للمنصة">
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            <Swatch color={C.bg}        name="الخلفية الرئيسية"  value="#0B1F14" />
            <Swatch color={C.bgSurface} name="خلفية السطح"       value="#112A1B" />
            <Swatch color={C.bgCard}    name="خلفية البطاقة"     value="#162F20" />
            <Swatch color={C.bgRaised}  name="خلفية مرفوعة"      value="#1C3828" />
            <Swatch color={C.gold}      name="الذهبي الأساسي"   value="#C9A84C" />
            <Swatch color={C.goldLight} name="الذهبي الفاتح"    value="#E2C06E" />
            <Swatch color={C.goldDim}   name="الذهبي الداكن"    value="#A07B30" />
            <Swatch color={C.cream}     name="الكريمي الرئيسي"  value="#F0E6D3" />
            <Swatch color={C.creamDim}  name="الكريمي المعتدل"  value="#C8B89A" />
            <Swatch color={C.success}   name="النجاح"            value="#4CAF7D" />
            <Swatch color={C.error}     name="الخطأ"             value="#E57373" />
            <Swatch color={C.info}      name="المعلومة"          value="#64B5D9" />
          </div>
        </Section>

        {/* ─ TYPOGRAPHY ─ */}
        <Section title="✍️  المطبعية والخطوط" sub="Cairo للواجهة · Noto Naskh Arabic للقرآن والعناوين الرئيسية">
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            {[
              { size: 48, weight: 800, font: "Noto Naskh Arabic", label: "Display — عنوان رئيسي كبير", sample: "رحلة القرآن الكريم" },
              { size: 36, weight: 700, font: "Cairo",             label: "H1 — عنوان الصفحة",          sample: "لوحة تحكم الطالب" },
              { size: 28, weight: 700, font: "Cairo",             label: "H2 — عنوان القسم",           sample: "متابعة الحفظ والتجويد" },
              { size: 22, weight: 600, font: "Cairo",             label: "H3 — عنوان فرعي",            sample: "الجلسات القادمة هذا الأسبوع" },
              { size: 16, weight: 500, font: "Cairo",             label: "Body — نص الجسم",            sample: "يمكنك متابعة تقدمك في حفظ القرآن الكريم من خلال هذه الصفحة" },
              { size: 14, weight: 400, font: "Cairo",             label: "Small — نص ثانوي",           sample: "تم تسجيل الجلسة بنجاح · منذ ٣ ساعات" },
              { size: 12, weight: 600, font: "Cairo",             label: "Caption — نص مساعد",         sample: "واجب · مجدول · مكتمل · بحاجة تحسين" },
            ].map((t, i) => (
              <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 24, paddingBottom: 20, borderBottom: `1px solid ${C.border}` }}>
                <div style={{ minWidth: 200, flexShrink: 0 }}>
                  <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 12, color: C.gold, fontWeight: 600, marginBottom: 4 }}>{t.label}</div>
                  <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 11, color: C.creamMid }}>{t.font} · {t.size}px · {t.weight}</div>
                </div>
                <div style={{ fontFamily: `'${t.font}', sans-serif`, fontSize: t.size, fontWeight: t.weight, color: C.cream, lineHeight: 1.4 }}>
                  {t.sample}
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* ─ BUTTONS ─ */}
        <Section title="🔘  الأزرار" sub="5 أنماط · 3 أحجام — Primary, Secondary, Ghost, Outline, Danger">
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
              <Btn label="ابدأ الآن"      variant="primary"   size="lg" />
              <Btn label="عرض التفاصيل"  variant="secondary" size="lg" />
              <Btn label="إلغاء"         variant="ghost"     size="lg" />
              <Btn label="مزيد من المعلومات" variant="outline" size="lg" />
              <Btn label="حذف الجلسة"   variant="danger"    size="lg" />
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
              <Btn label="زر متوسط"     variant="primary"   size="md" />
              <Btn label="ثانوي"        variant="secondary" size="md" />
              <Btn label="إطار"         variant="outline"   size="md" />
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
              <Btn label="صغير"         variant="primary"   size="sm" />
              <Btn label="ثانوي صغير"  variant="secondary" size="sm" />
              <Btn label="خطر صغير"    variant="danger"    size="sm" />
            </div>
          </div>
        </Section>

        {/* ─ BADGES ─ */}
        <Section title="🏷️  الشارات والحالات" sub="حالات الجلسات · الحفظ · التجويد · الاشتراك">
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Badge label="مجدول"          color={C.info} />
            <Badge label="جارٍ الآن"      color={C.success} />
            <Badge label="مكتمل"          color={C.creamDim} />
            <Badge label="غائب"           color={C.error} />
            <Badge label="محفوظ"          color={C.success} />
            <Badge label="بحاجة مراجعة"  color={C.warn} />
            <Badge label="ممتاز"          color={C.success} />
            <Badge label="جيد"            color={C.gold} />
            <Badge label="يحتاج تحسين"   color={C.error} />
            <Badge label="نشط"            color={C.success} />
            <Badge label="منتهي"          color={C.error} />
            <Badge label="تجريبي"         color={C.warn} />
          </div>
        </Section>

        {/* ─ FORM INPUTS ─ */}
        <Section title="📝  حقول الإدخال" sub="تصميم موحد لجميع نماذج المنصة">
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
            <InputField label="الاسم الكامل"      placeholder="أدخل اسمك الكامل" />
            <InputField label="البريد الإلكتروني" placeholder="example@email.com" type="email" />
            <InputField label="رقم الجوال"        placeholder="+966 5x xxx xxxx" type="tel" />
          </div>
          <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ fontFamily: "'Cairo', sans-serif", fontSize: 14, fontWeight: 600, color: C.creamDim }}>ملاحظات الجلسة</label>
            <textarea
              readOnly
              placeholder="أضف ملاحظاتك حول أداء الطالب في هذه الجلسة..."
              rows={3}
              style={{
                background: C.bgRaised,
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                padding: "12px 14px",
                fontFamily: "'Cairo', sans-serif",
                fontSize: 15,
                color: C.cream,
                outline: "none",
                direction: "rtl",
                resize: "none",
                width: "100%",
                boxSizing: "border-box",
              }}
            />
          </div>
        </Section>

        {/* ─ STAT CARDS ─ */}
        <Section title="📊  بطاقات الإحصاء" sub="لوحات التحكم — الطالب · المعلم · المدير">
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
            <StatCard icon="📖" value="١٨ جزء"   label="الحفظ المكتمل"     delta="+٢ هذا الشهر"   deltaUp={true} />
            <StatCard icon="⏱️" value="٤٨ جلسة" label="إجمالي الجلسات"    delta="+٦ هذا الأسبوع" deltaUp={true} />
            <StatCard icon="✅" value="٩٤%"      label="نسبة الحضور"       delta="-٢% عن الشهر الماضي" deltaUp={false} />
            <StatCard icon="⭐" value="٨٧/١٠٠"  label="متوسط التجويد"      delta="+٥ نقاط"         deltaUp={true} />
          </div>
        </Section>

        {/* ─ SESSION CARDS ─ */}
        <Section title="📅  بطاقات الجلسات" sub="عرض الجلسات في القوائم ولوحات التحكم">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <SessionCard />
            <div style={{
              background: C.bgCard,
              border: `1.5px solid ${C.borderStrong}`,
              borderRadius: 16,
              padding: "20px 24px",
              display: "flex",
              alignItems: "center",
              gap: 20,
              boxShadow: `0 0 20px ${C.goldSubtle}`,
            }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, background: `linear-gradient(135deg, ${C.success}, #2E7D4F)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>🎙️</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 16, fontWeight: 700, color: C.cream, marginBottom: 4 }}>سورة آل عمران — مراجعة</div>
                <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 13, color: C.creamMid }}>الشيخ عبدالله محمود  ·  جارٍ الآن</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
                <Badge label="جارٍ الآن" color={C.success} />
                <Btn label="انضم للجلسة" variant="primary" size="sm" />
              </div>
            </div>
          </div>
        </Section>

        {/* ─ HIFZ TRACKER ─ */}
        <Section title="📿  متتبع الحفظ" sub="خريطة تقدم الحفظ — الجزء والسورة">
          <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: "28px 32px", boxShadow: "0 4px 24px rgba(0,0,0,0.2)" }}>
            <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 16, fontWeight: 700, color: C.cream, marginBottom: 24 }}>تقدم الحفظ — الأجزاء</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <HifzBar juz="الجزء الأول"    pct={100} />
              <HifzBar juz="الجزء الثاني"   pct={100} />
              <HifzBar juz="الجزء الثالث"   pct={85} />
              <HifzBar juz="الجزء الرابع"   pct={60} />
              <HifzBar juz="الجزء الخامس"   pct={30} />
              <HifzBar juz="الجزء السادس"   pct={0} />
            </div>
            <div style={{ marginTop: 24, display: "flex", gap: 24, flexWrap: "wrap" }}>
              {[{ c: C.success, l: "مكتمل" }, { c: C.gold, l: "جارٍ" }, { c: "rgba(255,255,255,0.15)", l: "لم يبدأ" }].map(({ c, l }) => (
                <div key={l} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 12, height: 12, borderRadius: 3, background: c }} />
                  <span style={{ fontFamily: "'Cairo', sans-serif", fontSize: 13, color: C.creamDim }}>{l}</span>
                </div>
              ))}
            </div>
          </div>
        </Section>

        {/* ─ TAJWEED EVALUATION ─ */}
        <Section title="🎵  تقييم التجويد" sub="جدول أحكام التجويد وتقييم الطالب">
          <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 16, padding: "28px 32px" }}>
            <TajweedRow rule="المد الطبيعي"      score={95} grade="ممتاز" />
            <TajweedRow rule="الغنة والإدغام"    score={78} grade="جيد" />
            <TajweedRow rule="القلقلة"           score={88} grade="ممتاز" />
            <TajweedRow rule="الإخفاء"           score={45} grade="يحتاج تحسين" />
            <TajweedRow rule="المد الواجب المتصل" score={82} grade="جيد" />
          </div>
        </Section>

        {/* ─ SIDEBAR NAVIGATION ─ */}
        <Section title="🧭  قائمة التنقل الجانبية" sub="النمط الموحد لجميع لوحات التحكم">
          <div style={{ display: "flex", gap: 32, flexWrap: "wrap" }}>
            {/* Sidebar */}
            <div style={{
              background: C.bgSurface,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: "20px 12px",
              width: 240,
              boxShadow: "0 4px 24px rgba(0,0,0,0.2)",
            }}>
              <div style={{ padding: "0 16px", marginBottom: 20 }}>
                <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 12, fontWeight: 700, color: C.gold, letterSpacing: "0.1em" }}>لوحة الطالب</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <NavItem icon="🏠" label="الرئيسية"      active />
                <NavItem icon="📅" label="جلساتي" />
                <NavItem icon="📿" label="متتبع الحفظ" />
                <NavItem icon="🎵" label="التجويد" />
                <NavItem icon="📝" label="الواجبات" />
                <NavItem icon="📊" label="تقاريري" />
                <NavItem icon="🔔" label="الإشعارات" />
              </div>
              <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 16, paddingTop: 16 }}>
                <NavItem icon="⚙️" label="الإعدادات" />
              </div>
            </div>

            {/* Teacher sidebar */}
            <div style={{
              background: C.bgSurface,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: "20px 12px",
              width: 240,
            }}>
              <div style={{ padding: "0 16px", marginBottom: 20 }}>
                <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 12, fontWeight: 700, color: C.gold, letterSpacing: "0.1em" }}>لوحة المعلم</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <NavItem icon="🏠" label="الرئيسية"       active />
                <NavItem icon="📅" label="جدول الجلسات" />
                <NavItem icon="👥" label="طلابي" />
                <NavItem icon="✏️" label="التقييم" />
                <NavItem icon="📝" label="الواجبات" />
                <NavItem icon="📊" label="التقارير" />
              </div>
            </div>

            {/* Admin sidebar */}
            <div style={{
              background: C.bgSurface,
              border: `1px solid ${C.border}`,
              borderRadius: 16,
              padding: "20px 12px",
              width: 240,
            }}>
              <div style={{ padding: "0 16px", marginBottom: 20 }}>
                <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 12, fontWeight: 700, color: C.gold, letterSpacing: "0.1em" }}>لوحة الإدارة</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <NavItem icon="📊" label="الإحصاء"        active />
                <NavItem icon="👥" label="إدارة الطلاب" />
                <NavItem icon="👨‍🏫" label="إدارة المعلمين" />
                <NavItem icon="📅" label="نظرة الجداول" />
                <NavItem icon="💳" label="الاشتراكات" />
                <NavItem icon="📈" label="التقارير" />
              </div>
            </div>
          </div>
        </Section>

        {/* ─ SPACING & RADIUS ─ */}
        <Section title="📐  المسافات والزوايا" sub="نظام الشبكة والمسافات المعيارية">
          <div style={{ display: "flex", gap: 32, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 14, color: C.gold, marginBottom: 16, fontWeight: 700 }}>الزوايا المدورة</div>
              <div style={{ display: "flex", gap: 16, alignItems: "flex-end" }}>
                {[{ r: 4, l: "xs — 4px" }, { r: 8, l: "sm — 8px" }, { r: 12, l: "md — 12px" }, { r: 16, l: "lg — 16px" }, { r: 999, l: "pill" }].map(({ r, l }) => (
                  <div key={l} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 64, height: 40, background: C.bgRaised, border: `1px solid ${C.border}`, borderRadius: r }} />
                    <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 11, color: C.creamMid, textAlign: "center" }}>{l}</div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 14, color: C.gold, marginBottom: 16, fontWeight: 700 }}>نظام الظلال</div>
              <div style={{ display: "flex", gap: 20, alignItems: "flex-end" }}>
                {[
                  { shadow: "0 1px 4px rgba(0,0,0,0.2)", l: "xs" },
                  { shadow: "0 4px 16px rgba(0,0,0,0.3)", l: "sm" },
                  { shadow: "0 8px 32px rgba(0,0,0,0.4)", l: "md" },
                  { shadow: `0 0 24px ${C.goldSubtle}`, l: "glow" },
                ].map(({ shadow, l }) => (
                  <div key={l} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 72, height: 48, background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, boxShadow: shadow }} />
                    <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 11, color: C.creamMid }}>{l}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* ─ FOOTER REFERENCE ─ */}
        <div style={{
          marginTop: 48,
          padding: "32px",
          background: C.bgCard,
          border: `1px solid ${C.border}`,
          borderRadius: 16,
          textAlign: "center",
        }}>
          <div style={{ fontFamily: "'Cairo', sans-serif", fontSize: 13, color: C.creamMid, lineHeight: 2 }}>
            <strong style={{ color: C.gold }}>عاكفين Design System v1.0</strong>
            <br />
            الألوان: Dark Green #0B1F14 · Gold #C9A84C · Cream #F0E6D3
            <br />
            الخطوط: Cairo (واجهة) · Noto Naskh Arabic (قرآنية/عناوين)
            <br />
            الاتجاه: RTL عربي أولاً · متجاوب مع جميع الشاشات
          </div>
        </div>

      </div>
    </div>
  );
}
