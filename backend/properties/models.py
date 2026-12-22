from django.db import models


class Property(models.Model):
    PROPERTY_TYPES = [
        ("APARTMENT", "شقة"),
        ("VILLA", "فيلا"),
        ("LAND_BUILD", "أرض صالحة للبناء"),
        ("COMMERCIAL", "محل / عقار تجاري"),
        ("AGRICULTURAL", "أرض فلاحية"),
    ]

    STATUS_CHOICES = [
        ("PENDING", "قيد التدقيق"),
        ("VERIFIED", "موثّق قانونياً"),
        ("WARNING", "تحفظات / تسوية"),
        ("HIGH_RISK", "مخاطر عالية"),
    ]

    title = models.CharField(max_length=255)
    property_type = models.CharField(max_length=30, choices=PROPERTY_TYPES)
    wilaya = models.CharField(max_length=100)
    commune = models.CharField(max_length=100)
    area_m2 = models.DecimalField(max_digits=10, decimal_places=2)
    cadastral_section = models.CharField(max_length=50, blank=True)
    parcel_number = models.CharField(max_length=50, blank=True)
    price_dzd = models.DecimalField(max_digits=15, decimal_places=2, null=True, blank=True)
    owner_name = models.CharField(max_length=255)
    verification_status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="PENDING")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} - {self.wilaya}"