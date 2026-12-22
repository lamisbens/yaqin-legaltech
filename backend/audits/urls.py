from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import LegalAuditViewSet, AuditReportViewSet

router = DefaultRouter()
router.register(r"audits", LegalAuditViewSet, basename="audit")
router.register(r"reports", AuditReportViewSet, basename="report")

urlpatterns = [
    path("", include(router.urls)),
]
