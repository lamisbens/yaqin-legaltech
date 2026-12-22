import { useEffect, useState } from "react";

const API_BASE = "http://127.0.0.1:8000/api";

export default function App() {
  const [properties, setProperties] = useState([]);
  const [audits, setAudits] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const [propRes, auditRes, repRes] = await Promise.all([
          fetch(`${API_BASE}/properties/`),
          fetch(`${API_BASE}/audits/`),
          fetch(`${API_BASE}/reports/`),
        ]);
        if (!propRes.ok || !auditRes.ok || !repRes.ok) {
          throw new Error("API response error");
        }
        const [propData, auditData, repData] = await Promise.all([
          propRes.json(),
          auditRes.json(),
          repRes.json(),
        ]);
        setProperties(Array.isArray(propData) ? propData : propData.results || []);
        setAudits(Array.isArray(auditData) ? auditData : auditData.results || []);
        setReports(Array.isArray(repData) ? repData : repData.results || []);
      } catch (err) {
        setError("تعذر الاتصال بـ Django API (تأكدي من runserver و CORS).");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const auditByProperty = Object.fromEntries(
    audits.map((a) => [a.property, a])
  );
  const reportByAudit = Object.fromEntries(
    reports.map((r) => [r.audit, r])
  );

  return (
    <div style={{ maxWidth: 1040, margin: "2rem auto", padding: "0 1rem", fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ margin: 0 }}>Yaqin — LegalTech Audit</h1>
          <p style={{ margin: "0.25rem 0 0", color: "#555" }}>
            لوحة تدقيق الامتثال العقاري والتقارير الموثقة بـ QR
          </p>
        </div>
        <span style={{ fontSize: 13, color: "#666" }}>
          العقارات: {properties.length} | التقارير: {reports.length}
        </span>
      </header>

      {loading && <p>جاري تحميل البيانات...</p>}
      {error && <p style={{ color: "#b91c1c" }}>{error}</p>}

      {!loading && !error && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "1rem" }}>
          {properties.map((prop) => {
            const audit = auditByProperty[prop.id];
            const report = audit ? reportByAudit[audit.id] : null;
            const pdfUrl = report?.pdf_file
              ? report.pdf_file.startsWith("http")
                ? report.pdf_file
                : `http://127.0.0.1:8000${report.pdf_file}`
              : null;

            return (
              <article
                key={prop.id}
                style={{
                  border: "1px solid #ddd",
                  borderRadius: 12,
                  padding: "1rem",
                  background: "#fff",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong>{prop.title}</strong>
                  <span style={{ fontSize: 12, padding: "2px 8px", borderRadius: 999, background: "#eef2ff" }}>
                    {prop.verification_status}
                  </span>
                </div>
                <p style={{ margin: "0.5rem 0", fontSize: 14, color: "#444" }}>
                  {prop.wilaya} — {prop.commune} • {prop.area_m2} m²
                </p>
                {audit && (
                  <p style={{ margin: "0.5rem 0", fontSize: 14 }}>
                    نسبة الامتثال: <strong>{audit.compliance_score}%</strong> ({audit.risk_level})
                  </p>
                )}
                {report && (
                  <div style={{ marginTop: "0.75rem", fontSize: 13 }}>
                    <div>المرجع: <code>{report.reference_code}</code></div>
                    {pdfUrl && (
                      <a
                        href={pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: "inline-block", marginTop: "0.5rem", color: "#2563eb" }}
                      >
                        فتح تقرير PDF (QR)
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}