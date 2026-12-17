/**
 * Scrubs common PII patterns (emails, phone numbers, credit card / SSN-like
 * sequences) before sending CRM context to external AI providers.
 */
export function redactSensitiveText(input: string): string {
  return input
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(
      /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/g,
      "[REDACTED_PHONE]"
    )
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, "[REDACTED_NUMBER]");
}
