import uuid
from django.db import models
from properties.models import Property


class LegalAudit(models.Model):
    RISK_LEVELS = [
        ("LOW", "منخفض (آمن)"),
        ("MEDIUM", "متوسط (تحفظات)"),
        ("HIGH", "مرتفع (خطر نزاع)"),
    ]

    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="audits")
    has_published_deed = models.BooleanField(default=False)         # الإشهار العقاري
    has_land_registry = models.BooleanField(default=False)          # الدفتر العقاري
    no_mortgages = models.BooleanField(default=False)               # خلو من الرهون / شهادة سلبية
    clear_indivision = models.BooleanField(default=False)           # خلو من نزاع الشيوع / الإرث
    urbanism_compliant = models.BooleanField(default=False)         # رخصة البناء / شهادة المطابقة
    no_active_disputes = models.BooleanField(default=False)         # لا توجد منازعات قضائية

    document_file = models.FileField(upload_to="audit_docs/", blank=True, null=True)
    compliance_score = models.PositiveSmallIntegerField(default=0)
    risk_level = models.CharField(max_length=10, choices=RISK_LEVELS, default="MEDIUM")
    recommendations = models.TextField(blank=True)
    verified_by_jurist = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class AuditReport(models.Model):
    audit = models.OneToOneField(LegalAudit, on_delete=models.CASCADE, related_name="report")
    reference_code = models.CharField(max_length=40, unique=True)
    verification_token = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    sha256_hash = models.CharField(max_length=64)
    pdf_file = models.FileField(upload_to="audit_reports/", blank=True, null=True)
    issued_at = models.DateTimeField(auto_now_add=True)