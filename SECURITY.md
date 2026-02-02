# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in Mission Control, please report it responsibly.

### How to Report

**DO NOT** open a public GitHub issue for security vulnerabilities.

Instead, please email: **security@mission-control.dev**

Include:
- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)

### Response Timeline

- **24 hours**: Initial acknowledgment
- **72 hours**: Preliminary assessment
- **7 days**: Detailed response with timeline
- **30-90 days**: Fix deployed (depending on severity)

### Disclosure Policy

- We follow responsible disclosure practices
- You will be credited in the security advisory (unless you prefer anonymity)
- Please give us reasonable time to fix issues before public disclosure

---

## Security Measures

### Authentication

| Feature | Implementation |
|---------|----------------|
| Password Hashing | bcrypt (cost factor 12) |
| Token Generation | `crypto.getRandomValues()` |
| Access Token Expiry | 15 minutes |
| Refresh Token Expiry | 7 days |
| Session Invalidation | On logout/password change |

### Authorization

| Feature | Implementation |
|---------|----------------|
| Role-Based Access | Admin, Member, Viewer |
| Permission Checks | Server-side validation |
| Resource Ownership | Verified per operation |

### Input Validation

| Feature | Implementation |
|---------|----------------|
| Schema Validation | Zod schemas |
| XSS Prevention | HTML escaping, content sanitization |
| URL Validation | Protocol allowlist |
| Length Limits | Enforced per field |

### Rate Limiting

| Endpoint | Limit | Window |
|----------|-------|--------|
| Login | 5 attempts | 15 minutes |
| Registration | 3 attempts | 1 hour |
| Task Creation | 30 requests | 1 minute |
| Message Creation | 60 requests | 1 minute |

### Audit Logging

All security-relevant events are logged:
- Authentication attempts (success/failure)
- Permission denied events
- User role changes
- Configuration changes
- Session management

---

## Secure Defaults

### Password Requirements

- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- Special characters recommended

### Session Security

- Tokens are cryptographically random (256-bit)
- Sessions are tied to device info
- Refresh tokens can be revoked
- "Logout all devices" functionality

### Data Protection

- All data transmitted over HTTPS
- Passwords never stored in plaintext
- Sensitive data not logged
- PII handled according to privacy policy

---

## Security Headers

When deployed with proper configuration:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

---

## Known Limitations

### Current

- No 2FA/MFA support (planned)
- No IP-based blocking (planned)
- No OAuth providers yet (planned)

### Mitigations

- Rate limiting protects against brute force
- Audit logging enables detection
- Session management allows quick response

---

## Security Updates

We recommend:

1. **Keep dependencies updated**
   ```bash
   bun update
   bun audit
   ```

2. **Monitor security advisories**
   - Subscribe to GitHub security alerts
   - Watch for Convex security updates

3. **Review audit logs regularly**
   - Check for unusual login patterns
   - Monitor permission denied events

---

## Incident Response

### If You Suspect a Breach

1. **Immediately**:
   - Revoke affected sessions
   - Enable maintenance mode if needed
   - Notify security team

2. **Investigation**:
   - Review audit logs
   - Identify affected users
   - Determine scope

3. **Response**:
   - Patch vulnerability
   - Reset affected credentials
   - Notify affected users

4. **Post-Incident**:
   - Document lessons learned
   - Update security measures
   - Conduct security review

---

## Security Contacts

- **Security Team**: security@mission-control.dev
- **Bug Bounty**: Not currently offered
- **PGP Key**: Available on request

---

## Compliance

Mission Control aims to follow security best practices. For specific compliance requirements (SOC 2, HIPAA, GDPR), please contact us for enterprise options.

---

*Last Updated: February 2026*
