/**
 * Admin Users Page - TimeFlow-inspired user management
 *
 * Features:
 * - User list with avatars
 * - Role badges
 * - Search and filter
 * - Empty state
 */

import { useState, useEffect, useCallback } from "react";
import {
  Users,
  Search,
  RefreshCw,
  Shield,
  User,
  Mail,
  Calendar,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { AdminLayout } from "./AdminLayout";
import { supabase } from "../../lib/supabase";
import { formatRelativeTime } from "../../lib/formatters";

interface UserData {
  id: string;
  email: string;
  name: string | null;
  role: string;
  created_at: string;
  last_sign_in_at: string | null;
}

export function AdminUsers() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("users")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error("Failed to load users:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Filter users by search
  const filteredUsers = users.filter(
    (user) =>
      searchQuery === "" ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.name?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <AdminLayout
      title="Users"
      description="Manage user accounts and permissions"
      icon={<Users className="w-6 h-6 text-accent-500" />}
      actions={
        <button
          onClick={loadUsers}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 bg-base-800 hover:bg-base-700 border border-base-700 rounded-lg text-sm text-base-300 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Search */}
        <div className="bg-base-900 rounded-xl border border-base-800 p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-base-500" />
            <input
              type="search"
              placeholder="Search users by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-base-800 border border-base-700 rounded-lg text-sm text-base-200 placeholder-base-500 focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
            />
          </div>
        </div>

        {/* User List */}
        <div className="bg-base-900 rounded-xl border border-base-800 overflow-hidden">
          {loading ? (
            <UsersSkeleton />
          ) : filteredUsers.length === 0 ? (
            <EmptyState
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery("")}
            />
          ) : (
            <div className="divide-y divide-base-800">
              {filteredUsers.map((user) => (
                <UserRow key={user.id} user={user} />
              ))}
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Total Users"
            value={users.length}
            icon={<Users className="w-4 h-4" />}
          />
          <StatCard
            label="Admins"
            value={users.filter((u) => u.role === "admin").length}
            icon={<Shield className="w-4 h-4" />}
          />
          <StatCard
            label="Regular Users"
            value={users.filter((u) => u.role !== "admin").length}
            icon={<User className="w-4 h-4" />}
          />
        </div>
      </div>
    </AdminLayout>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

function UserRow({ user }: { user: UserData }) {
  return (
    <div className="flex items-center justify-between p-4 hover:bg-base-800/50 transition-colors">
      <div className="flex items-center gap-4">
        {/* Avatar */}
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-accent-500 to-accent-600 flex items-center justify-center">
          <span className="text-sm font-medium text-base-950">
            {(user.name || user.email).charAt(0).toUpperCase()}
          </span>
        </div>

        {/* Info */}
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-base-100">
              {user.name || "Unnamed User"}
            </span>
            <RoleBadge role={user.role} />
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Mail className="w-3 h-3 text-base-500" />
            <span className="text-xs text-base-400">{user.email}</span>
          </div>
        </div>
      </div>

      {/* Meta */}
      <div className="text-right hidden sm:block">
        <div className="flex items-center gap-1.5 justify-end text-xs text-base-400">
          <Calendar className="w-3 h-3" />
          <span>Joined {formatRelativeTime(user.created_at)}</span>
        </div>
        {user.last_sign_in_at && (
          <div className="text-xs text-base-500 mt-0.5">
            Last seen {formatRelativeTime(user.last_sign_in_at)}
          </div>
        )}
      </div>
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  const isAdmin = role === "admin";
  return (
    <span
      className={cn(
        "px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider rounded",
        isAdmin
          ? "bg-amber-500/20 text-amber-400"
          : "bg-base-700 text-base-400",
      )}
    >
      {role}
    </span>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-base-900 rounded-xl border border-base-800 p-4">
      <div className="flex items-center gap-2 text-base-400 mb-2">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <div className="text-2xl font-bold text-base-100">{value}</div>
    </div>
  );
}

function EmptyState({
  searchQuery,
  onClearSearch,
}: {
  searchQuery: string;
  onClearSearch: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <div className="w-12 h-12 rounded-full bg-base-800 flex items-center justify-center mb-3">
        <Users className="w-6 h-6 text-base-600" />
      </div>
      <p className="text-sm font-medium text-base-300 mb-1">
        {searchQuery ? "No users found" : "No users yet"}
      </p>
      <p className="text-xs text-base-500">
        {searchQuery
          ? "Try adjusting your search query"
          : "Users will appear here when they sign up"}
      </p>
      {searchQuery && (
        <button
          onClick={onClearSearch}
          className="mt-3 text-sm text-accent-400 hover:text-accent-300"
        >
          Clear search
        </button>
      )}
    </div>
  );
}

function UsersSkeleton() {
  return (
    <div className="divide-y divide-base-800">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <div className="w-10 h-10 rounded-full bg-base-800 animate-pulse" />
          <div className="flex-1">
            <div className="h-4 w-32 bg-base-800 rounded animate-pulse mb-2" />
            <div className="h-3 w-48 bg-base-800 rounded animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default AdminUsers;
