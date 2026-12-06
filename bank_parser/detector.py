def detect_bank(text: str) -> str:
    """
    Detects the bank from the raw text extracted from the bank statement PDF.
    Inspects the statement header (top 2500 chars) first to prevent false positives
    from counterparty IFSC codes in UPI narrations.
    Returns: 'ICICI', 'Indian Bank', 'HDFC', 'SBI', 'Axis', 'Kotak', or 'UNSUPPORTED'
    """
    header_text = text[:2500].lower()
    text_lower = text.lower()

    # 1. Check Header Region (top 2500 chars) for official Bank Name & Account IFSC
    if "hdfc bank" in header_text or "hdfc0" in header_text:
        return "HDFC"

    if "icici bank" in header_text or "icic0" in header_text:
        return "ICICI"

    if "state bank of india" in header_text or "sbin0" in header_text:
        return "SBI"

    if "indian bank" in header_text or "idib0" in header_text:
        return "Indian Bank"

    if "axis bank" in header_text or "utib0" in header_text:
        return "Axis"

    if "kotak mahindra" in header_text or "kotak bank" in header_text or "kkbk0" in header_text:
        return "Kotak"

    # 2. Fallback to full text search (strictly full bank names)
    if "hdfc bank" in text_lower:
        return "HDFC"
    if "icici bank" in text_lower:
        return "ICICI"
    if "state bank of india" in text_lower:
        return "SBI"
    if "indian bank" in text_lower:
        return "Indian Bank"
    if "axis bank" in text_lower:
        return "Axis"
    if "kotak mahindra" in text_lower or "kotak bank" in text_lower:
        return "Kotak"

    return "UNSUPPORTED"
