from django.core.management.base import BaseCommand
from django.test import RequestFactory
from django.utils import timezone
from audits.models import AuditReport, LegalAudit
from audits.pdf_generator import generate_audit_pdf
from audits.services import calculate_compliance_score
from properties.models import Property


SAMPLE_DATA = [
    {
        "title": "Appartement F4 - Boulevard du 28 Janvier",
        "property_type": "APARTMENT",
        "wilaya": "Annaba",
        "commune": "Annaba",
        "area_m2": 115,
        "cadastral_section": "Sec-04",
        "parcel_number": "112",
        "price_dzd": 14500000,
        "owner_name": "Djamel Bensizerara",
        "audit": {
            "has_published_deed": True,
            "has_land_registry": True,
            "no_mortgages": True,
            "clear_indivision": True,
            "urbanism_compliant": True,
            "no_active_disputes": True,
            "verified_by_jurist": True,
        },
    },
    {
        "title": "Terrain constructible - Ali Mendjeli",
        "property_type": "LAND",
        "wilaya": "Constantine",
        "commune": "El Khroub",
        "area_m2": 420,
        "cadastral_section": "Sec-19",
        "parcel_number": "88",
        "price_dzd": 22000000,
        "owner_name": "Karim Mansouri",
        "audit": {
            "has_published_deed": True,
            "has_land_registry": False,
            "no_mortgages": True,
            "clear_indivision": False,
            "urbanism_compliant": True,
            "no_active_disputes": True,
            "verified_by_jurist": False,
        },
    },
    {
        "title": "Villa R+1 - Quartier Haï Benhamouda",
        "property_type": "VILLA",
        "wilaya": "Sidi Bel Abbès",
        "commune": "Sidi Bel Abbès",
        "area_m2": 260,
        "cadastral_section": "Sec-07",
        "parcel_number": "305",
        "price_dzd": 31000000,
        "owner_name": "Nadia Benali",
        "audit": {
            "has_published_deed": False,
            "has_land_registry": False,
            "no_mortgages": False,
            "clear_indivision": False,
            "urbanism_compliant": False,
            "no_active_disputes": True,
            "verified_by_jurist": False,
        },
    },
]


class Command(BaseCommand):
    help = "Seed sample Algerian properties, legal audits, and QR PDF reports for Yaqin"

    def handle(self, *args, **options):
        factory = RequestFactory()
        request = factory.get("/")
        request.META["HTTP_HOST"] = "127.0.0.1:8000"

        for item in SAMPLE_DATA:
            prop, _ = Property.objects.get_or_create(
                title=item["title"],
                defaults={
                    "property_type": item["property_type"],
                    "wilaya": item["wilaya"],
                    "commune": item["commune"],
                    "area_m2": item["area_m2"],
                    "cadastral_section": item["cadastral_section"],
                    "parcel_number": item["parcel_number"],
                    "price_dzd": item["price_dzd"],
                    "owner_name": item["owner_name"],
                },
            )

            audit, _ = LegalAudit.objects.get_or_create(
                property=prop,
                defaults=item["audit"],
            )

            score, risk, recs = calculate_compliance_score(audit)
            audit.compliance_score = score
            audit.risk_level = risk
            audit.recommendations = "\n".join(recs)
            audit.save()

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
            verify_url = request.build_absolute_uri(f"/api/verify/{report.verification_token}/")
            generate_audit_pdf(audit, report, verify_url)

        self.stdout.write(self.style.SUCCESS("Yaqin seed data created successfully."))