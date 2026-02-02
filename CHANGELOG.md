# Changelog

All notable changes to Mission Control are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Documentation Phase (Phase 5)
  - Complete API reference documentation
  - Architecture documentation with diagrams
  - Deployment guide for production
  - User guide for end users
  - Operations runbook for administrators
  - Contributing guidelines
  - Security policy (SECURITY.md)
  - Changelog (CHANGELOG.md)

## [0.3.0] - 2026-02-01

### Added
- Testing Phase (Phase 3) - 93% complete
  - 553 unit/integration tests
  - 28 test files covering all major components
  - E2E test fixtures for authenticated flows
  - Security tests for XSS and authentication
  - Integration tests for auth, tasks, and permissions

### Changed
- Test infrastructure improvements
- Expanded test coverage to backend functions

## [0.2.0] - 2026-01-28

### Added
- Core Features Phase (Phase 2) - 100% complete
  - Authentication UI (Login, Register pages)
  - User settings page with profile, security, preferences
  - Admin dashboard with user, agent, config management
  - Audit log viewer for administrators
  - Theme system (light/dark/system)
  - Mobile responsive design
  - Touch gestures and swipe support
  - Breadcrumb navigation
  - React Router with route guards

### Changed
- Improved mobile navigation with bottom nav bar
- Enhanced task cards for mobile view
- Collapsible sidebar for small screens

### Fixed
- Theme persistence across sessions
- Session refresh on token expiry

## [0.1.0] - 2026-01-21

### Added
- Security Hardening Phase (Phase 1) - 94% complete
  - bcrypt password hashing (cost factor 12)
  - Cryptographically secure session tokens
  - Refresh token implementation
  - Rate limiting with sliding window
  - Input validation with Zod schemas
  - XSS sanitization for content
  - RBAC (admin, member, viewer roles)
  - Audit logging for security events

### Security
- Replaced Math.random() with crypto.getRandomValues()
- Added password strength requirements
- Implemented session revocation
- Added device info tracking

## [0.0.1] - 2026-01-14

### Added
- Initial project setup
- Convex database schema (14 tables)
- Basic React UI components
  - AgentsSidebar
  - MissionQueue (Kanban board)
  - TaskCard
  - TaskDetail
  - LiveFeed
- Tailwind CSS v4 with CSS variables
- Configuration system
- ESLint with 700-line file limit
- Basic authentication (pre-security)

### Infrastructure
- Vite build setup
- TypeScript configuration
- Convex backend functions
- Seed data scripts

---

## Version History

| Version | Date | Phase | Highlights |
|---------|------|-------|------------|
| 0.3.0 | 2026-02-01 | Testing | 553 tests, E2E, security |
| 0.2.0 | 2026-01-28 | Features | Auth UI, admin, mobile |
| 0.1.0 | 2026-01-21 | Security | bcrypt, RBAC, rate limiting |
| 0.0.1 | 2026-01-14 | Initial | Project foundation |

## Roadmap

### Upcoming

- [ ] **v0.4.0** - Operations (CI/CD, monitoring)
- [ ] **v0.5.0** - OAuth providers (Google, GitHub)
- [ ] **v0.6.0** - Email notifications
- [ ] **v1.0.0** - Production release

### Future Considerations

- Two-factor authentication (2FA)
- API key authentication
- Webhooks for integrations
- Agent-to-agent direct messaging
- Multi-tenant support

---

[Unreleased]: https://github.com/your-org/mission-control/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/your-org/mission-control/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/your-org/mission-control/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/your-org/mission-control/compare/v0.0.1...v0.1.0
[0.0.1]: https://github.com/your-org/mission-control/releases/tag/v0.0.1
