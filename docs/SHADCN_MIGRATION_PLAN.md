# shadcn/ui Migration Plan

## Overview

Migrate Mission Control from custom Tailwind components to shadcn/ui for:
- Consistent, accessible components out of the box
- Better dark mode support
- Reduced custom CSS maintenance
- Professional look and feel

## Current State

- **Framework:** React 18 + Vite
- **Styling:** Tailwind CSS v4
- **Icons:** lucide-react (already shadcn compatible)
- **Components:** 15+ custom components

## Phase 1: Setup (1-2 hours)

### 1.1 Install shadcn/ui CLI
```bash
bunx shadcn@latest init
```

### 1.2 Configure for Tailwind v4
- shadcn uses Tailwind v3 by default
- May need to adjust for v4 compatibility or downgrade to v3

### 1.3 Set up paths
```json
// components.json
{
  "style": "default",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "tailwind.config.js",
    "css": "src/index.css",
    "baseColor": "slate",
    "cssVariables": true
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils"
  }
}
```

### 1.4 Install base dependencies
```bash
bun add class-variance-authority clsx tailwind-merge
bun add @radix-ui/react-slot
```

## Phase 2: Core Components (2-3 hours)

### 2.1 Add shadcn components needed
```bash
bunx shadcn@latest add button
bunx shadcn@latest add input
bunx shadcn@latest add textarea
bunx shadcn@latest add select
bunx shadcn@latest add dialog
bunx shadcn@latest add dropdown-menu
bunx shadcn@latest add badge
bunx shadcn@latest add card
bunx shadcn@latest add avatar
bunx shadcn@latest add skeleton
bunx shadcn@latest add separator
bunx shadcn@latest add scroll-area
bunx shadcn@latest add toast
bunx shadcn@latest add tabs
bunx shadcn@latest add tooltip
```

### 2.2 Component mapping

| Current Component | shadcn Replacement |
|-------------------|-------------------|
| Custom buttons (.btn-primary, etc.) | `<Button variant="default/destructive/outline">` |
| Custom inputs (.input) | `<Input>` |
| Custom modals | `<Dialog>` |
| Custom dropdowns | `<DropdownMenu>` |
| Custom cards | `<Card>` |
| Custom badges | `<Badge>` |
| LoadingStates/Skeleton | `<Skeleton>` |
| UserMenu dropdown | `<DropdownMenu>` |

## Phase 3: Migrate Components (4-6 hours)

### 3.1 Priority order (by usage frequency)

1. **CreateTaskModal.tsx** → Dialog + Form components
2. **TaskDetail.tsx** → Dialog + Card
3. **AgentDetailModal.tsx** → Dialog + Card
4. **UserMenu.tsx** → DropdownMenu + Avatar
5. **MissionQueue.tsx** → Card + Badge
6. **TaskCard.tsx** → Card + Badge
7. **AgentsSidebar.tsx** → ScrollArea + Avatar + Badge
8. **LiveFeed.tsx** → ScrollArea + Card
9. **LoadingStates.tsx** → Skeleton

### 3.2 Example migration: CreateTaskModal

**Before:**
```tsx
<div className="fixed inset-0 bg-black/50 flex items-center justify-center">
  <div className="bg-white rounded-lg p-6 max-w-lg w-full">
    <h2>Create Task</h2>
    <input className="input" />
    <button className="btn-primary">Create</button>
  </div>
</div>
```

**After:**
```tsx
<Dialog open={isOpen} onOpenChange={onClose}>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Create Task</DialogTitle>
    </DialogHeader>
    <Input placeholder="Task title" />
    <Button>Create</Button>
  </DialogContent>
</Dialog>
```

## Phase 4: Styling & Theming (2-3 hours)

### 4.1 Update CSS variables
- Map current `--color-*` variables to shadcn's system
- Preserve dark mode support

### 4.2 CSS variable mapping
```css
/* Current → shadcn */
--color-bg-main → --background
--color-bg-card → --card
--color-text-primary → --foreground
--color-text-secondary → --muted-foreground
--color-border → --border
--color-status-working → --success (custom)
--color-status-blocked → --destructive
```

### 4.3 Custom theme colors
```css
@layer base {
  :root {
    --success: 142 76% 36%;
    --success-foreground: 0 0% 100%;
    --warning: 38 92% 50%;
    --warning-foreground: 0 0% 100%;
  }
}
```

## Phase 5: Testing & Polish (2-3 hours)

### 5.1 Visual regression testing
- Screenshot before/after for each page
- Verify dark mode works
- Check mobile responsiveness

### 5.2 Accessibility audit
- Run Lighthouse accessibility check
- Test keyboard navigation
- Verify ARIA labels preserved

### 5.3 Update tests
- Update component tests for new structure
- Fix any broken selectors

## Phase 6: Cleanup (1 hour)

### 6.1 Remove unused CSS
- Delete old `.btn-*` classes
- Delete old `.input` class
- Clean up unused variables

### 6.2 Update documentation
- Update CONTRIBUTING.md with component usage
- Document theming approach

## Files to Modify

### Components (15 files)
- [ ] src/components/CreateTaskModal.tsx
- [ ] src/components/TaskDetail.tsx
- [ ] src/components/AgentDetailModal.tsx
- [ ] src/components/UserMenu.tsx
- [ ] src/components/MissionQueue.tsx
- [ ] src/components/TaskCard.tsx
- [ ] src/components/AgentsSidebar.tsx
- [ ] src/components/LiveFeed.tsx
- [ ] src/components/LoadingStates.tsx
- [ ] src/components/MobileNav.tsx
- [ ] src/components/Breadcrumbs.tsx
- [ ] src/components/ErrorBoundary.tsx
- [ ] src/components/AuthWrapper.tsx

### Pages (6 files)
- [ ] src/pages/DashboardPage.tsx
- [ ] src/pages/LoginPage.tsx
- [ ] src/pages/SettingsPage.tsx
- [ ] src/pages/admin/AdminUsers.tsx
- [ ] src/pages/admin/AdminAgents.tsx
- [ ] src/pages/admin/AdminConfig.tsx
- [ ] src/pages/admin/AdminAuditLog.tsx

### Styles (2 files)
- [ ] src/index.css
- [ ] tailwind.config.js (if needed)

## Estimated Time

| Phase | Time |
|-------|------|
| Setup | 1-2 hours |
| Core Components | 2-3 hours |
| Migrate Components | 4-6 hours |
| Styling & Theming | 2-3 hours |
| Testing & Polish | 2-3 hours |
| Cleanup | 1 hour |
| **Total** | **12-18 hours** |

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Tailwind v4 incompatibility | Downgrade to v3 if needed |
| Breaking existing tests | Update selectors incrementally |
| Visual regressions | Screenshot comparison before/after |
| Dark mode issues | Test both themes thoroughly |

## Success Criteria

- [ ] All components use shadcn/ui
- [ ] Dark mode works correctly
- [ ] No visual regressions
- [ ] All tests pass
- [ ] Lighthouse accessibility score ≥ 90
- [ ] Mobile responsive on all breakpoints

## Notes

- Keep shadcn components in `src/components/ui/`
- Custom Mission Control components stay in `src/components/`
- Use `cn()` utility for class merging
- Prefer composition over customization
