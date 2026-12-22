def calculate_compliance_score(audit) -> tuple[int, str, list[str]]:
    score = 0
    recs = []

    if audit.has_published_deed:
        score += 25
    else:
        recs.append("إتمام الإشهار العقاري لدى المحافظة العقارية.")

    if audit.has_land_registry:
        score += 20
    else:
        recs.append("استخراج الدفتر العقاري أو التحقق من مسار المسح.")

    if audit.no_mortgages:
        score += 20
    else:
        recs.append("طلب شهادة سلبية حديثة للتحقق من الرهون والحجوزات.")

    if audit.clear_indivision:
        score += 15
    else:
        recs.append("تصفية وضعية الشيوع / الفريضة أو توثيق وكالة خاصة.")

    if audit.urbanism_compliant:
        score += 10
    else:
        recs.append("التحقق من رخصة البناء وشهادة المطابقة مع المصالح التقنية.")

    if audit.no_active_disputes:
        score += 10
    else:
        recs.append("مراجعة السجل القضائي لتأكيد غياب دعاوى أو حجوزات.")

    if score >= 80:
        risk = "LOW"
    elif score >= 50:
        risk = "MEDIUM"
    else:
        risk = "HIGH"

    return score, risk, recs