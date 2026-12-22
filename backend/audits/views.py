from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import AuditReport, LegalAudit
from .pdf_generator import generate_audit_pdf
from .serializers import AuditReportSerializer, LegalAuditSerializer
from .services import calculate_compliance_score


class LegalAuditViewSet(viewsets.ModelViewSet):
    queryset = LegalAudit.objects.select_related("property").all().order_by("-created_at")
    serializer_class = LegalAuditSerializer

    def perform_create(self, serializer):
        audit = serializer.save()
        self._apply_scoring_and_report(audit, self.request)

    def perform_update(self, serializer):
        audit = serializer.save()
        self._apply_scoring_and_report(audit, self.request)

    def _apply_scoring_and_report(self, audit, request):
        score, risk, recs = calculate_compliance_score(audit)
        audit.compliance_score = score
        audit.risk_level = risk
        audit.recommendations = "\n".join(recs)
        audit.save()

        prop = audit.property
        if score >= 80 and audit.verified_by_jurist:
            prop.verification_status = "VERIFIED"
        elif score >= 50:
            prop.verification_status = "WARNING"
        else:
            prop.verification_status = "HIGH_RISK"
        prop.save()

        ref = f"AUD-{timezone.now().year}-DZ-{audit.id:05d}"
        report, _ = AuditReport.objects.get_or_create(
            audit=audit,
            defaults={"reference_code": ref, "sha256_hash": ""},
        )
        verify_url = request.build_absolute_uri(f"/api/audits/verify/{report.verification_token}/")
        generate_audit_pdf(audit, report, verify_url)

    @action(detail=True, methods=["post"])
    def verify_jurist(self, request, pk=None):
        audit = self.get_object()
        audit.verified_by_jurist = True
        audit.save()
        self._apply_scoring_and_report(audit, request)
        return Response(LegalAuditSerializer(audit).data, status=status.HTTP_200_OK)


class AuditReportViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditReport.objects.select_related("audit", "audit__property").all()
    serializer_class = AuditReportSerializer

    @action(detail=False, methods=["get"], url_path=r"verify/(?P<token>[^/.]+)")
    def verify_token(self, request, token=None):
        report = AuditReport.objects.filter(verification_token=token).select_related("audit", "audit__property").first()
        if not report:
            return Response({"valid": False, "detail": "Rapport introuvable"}, status=status.HTTP_404_NOT_FOUND)
        return Response({
            "valid": True,
            "reference_code": report.reference_code,
            "sha256_hash": report.sha256_hash,
            "issued_at": report.issued_at,
            "property": report.audit.property.title,
            "wilaya": report.audit.property.wilaya,
            "compliance_score": report.audit.compliance_score,
            "risk_level": report.audit.risk_level,
            "verified_by_jurist": report.audit.verified_by_jurist,
        })