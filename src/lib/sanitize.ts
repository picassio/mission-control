/**
 * Input sanitization utilities to prevent XSS attacks.
 */

/**
 * HTML entity map for escaping
 */
const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '/': '&#x2F;',
  '`': '&#x60;',
  '=': '&#x3D;',
};

/**
 * Escape HTML special characters to prevent XSS.
 */
export function escapeHtml(str: string): string {
  if (!str) return '';
  return String(str).replace(/[&<>"'`=/]/g, (char) => HTML_ENTITIES[char] || char);
}

/**
 * Strip all HTML tags from a string.
 */
export function stripHtml(str: string): string {
  if (!str) return '';
  return String(str)
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

/**
 * Sanitize content - escape HTML but preserve safe formatting.
 */
export function sanitizeContent(str: string): string {
  if (!str) return '';
  
  // First escape all HTML
  let result = escapeHtml(str);
  
  // Optionally convert newlines to <br> for display
  result = result.replace(/\n/g, '<br>');
  
  return result;
}

/**
 * Validate and sanitize a URL.
 * Returns empty string if URL is not safe.
 */
export function sanitizeUrl(url: string): string {
  if (!url) return '';
  
  // Decode HTML entities first
  let decoded = url
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  
  // Remove whitespace and control characters
  // eslint-disable-next-line no-control-regex
  decoded = decoded.replace(/[\s\x00-\x1f]/g, '').trim();
  
  // Block dangerous protocols
  const dangerousProtocols = [
    'javascript:',
    'data:',
    'vbscript:',
    'file:',
  ];
  
  const lowerUrl = decoded.toLowerCase();
  for (const protocol of dangerousProtocols) {
    if (lowerUrl.startsWith(protocol)) {
      return '';
    }
  }
  
  // Allow only http, https, mailto, tel
  const allowedProtocols = ['http://', 'https://', 'mailto:', 'tel:'];
  const hasAllowedProtocol = allowedProtocols.some(p => lowerUrl.startsWith(p));
  
  // If no protocol, assume relative URL (which is safe)
  if (!hasAllowedProtocol && !decoded.includes(':')) {
    return decoded;
  }
  
  // Only return if it has an allowed protocol
  if (hasAllowedProtocol) {
    return decoded;
  }
  
  return '';
}

/**
 * Sanitize a filename for safe storage.
 */
export function sanitizeFilename(filename: string): string {
  if (!filename) return '';
  
  return String(filename)
    // Remove path separators
    .replace(/[/\\]/g, '')
    // Remove null bytes
    .replace(/\0/g, '')
    // Remove other dangerous characters
    .replace(/[<>:"|?*]/g, '')
    // Limit length
    .slice(0, 255)
    .trim();
}

/**
 * Sanitize user input for database storage.
 * Trims, limits length, and removes control characters.
 */
export function sanitizeInput(str: string, maxLength = 10000): string {
  if (!str) return '';
  
  return String(str)
    // Remove control characters except newline and tab
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Trim whitespace
    .trim()
    // Limit length
    .slice(0, maxLength);
}
