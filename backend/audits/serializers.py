from rest_framework import serializers
from .models import LegalAudit, AuditReport


class AuditReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditReport
        fields = "__all__"


class LegalAuditSerializer(serializers.ModelSerializer):
    report = AuditReportSerializer(read_only=True)

    class Meta:
        model = LegalAudit
        fields = "__all__"
        read_only_fields = ("compliance_score", "risk_level", "recommendations", "created_at")
