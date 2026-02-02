/**
 * Admin users management page.
 */

import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { AdminLayout } from "./AdminLayout";
import { Skeleton, EmptyState } from "../../components/LoadingStates";
import type { User, UserRole } from "../../lib/database.types";

export function AdminUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setUsers(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    try {
      const { error } = await supabase
        .from('users')
        .update({ role: newRole } as never)
        .eq('id', userId);
      
      if (error) throw error;
      
      setUsers(users.map(u => 
        u.id === userId ? { ...u, role: newRole } : u
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role');
    }
  };

  return (
    <AdminLayout title="User Management">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex justify-between items-center">
          <p className="text-[--color-text-secondary]">
            Manage user accounts and permissions
          </p>
          <button
            onClick={fetchUsers}
            className="px-3 py-1.5 text-sm bg-[--color-bg-main] rounded-md hover:bg-[--color-border]"
          >
            Refresh
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md flex justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)}>✕</button>
          </div>
        )}

        {/* Users Table */}
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : users.length === 0 ? (
          <EmptyState
            icon="👥"
            title="No users yet"
            description="Users will appear here after they sign up"
          />
        ) : (
          <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] overflow-hidden">
            <table className="w-full">
              <thead className="bg-[--color-bg-main]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                    User
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                    Role
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                    Joined
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-[--color-text-muted] uppercase">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[--color-border]">
                {users.map((user) => (
                  <UserRow
                    key={user.id}
                    user={user}
                    onRoleChange={(role) => handleRoleChange(user.id, role)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

interface UserRowProps {
  user: User;
  onRoleChange: (role: UserRole) => void;
}

function UserRow({ user, onRoleChange }: UserRowProps) {
  return (
    <tr className="hover:bg-[--color-bg-main]">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[--color-bg-main] flex items-center justify-center">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="" className="w-8 h-8 rounded-full" />
            ) : (
              <span className="text-sm font-medium">
                {(user.name || user.email).charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <div className="font-medium">{user.name || 'Unnamed'}</div>
            <div className="text-sm text-[--color-text-muted]">{user.email}</div>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <select
          value={user.role}
          onChange={(e) => onRoleChange(e.target.value as UserRole)}
          className="px-2 py-1 bg-[--color-bg-main] border border-[--color-border] rounded text-sm"
        >
          <option value="admin">Admin</option>
          <option value="member">Member</option>
          <option value="viewer">Viewer</option>
        </select>
      </td>
      <td className="px-4 py-3">
        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
          user.email_verified
            ? 'bg-green-100 text-green-700'
            : 'bg-yellow-100 text-yellow-700'
        }`}>
          {user.email_verified ? 'Verified' : 'Pending'}
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-[--color-text-muted]">
        {new Date(user.created_at).toLocaleDateString()}
      </td>
      <td className="px-4 py-3">
        <button className="text-sm text-blue-600 hover:text-blue-800">
          View
        </button>
      </td>
    </tr>
  );
}

export default AdminUsers;
