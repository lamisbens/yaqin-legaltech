import hashlib
import io
import qrcode
from django.core.files.base import ContentFile
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


def generate_audit_pdf(audit, report, verify_url: str):
    payload = f"{report.reference_code}|{audit.property_id}|{audit.compliance_score}|{report.verification_token}"
    report.sha256_hash = hashlib.sha256(payload.encode("utf-8")).hexdigest()

    qr_img = qrcode.make(verify_url)
    qr_buffer = io.BytesIO()
    qr_img.save(qr_buffer, format="PNG")
    qr_buffer.seek(0)

    pdf_buffer = io.BytesIO()
    c = canvas.Canvas(pdf_buffer, pagesize=A4)
    width, height = A4

    c.setFont("Helvetica-Bold", 18)
    c.drawString(50, height - 60, "YAQIN - Certificat de Due Diligence Juridique")

    c.setFont("Helvetica", 11)
    c.drawString(50, height - 95, f"Reference: {report.reference_code}")
    c.drawString(50, height - 115, f"Bien: {audit.property.title} ({audit.property.wilaya})")
    c.drawString(50, height - 135, f"Score de conformite: {audit.compliance_score}/100")
    c.drawString(50, height - 155, f"Niveau de risque: {audit.risk_level}")
    c.drawString(50, height - 175, f"SHA-256: {report.sha256_hash[:24]}...")

    qr_reader = ImageReader(qr_buffer)
    c.drawImage(qr_reader, width - 170, height - 220, width=110, height=110)

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, height - 260, "Recommandations / Points de vigilance:")
    c.setFont("Helvetica", 10)
    y = height - 282
    lines = [line.strip() for line in (audit.recommendations or "").splitlines() if line.strip()]
    for line in lines[:10]:
        c.drawString(50, y, f"- {line[:95]}")
        y -= 18

    c.showPage()
    c.save()
    pdf_buffer.seek(0)

    filename = f"{report.reference_code}.pdf"
    report.pdf_file.save(filename, ContentFile(pdf_buffer.read()), save=False)
    report.save()