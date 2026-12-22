import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const API_BASE = "http://127.0.0.1:8000/api";

function resolveMobilePdfUrl(pdfFile) {
  if (!pdfFile) return null;
  const fixedHost = pdfFile.replace(
    /^https?:\/\/(127\.0\.0\.1|localhost|172\.20\.10\.5)(:\d+)?/,
    "http://127.0.0.1:8000"
  );
  if (fixedHost.startsWith("http://") || fixedHost.startsWith("https://")) {
    return fixedHost;
  }
  return `http://127.0.0.1:8000${fixedHost.startsWith("/") ? "" : "/"}${fixedHost}`;
}

function getJsonXHR(url, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.timeout = timeoutMs;
    xhr.setRequestHeader("Accept", "application/json");
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error(`Invalid JSON from ${url}`));
        }
      } else {
        reject(new Error(`HTTP ${xhr.status} (${url})`));
      }
    };
    xhr.onerror = () => reject(new Error(`Network error (${url})`));
    xhr.ontimeout = () => reject(new Error(`Timeout after ${timeoutMs}ms (${url})`));
    xhr.send();
  });
}

function computeSimulatedScore(audit, simFlags) {
  const deed = simFlags.deed ?? Boolean(audit?.has_published_deed);
  const registry = simFlags.registry ?? Boolean(audit?.has_land_registry);
  const lien = simFlags.lien ?? Boolean(audit?.no_mortgages);
  const indivision = simFlags.indivision ?? Boolean(audit?.clear_indivision);
  const urbanism = simFlags.urbanism ?? Boolean(audit?.urbanism_compliant);
  const disputes = simFlags.disputes ?? Boolean(audit?.no_active_disputes);

  const raw =
    (deed ? 20 : 0) +
    (registry ? 20 : 0) +
    (lien ? 20 : 0) +
    (indivision ? 15 : 0) +
    (urbanism ? 15 : 0) +
    (disputes ? 10 : 0);

  return Math.min(100, raw);
}

function formatDzd(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return "—";
  return `${Math.round(num).toLocaleString("fr-DZ")} DZD`;
}

function formatPricePerM2(price, area) {
  const p = Number(price);
  const a = Number(area);
  if (!Number.isFinite(p) || !Number.isFinite(a) || a <= 0) return "—";
  return `${Math.round(p / a).toLocaleString("fr-DZ")} DZD/m²`;
}

function YaqinLogo({ palette, compact = false }) {
  const size = compact ? 42 : 84;
  return (
    <View style={{ alignItems: "center", gap: compact ? 2 : 8 }}>
      <View
        style={[
          styles.logoOuter,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: palette.gold,
            backgroundColor: palette.accentSoft,
          },
        ]}
      >
        <View
          style={[
            styles.logoInnerDiamond,
            {
              width: size * 0.52,
              height: size * 0.52,
              borderColor: palette.accent,
            },
          ]}
        />
        <Text
          style={[
            styles.logoGlyph,
            { color: palette.gold, fontSize: compact ? 16 : 28 },
          ]}
        >
          ي
        </Text>
      </View>
      {!compact && (
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text style={[styles.brandName, { color: palette.text }]}>
            YAQIN SOVEREIGN
          </Text>
          <Text style={[styles.brandSub, { color: palette.muted }]}>
            LegalTech • Property Compliance & Audit
          </Text>
        </View>
      )}
    </View>
  );
}

function LoginScreen({ palette, darkMode, setDarkMode, onAuthenticated }) {
  const [identifier, setIdentifier] = useState("jurist@yaqin.dz");
  const [password, setPassword] = useState("••••••••");
  const [role, setRole] = useState("Notaire / Juriste");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");

  function handleLogin(isDemo = false) {
    setAuthError("");
    if (!isDemo && (!identifier.trim() || !password.trim())) {
      setAuthError("أدخلي البريد الإلكتروني أو المعرف وكلمة المرور.");
      return;
    }
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      onAuthenticated({
        user: isDemo ? "Compte Démo Yaqin" : identifier.trim(),
        role,
        mode: isDemo ? "demo" : "session",
      });
    }, 300);
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.bg }]}>
      <ScrollView contentContainerStyle={styles.loginWrap}>
        <View style={styles.loginTopBar}>
          <Pressable
            onPress={() => setDarkMode((d) => !d)}
            style={[
              styles.miniBtn,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700" }}>
              {darkMode ? "☀ الورقي" : "☾ Dark"}
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.loginCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <YaqinLogo palette={palette} />

          <View style={styles.roleRow}>
            {["Notaire / Juriste", "Investisseur", "Cadastre"].map((r) => {
              const active = role === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => setRole(r)}
                  style={[
                    styles.roleChip,
                    {
                      backgroundColor: active ? palette.accentSoft : palette.rowBg,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: active ? palette.accentText : palette.muted,
                    }}
                  >
                    {r}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.fieldLabel, { color: palette.muted }]}>
              البريد المهني أو المعرف
            </Text>
            <TextInput
              value={identifier}
              onChangeText={setIdentifier}
              autoCapitalize="none"
              placeholder="name@yaqin.dz"
              placeholderTextColor={palette.muted}
              style={[
                styles.input,
                {
                  backgroundColor: palette.rowBg,
                  borderColor: palette.border,
                  color: palette.text,
                },
              ]}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.fieldLabel, { color: palette.muted }]}>
              كلمة المرور
            </Text>
            <View style={styles.passRow}>
              <Pressable
                onPress={() => setShowPass((s) => !s)}
                style={[
                  styles.eyeBtn,
                  { backgroundColor: palette.rowBg, borderColor: palette.border },
                ]}
              >
                <Text style={{ color: palette.accentText, fontSize: 11, fontWeight: "700" }}>
                  {showPass ? "إخفاء" : "إظهار"}
                </Text>
              </Pressable>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPass}
                placeholder="••••••••"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: palette.rowBg,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
              />
            </View>
          </View>

          {authError ? <Text style={styles.errorText}>{authError}</Text> : null}

          <Pressable
            disabled={submitting}
            onPress={() => handleLogin(false)}
            style={[styles.pdfBtn, { backgroundColor: palette.accent }]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.pdfBtnText}>تسجيل الدخول إلى Yaqin</Text>
            )}
          </Pressable>

          <Pressable
            disabled={submitting}
            onPress={() => handleLogin(true)}
            style={[
              styles.secondaryBtn,
              { borderColor: palette.gold, backgroundColor: palette.rowBg },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: palette.gold }]}>
              دخول سريع للعرض (Demo Access)
            </Text>
          </Pressable>

          <Text style={[styles.loginFoot, { color: palette.muted }]}>
            الاتصال المحلي النشط: {API_BASE}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function AuditRow({ title, subtitle, ok, badge, weight, palette }) {
  return (
    <View
      style={[
        styles.auditRow,
        { backgroundColor: palette.rowBg, borderColor: palette.border },
      ]}
    >
      <View
        style={[
          styles.badge,
          { backgroundColor: ok ? "#dcfce7" : "#fee2e2" },
        ]}
      >
        <Text
          style={{
            color: ok ? "#166534" : "#991b1b",
            fontWeight: "800",
            fontSize: 11,
          }}
        >
          {badge}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.auditTop}>
          <Text style={[styles.weightTag, { color: palette.accent }]}>{weight}</Text>
          <Text style={[styles.auditTitle, { color: palette.text }]}>{title}</Text>
        </View>
        <Text style={[styles.auditSub, { color: palette.muted }]}>{subtitle}</Text>
        <View style={[styles.progressTrack, { backgroundColor: palette.border }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: ok ? "100%" : "35%",
                backgroundColor: ok ? "#16a34a" : "#dc2626",
              },
            ]}
          />
        </View>
      </View>
      <View
        style={[
          styles.iconBox,
          { backgroundColor: ok ? "#ecfdf5" : "#fef2f2" },
        ]}
      >
        <Text style={{ color: ok ? "#047857" : "#b91c1c", fontWeight: "800" }}>
          {ok ? "✓" : "!"}
        </Text>
      </View>
    </View>
  );
}

function DashboardScreen({ session, onLogout, palette, darkMode, setDarkMode }) {
  const [properties, setProperties] = useState([]);
  const [audits, setAudits] = useState([]);
  const [reports, setReports] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [compareId, setCompareId] = useState(null);
  const [activeTab, setActiveTab] = useState("home");
  const [search, setSearch] = useState("");
  const [simEnabled, setSimEnabled] = useState(false);
  const [simFlags, setSimFlags] = useState({});
  const [shareNote, setShareNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const [propsJson, audsJson, repsJson] = await Promise.all([
          getJsonXHR(`${API_BASE}/properties/`),
          getJsonXHR(`${API_BASE}/audits/`),
          getJsonXHR(`${API_BASE}/reports/`),
        ]);
        if (!active) return;

        const props = Array.isArray(propsJson) ? propsJson : propsJson.results || [];
        const auds = Array.isArray(audsJson) ? audsJson : audsJson.results || [];
        const reps = Array.isArray(repsJson) ? repsJson : repsJson.results || [];

        setProperties(props);
        setAudits(auds);
        setReports(reps);
        if (props.length > 0) {
          setSelectedId((prev) => prev ?? props[0].id);
          setCompareId((prev) => prev ?? (props[1]?.id ?? props[0].id));
        }
      } catch (e) {
        if (!active) return;
        setError(`${e?.message || "Network error"} — ${API_BASE}`);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  useEffect(() => {
    setSimEnabled(false);
    setSimFlags({});
    setShareNote("");
  }, [selectedId]);

  const filteredProperties = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return properties;
    return properties.filter((p) =>
      [p.title, p.wilaya, p.commune, p.owner_name, p.parcel_number]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [properties, search]);

  const avgScore = useMemo(() => {
    if (!audits.length) return 0;
    const sum = audits.reduce((acc, a) => acc + (Number(a.compliance_score) || 0), 0);
    return Math.round(sum / audits.length);
  }, [audits]);

  const currentProperty =
    filteredProperties.find((p) => p.id === selectedId) ||
    filteredProperties[0] ||
    null;

  const currentAudit = currentProperty
    ? audits.find((a) => a.property === currentProperty.id)
    : null;

  const currentReport = currentAudit
    ? currentAudit.report || reports.find((r) => r.audit === currentAudit.id)
    : null;

  const recommendationsList = useMemo(() => {
    const raw = currentAudit?.recommendations || "";
    return raw
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [currentAudit]);

  const compareProperty =
    properties.find((p) => p.id === compareId) ||
    properties.find((p) => p.id !== currentProperty?.id) ||
    currentProperty;

  const compareAudit = compareProperty
    ? audits.find((a) => a.property === compareProperty.id)
    : null;

  const pdfUrl = resolveMobilePdfUrl(currentReport?.pdf_file);
  const realScore = currentAudit?.compliance_score ?? 0;
  const simScore = computeSimulatedScore(currentAudit, simFlags);
  const displayScore = simEnabled ? simScore : realScore;

  const isSealed = realScore >= 85 && Boolean(currentAudit?.verified_by_jurist);
  const isZeroLien =
    Boolean(currentAudit?.no_mortgages) && Boolean(currentAudit?.has_published_deed);
  const hasIndivisionAlert =
    !currentAudit?.clear_indivision || !currentAudit?.has_published_deed;

  const shaShort = currentReport?.sha256_hash
    ? `${currentReport.sha256_hash.slice(0, 10)}…${currentReport.sha256_hash.slice(-6)}`
    : "—";

  async function handleShareReport() {
    const lines = [
      `Yaqin Legal Audit — ${currentProperty?.title || ""}`,
      `Reference: ${currentReport?.reference_code || "N/A"}`,
      `Compliance Score: ${displayScore}/100`,
      `SHA-256: ${currentReport?.sha256_hash || "N/A"}`,
      pdfUrl ? `PDF: ${pdfUrl}` : "",
    ].filter(Boolean);

    try {
      await Share.share({
        title: "Yaqin Legal Certificate",
        message: lines.join("\n"),
        url: pdfUrl || undefined,
      });
      setShareNote("تمت مشاركة شهادة التدقيق والمرجع.");
    } catch {
      setShareNote("تعذرت المشاركة الآن.");
    }
  }

  function toggleSimFlag(key, fallbackVal) {
    setSimEnabled(true);
    setSimFlags((prev) => {
      const currentVal = prev[key] ?? fallbackVal;
      return { ...prev, [key]: !currentVal };
    });
  }

  const timelineSteps = [
    { label: "استلام الملف", done: Boolean(currentProperty) },
    { label: "فحص المسح والرهون", done: Boolean(currentAudit) },
    { label: "اعتماد الخبير", done: Boolean(currentAudit?.verified_by_jurist) },
    { label: "PDF + QR", done: Boolean(currentReport?.pdf_file) },
  ];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.bg }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: palette.card, borderBottomColor: palette.border },
        ]}
      >
        <View style={styles.headerTop}>
          <Pressable
            onPress={() => setReloadTick((t) => t + 1)}
            style={[
              styles.refreshBtn,
              { backgroundColor: palette.rowBg, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.refreshText, { color: palette.text }]}>↻ تحديث</Text>
          </Pressable>

          <View style={styles.headerBrand}>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[styles.title, { color: palette.text }]}>Yaqin Sovereign</Text>
              <Text style={[styles.meta, { color: palette.muted }]}>
                {session.role} • {avgScore}% متوسط • {reports.length} تقارير
              </Text>
            </View>
            <YaqinLogo palette={palette} compact />
          </View>
        </View>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="ابحث عن عقار، ولاية، بلدية أو مالك..."
          placeholderTextColor={palette.muted}
          style={[
            styles.searchInput,
            {
              backgroundColor: palette.rowBg,
              borderColor: palette.border,
              color: palette.text,
            },
          ]}
        />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {loading && <ActivityIndicator size="large" color={palette.accent} />}
        {error ? (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              onPress={() => setReloadTick((t) => t + 1)}
              style={[styles.pdfBtn, { backgroundColor: palette.accent }]}
            >
              <Text style={styles.pdfBtnText}>إعادة المحاولة</Text>
            </Pressable>
          </View>
        ) : null}

        {!loading && !error && activeTab === "home" && currentProperty && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {filteredProperties.map((p) => {
                  const active = p.id === currentProperty.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => setSelectedId(p.id)}
                      style={[
                        styles.pill,
                        {
                          backgroundColor: active ? palette.accentSoft : palette.card,
                          borderColor: active ? palette.accent : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontWeight: active ? "800" : "500",
                          color: active ? palette.accentText : palette.muted,
                        }}
                      >
                        #{p.id} {p.wilaya}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.stampRow}>
              <View
                style={[
                  styles.stamp,
                  {
                    backgroundColor: isSealed ? "#fef3c7" : palette.rowBg,
                    borderColor: isSealed ? palette.gold : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.stampText,
                    { color: isSealed ? "#78350f" : palette.muted },
                  ]}
                >
                  {isSealed ? "★ Yaqin Verified Seal™" : "○ قيد الاعتماد"}
                </Text>
              </View>

              <View
                style={[
                  styles.stamp,
                  {
                    backgroundColor: isZeroLien ? "#dcfce7" : "#fef2f2",
                    borderColor: isZeroLien ? "#16a34a" : "#dc2626",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.stampText,
                    { color: isZeroLien ? "#166534" : "#991b1b" },
                  ]}
                >
                  {isZeroLien ? "✓ Zero-Lien Title" : "! Lien / Deed Check"}
                </Text>
              </View>

              <View
                style={[
                  styles.stamp,
                  { backgroundColor: palette.accentSoft, borderColor: palette.accent },
                ]}
              >
                <Text style={[styles.stampText, { color: palette.accentText }]}>
                  {currentProperty.cadastral_section || "CAD"} / #{currentProperty.parcel_number || "—"}
                </Text>
              </View>

              {hasIndivisionAlert && (
                <View
                  style={[
                    styles.stamp,
                    { backgroundColor: "#ffedd5", borderColor: "#ea580c" },
                  ]}
                >
                  <Text style={[styles.stampText, { color: "#9a3412" }]}>
                    ⚠ Indivision Alert
                  </Text>
                </View>
              )}
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.propTitle, { color: palette.text }]}>
                {currentProperty.title}
              </Text>
              <Text style={[styles.propSub, { color: palette.muted }]}>
                {currentProperty.wilaya} — {currentProperty.commune} •{" "}
                {currentProperty.area_m2 ?? "—"} m²
              </Text>

              <View style={styles.kpiRow}>
                <View
                  style={[
                    styles.kpiBox,
                    { backgroundColor: palette.rowBg, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.kpiLabel, { color: palette.muted }]}>
                    السعر التقديري
                  </Text>
                  <Text style={[styles.kpiVal, { color: palette.text }]}>
                    {formatDzd(currentProperty.price_dzd)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.kpiBox,
                    { backgroundColor: palette.rowBg, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.kpiLabel, { color: palette.muted }]}>
                    سعر المتر المربع
                  </Text>
                  <Text style={[styles.kpiVal, { color: palette.gold }]}>
                    {formatPricePerM2(currentProperty.price_dzd, currentProperty.area_m2)}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.scoreBox,
                  { backgroundColor: palette.rowBg, borderColor: palette.border },
                ]}
              >
                <View
                  style={[
                    styles.scoreCircle,
                    {
                      borderColor:
                        displayScore >= 85
                          ? "#16a34a"
                          : displayScore >= 60
                          ? palette.gold
                          : "#dc2626",
                      backgroundColor: palette.card,
                    },
                  ]}
                >
                  <Text style={[styles.scoreNum, { color: palette.text }]}>
                    {displayScore}
                  </Text>
                  <Text style={[styles.scoreDen, { color: palette.muted }]}>/ 100</Text>
                </View>
                <View style={{ flex: 1, alignItems: "flex-end" }}>
                  <Text style={[styles.scoreLabel, { color: palette.accentText }]}>
                    {simEnabled
                      ? `محاكاة (الأصلي: ${realScore})`
                      : "مؤشر الامتثال القانوني"}
                  </Text>
                  <Text style={styles.statusPill}>
                    ✓ {currentProperty.verification_status || "قيد التحقق"}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.certBox,
                  { backgroundColor: palette.rowBg, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.certRef, { color: palette.text }]}>
                  المرجع: {currentReport?.reference_code || "—"}
                </Text>
                <Text style={[styles.certHash, { color: palette.muted }]}>
                  SHA-256: {shaShort}
                </Text>
              </View>

              <View style={styles.timelineRow}>
                {timelineSteps.map((st, idx) => (
                  <View key={st.label} style={styles.timelineItem}>
                    <View
                      style={[
                        styles.timelineDot,
                        { backgroundColor: st.done ? "#16a34a" : palette.border },
                      ]}
                    />
                    <Text
                      style={[
                        styles.timelineText,
                        { color: st.done ? palette.text : palette.muted },
                      ]}
                      numberOfLines={2}
                    >
                      {idx + 1}. {st.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <AuditRow
                title="الملكية والوثائق"
                subtitle={`المالك: ${currentProperty.owner_name || "—"}`}
                ok={Boolean(currentAudit?.has_published_deed)}
                badge={currentAudit?.has_published_deed ? "سليم" : "ناقص"}
                weight="20%"
                palette={palette}
              />
              <AuditRow
                title="التراخيص والمخططات"
                subtitle="الدفتر العقاري ومطابقة التعمير"
                ok={
                  Boolean(currentAudit?.has_land_registry) &&
                  Boolean(currentAudit?.urbanism_compliant)
                }
                badge={currentAudit?.urbanism_compliant ? "مطابق" : "مراجعة"}
                weight="35%"
                palette={palette}
              />
              <AuditRow
                title="الالتزامات والرهون"
                subtitle="خلو من الرهون والحجوزات"
                ok={Boolean(currentAudit?.no_mortgages)}
                badge={currentAudit?.no_mortgages ? "خالي" : "تنبيه"}
                weight="20%"
                palette={palette}
              />
              <AuditRow
                title="المخالفات والشيوع"
                subtitle="وضعية الشيوع والنزاعات"
                ok={
                  Boolean(currentAudit?.clear_indivision) &&
                  Boolean(currentAudit?.no_active_disputes)
                }
                badge={currentAudit?.no_active_disputes ? "سليم" : "نزاع"}
                weight="25%"
                palette={palette}
              />
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <View style={styles.simHeader}>
                <Pressable
                  onPress={() => {
                    setSimEnabled(false);
                    setSimFlags({});
                  }}
                  style={[
                    styles.miniBtn,
                    { borderColor: palette.border, backgroundColor: palette.rowBg },
                  ]}
                >
                  <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700" }}>
                    إعادة ضبط
                  </Text>
                </Pressable>
                <Text style={[styles.propTitle, { fontSize: 14, color: palette.text }]}>
                  محاكي السيناريو القانوني (What-If)
                </Text>
              </View>

              <View style={styles.simChips}>
                {[
                  ["deed", "إشهار العقد", Boolean(currentAudit?.has_published_deed)],
                  ["registry", "الدفتر العقاري", Boolean(currentAudit?.has_land_registry)],
                  ["lien", "خلو الرهون", Boolean(currentAudit?.no_mortgages)],
                  ["indivision", "تصفية الشيوع", Boolean(currentAudit?.clear_indivision)],
                  ["urbanism", "مطابقة التعمير", Boolean(currentAudit?.urbanism_compliant)],
                  ["disputes", "بلا نزاعات", Boolean(currentAudit?.no_active_disputes)],
                ].map(([key, label, baseVal]) => {
                  const activeVal = simFlags[key] ?? baseVal;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => toggleSimFlag(key, baseVal)}
                      style={[
                        styles.simChip,
                        {
                          backgroundColor: activeVal ? "#dcfce7" : palette.rowBg,
                          borderColor: activeVal ? "#16a34a" : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          color: activeVal ? "#166534" : palette.muted,
                        }}
                      >
                        {activeVal ? "✓ " : "+ "}
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {recommendationsList.length > 0 && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.propTitle, { fontSize: 14, color: palette.text }]}>
                  التوصيات القانونية
                </Text>
                {recommendationsList.map((item, i) => (
                  <Text
                    key={`${i}-${item.slice(0, 12)}`}
                    style={[styles.recItem, { color: palette.muted }]}
                  >
                    • {item}
                  </Text>
                ))}
              </View>
            )}

            <View style={{ gap: 8 }}>
              {pdfUrl ? (
                <Pressable
                  onPress={() => Linking.openURL(pdfUrl)}
                  style={[styles.pdfBtn, { backgroundColor: palette.accent }]}
                >
                  <Text style={styles.pdfBtnText}>
                    تحميل التقرير القانوني الشامل (PDF + QR)
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={handleShareReport}
                style={[
                  styles.secondaryBtn,
                  { borderColor: palette.border, backgroundColor: palette.card },
                ]}
              >
                <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
                  مشاركة المرجع و SHA-256
                </Text>
              </Pressable>
              {shareNote ? (
                <Text style={[styles.meta, { textAlign: "center", color: palette.gold }]}>
                  {shareNote}
                </Text>
              ) : null}
            </View>
          </>
        )}

        {!loading && !error && activeTab === "compare" && (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.propTitle, { color: palette.text }]}>
              مقارنة مباشرة بين عقارين
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {properties.map((p) => {
                  const active = p.id === compareProperty?.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => setCompareId(p.id)}
                      style={[
                        styles.pill,
                        {
                          backgroundColor: active ? palette.accentSoft : palette.rowBg,
                          borderColor: active ? palette.accent : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? palette.accentText : palette.muted,
                          fontWeight: active ? "800" : "500",
                        }}
                      >
                        ضد #{p.id} {p.wilaya}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.compareGrid}>
              {[
                { prop: currentProperty, audit: currentAudit },
                { prop: compareProperty, audit: compareAudit },
              ].map(({ prop, audit }, idx) => (
                <View
                  key={prop?.id ?? idx}
                  style={[
                    styles.compareCol,
                    { backgroundColor: palette.rowBg, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.auditTitle, { color: palette.text }]}>
                    {prop?.title || "—"}
                  </Text>
                  <Text style={[styles.auditSub, { color: palette.muted }]}>
                    {prop?.wilaya}
                  </Text>
                  <Text style={[styles.scoreNum, { color: palette.gold, marginTop: 6 }]}>
                    {audit?.compliance_score ?? 0}/100
                  </Text>
                  <Text style={[styles.auditSub, { color: palette.muted }]}>
                    المخاطر: {audit?.risk_level || "—"}
                  </Text>
                  <Text style={[styles.auditSub, { color: palette.muted }]}>
                    السعر: {formatDzd(prop?.price_dzd)}
                  </Text>
                  <Text style={[styles.auditSub, { color: palette.muted }]}>
                    المتر: {formatPricePerM2(prop?.price_dzd, prop?.area_m2)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {!loading &&
          !error &&
          activeTab === "properties" &&
          filteredProperties.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => {
                setSelectedId(p.id);
                setActiveTab("home");
              }}
              style={[
                styles.card,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.propTitle, { color: palette.text }]}>{p.title}</Text>
              <Text style={[styles.propSub, { color: palette.muted }]}>
                {p.wilaya} — {p.commune} • {formatPricePerM2(p.price_dzd, p.area_m2)}
              </Text>
            </Pressable>
          ))}

        {!loading &&
          !error &&
          activeTab === "reports" &&
          reports.map((r) => {
            const url = resolveMobilePdfUrl(r.pdf_file);
            return (
              <View
                key={r.id}
                style={[
                  styles.card,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.propTitle, { color: palette.text }]}>
                  {r.reference_code}
                </Text>
                <Text style={[styles.propSub, { color: palette.muted }]}>
                  SHA-256: {r.sha256_hash?.slice(0, 18)}...
                </Text>
                {url ? (
                  <Pressable
                    onPress={() => Linking.openURL(url)}
                    style={[styles.pdfBtn, { marginTop: 8, backgroundColor: palette.accent }]}
                  >
                    <Text style={styles.pdfBtnText}>فتح PDF</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}

        {!loading && !error && activeTab === "more" && (
          <View
            style={[
              styles.card,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.propTitle, { color: palette.text }]}>
              الحساب والهوية البصرية
            </Text>
            <Text style={[styles.propSub, { color: palette.muted }]}>
              المستخدم: {session.user} • الدور: {session.role}
            </Text>
            <Pressable
              onPress={() => setDarkMode((d) => !d)}
              style={[styles.pdfBtn, { backgroundColor: palette.accent }]}
            >
              <Text style={styles.pdfBtnText}>
                {darkMode ? "التبديل إلى الورقي الدافئ" : "تفعيل Dark Sovereign Mode"}
              </Text>
            </Pressable>
            <Pressable
              onPress={onLogout}
              style={[
                styles.secondaryBtn,
                { borderColor: "#dc2626", backgroundColor: palette.rowBg },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: "#dc2626" }]}>
                تسجيل الخروج
              </Text>
            </Pressable>
            <Text style={[styles.propSub, { color: palette.muted }]}>API: {API_BASE}</Text>
          </View>
        )}
      </ScrollView>

      <View
        style={[
          styles.tabBar,
          { backgroundColor: palette.card, borderTopColor: palette.border },
        ]}
      >
        {[
          ["home", "الرئيسية"],
          ["compare", "مقارنة"],
          ["reports", "التقارير"],
          ["properties", "العقارات"],
          ["more", "المزيد"],
        ].map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setActiveTab(key)}
            style={{ alignItems: "center", paddingVertical: 6 }}
          >
            <Text
              style={{
                color: activeTab === key ? palette.accent : palette.muted,
                fontWeight: activeTab === key ? "800" : "500",
                fontSize: 12,
              }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [darkMode, setDarkMode] = useState(true);

  const palette = darkMode
    ? {
        bg: "#0b0914",
        card: "#151126",
        rowBg: "#1d1733",
        border: "#2f2554",
        text: "#f5f3ff",
        muted: "#a59ec4",
        accent: "#9b67cc",
        accentSoft: "#281b46",
        accentText: "#e9d5ff",
        gold: "#fbbf24",
      }
    : {
        bg: "#f4f1ea",
        card: "#fffdf9",
        rowBg: "#fcfaf5",
        border: "#e7e1d5",
        text: "#1f2937",
        muted: "#6b7280",
        accent: "#b45309",
        accentSoft: "#fef3c7",
        accentText: "#78350f",
        gold: "#d97706",
      };

  if (!session) {
    return (
      <LoginScreen
        palette={palette}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        onAuthenticated={(s) => setSession(s)}
      />
    );
  }

  return (
    <DashboardScreen
      session={session}
      onLogout={() => setSession(null)}
      palette={palette}
      darkMode={darkMode}
      setDarkMode={setDarkMode}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loginWrap: { flexGrow: 1, justifyContent: "center", padding: 18, gap: 14 },
  loginTopBar: { flexDirection: "row", justifyContent: "flex-start" },
  loginCard: { borderWidth: 1, borderRadius: 22, padding: 20, gap: 14 },
  logoOuter: {
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  logoInnerDiamond: {
    position: "absolute",
    borderWidth: 1.5,
    transform: [{ rotate: "45deg" }],
    borderRadius: 6,
  },
  logoGlyph: { fontWeight: "900" },
  brandName: { fontSize: 18, fontWeight: "900", letterSpacing: 1.5 },
  brandSub: { fontSize: 11.5 },
  roleRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" },
  roleChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  fieldLabel: { fontSize: 12, fontWeight: "700", textAlign: "right" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlign: "right",
  },
  passRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  eyeBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  loginFoot: { fontSize: 11, textAlign: "center" },
  header: { borderBottomWidth: 1, padding: 12, gap: 8 },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerBrand: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontSize: 16, fontWeight: "800" },
  meta: { fontSize: 11 },
  refreshBtn: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  refreshText: { fontSize: 12, fontWeight: "600" },
  searchInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    textAlign: "right",
  },
  content: { padding: 12, gap: 12, paddingBottom: 88 },
  errorText: { color: "#dc2626", textAlign: "right", fontWeight: "700" },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  stampRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  stamp: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stampText: { fontSize: 11, fontWeight: "800" },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  propTitle: { fontSize: 17, fontWeight: "800", textAlign: "right" },
  propSub: { fontSize: 12.5, textAlign: "right" },
  kpiRow: { flexDirection: "row", gap: 8 },
  kpiBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 2,
  },
  kpiLabel: { fontSize: 10.5, textAlign: "right" },
  kpiVal: { fontSize: 13, fontWeight: "800", textAlign: "right" },
  scoreBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  scoreCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreNum: { fontSize: 21, fontWeight: "800" },
  scoreDen: { fontSize: 10 },
  scoreLabel: { fontSize: 12, fontWeight: "700" },
  statusPill: {
    marginTop: 6,
    backgroundColor: "#ecfdf5",
    color: "#065f46",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
  },
  certBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  certRef: { fontSize: 12, fontWeight: "700", textAlign: "right" },
  certHash: { fontSize: 11, textAlign: "right" },
  timelineRow: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  timelineItem: { flex: 1, alignItems: "center", gap: 4 },
  timelineDot: { width: 10, height: 10, borderRadius: 5 },
  timelineText: { fontSize: 10, textAlign: "center", fontWeight: "600" },
  auditRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  auditTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  weightTag: { fontSize: 11, fontWeight: "800" },
  auditTitle: { fontSize: 13, fontWeight: "700", textAlign: "right" },
  auditSub: { fontSize: 11, textAlign: "right" },
  progressTrack: { height: 5, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  iconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  simHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  miniBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  simChips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  simChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  recItem: { fontSize: 12, textAlign: "right", lineHeight: 18 },
  pdfBtn: { padding: 13, borderRadius: 12, alignItems: "center" },
  pdfBtnText: { color: "#fff", fontWeight: "800", fontSize: 13.5 },
  secondaryBtn: {
    borderWidth: 1,
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  secondaryBtnText: { fontWeight: "700", fontSize: 13 },
  compareGrid: { flexDirection: "row", gap: 8 },
  compareCol: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  tabBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-around",
    paddingBottom: 10,
    paddingTop: 6,
  },
});
