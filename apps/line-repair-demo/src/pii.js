/**
 * Mask personal identifiable information (PII) from Thai repair messages
 * before sending the text to external LLM APIs.
 */
export function maskPII(text) {
  if (typeof text !== "string") return "";

  let masked = text;

  // Thai 13-digit citizen ID (with or without dashes/spaces)
  masked = masked.replace(/\b\d{1}[-\s]?\d{4}[-\s]?\d{5}[-\s]?\d{2}[-\s]?\d{1}\b/g, "[REDACTED_ID]");

  // Thai mobile/landline phone numbers (e.g., 081-234-5678, 0812345678, 02-123-4567)
  masked = masked.replace(/\b0\d{1,2}[-\s]?\d{3}[-\s]?\d{3,4}\b/g, "[REDACTED_PHONE]");

  // Email addresses
  masked = masked.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]");

  return masked.trim();
}
