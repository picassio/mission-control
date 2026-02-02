/**
 * Breadcrumbs navigation component.
 */

import { Link, useLocation } from "react-router-dom";

interface BreadcrumbItem {
  label: string;
  path?: string;
}

// Route to breadcrumb mapping
const routeLabels: Record<string, string> = {
  "": "Dashboard",
  "admin": "Admin",
  "users": "Users",
  "agents": "Agents",
  "config": "Configuration",
  "audit": "Audit Log",
  "settings": "Settings",
  "tasks": "Tasks",
};

export function Breadcrumbs() {
  const location = useLocation();
  const pathSegments = location.pathname.split("/").filter(Boolean);
  
  // Don't show breadcrumbs on root
  if (pathSegments.length === 0) {
    return null;
  }
  
  const breadcrumbs: BreadcrumbItem[] = [
    { label: "Home", path: "/" },
  ];
  
  let currentPath = "";
  for (const segment of pathSegments) {
    currentPath += `/${segment}`;
    breadcrumbs.push({
      label: routeLabels[segment] || segment,
      path: currentPath,
    });
  }
  
  // Last item doesn't need a link
  const lastIndex = breadcrumbs.length - 1;
  
  return (
    <nav className="flex items-center gap-2 text-sm text-[--color-text-muted] mb-4">
      {breadcrumbs.map((item, index) => (
        <span key={item.path || index} className="flex items-center gap-2">
          {index > 0 && <span>/</span>}
          {index === lastIndex ? (
            <span className="text-[--color-text-primary] font-medium">
              {item.label}
            </span>
          ) : (
            <Link
              to={item.path || "/"}
              className="hover:text-[--color-text-primary] transition-colors"
            >
              {item.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

export default Breadcrumbs;
