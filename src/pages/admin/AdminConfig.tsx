/**
 * Admin system configuration page.
 */

import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { AdminLayout } from "./AdminLayout";
import { Skeleton } from "../../components/LoadingStates";
import type { Config } from "../../lib/database.types";

export function AdminConfig() {
  const [configs, setConfigs] = useState<Config[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const fetchConfigs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('config')
        .select('*')
        .order('key');
      
      if (error) throw error;
      setConfigs(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch config');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfigs();
  }, []);

  const handleEdit = (config: Config) => {
    setEditingKey(config.key);
    setEditValue(JSON.stringify(config.value, null, 2));
  };

  const handleSave = async (key: string) => {
    setSaving(key);
    try {
      let parsedValue;
      try {
        parsedValue = JSON.parse(editValue);
      } catch {
        parsedValue = editValue;
      }

      const { error } = await supabase
        .from('config')
        .update({ value: parsedValue } as never)
        .eq('key', key);
      
      if (error) throw error;
      
      setConfigs(configs.map(c => 
        c.key === key ? { ...c, value: parsedValue } : c
      ));
      setEditingKey(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(null);
    }
  };

  const handleCancel = () => {
    setEditingKey(null);
    setEditValue("");
  };

  // Group configs by category
  const groupedConfigs = configs.reduce((acc, config) => {
    const category = config.key.split('.')[0] || 'general';
    if (!acc[category]) acc[category] = [];
    acc[category].push(config);
    return acc;
  }, {} as Record<string, Config[]>);

  return (
    <AdminLayout title="System Configuration">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <p className="text-[--color-text-secondary]">
            Manage system settings and configuration values
          </p>
          <button
            onClick={fetchConfigs}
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

        {/* Config Groups */}
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ) : (
          Object.entries(groupedConfigs).map(([category, items]) => (
            <ConfigGroup
              key={category}
              category={category}
              configs={items}
              editingKey={editingKey}
              editValue={editValue}
              saving={saving}
              onEdit={handleEdit}
              onSave={handleSave}
              onCancel={handleCancel}
              onEditValueChange={setEditValue}
            />
          ))
        )}
      </div>
    </AdminLayout>
  );
}

interface ConfigGroupProps {
  category: string;
  configs: Config[];
  editingKey: string | null;
  editValue: string;
  saving: string | null;
  onEdit: (config: Config) => void;
  onSave: (key: string) => void;
  onCancel: () => void;
  onEditValueChange: (value: string) => void;
}

function ConfigGroup({
  category,
  configs,
  editingKey,
  editValue,
  saving,
  onEdit,
  onSave,
  onCancel,
  onEditValueChange,
}: ConfigGroupProps) {
  return (
    <div className="bg-[--color-bg-card] rounded-lg border border-[--color-border] overflow-hidden">
      <div className="px-4 py-3 bg-[--color-bg-main] border-b border-[--color-border]">
        <h3 className="font-semibold capitalize">{category}</h3>
      </div>
      <div className="divide-y divide-[--color-border]">
        {configs.map((config) => (
          <ConfigRow
            key={config.key}
            config={config}
            isEditing={editingKey === config.key}
            editValue={editValue}
            saving={saving === config.key}
            onEdit={() => onEdit(config)}
            onSave={() => onSave(config.key)}
            onCancel={onCancel}
            onEditValueChange={onEditValueChange}
          />
        ))}
      </div>
    </div>
  );
}

interface ConfigRowProps {
  config: Config;
  isEditing: boolean;
  editValue: string;
  saving: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onEditValueChange: (value: string) => void;
}

function ConfigRow({
  config,
  isEditing,
  editValue,
  saving,
  onEdit,
  onSave,
  onCancel,
  onEditValueChange,
}: ConfigRowProps) {
  const displayValue = typeof config.value === 'object'
    ? JSON.stringify(config.value)
    : String(config.value);

  return (
    <div className="px-4 py-3">
      <div className="flex justify-between items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="font-medium text-sm">{config.key}</div>
          {config.description && (
            <div className="text-xs text-[--color-text-muted] mt-0.5">
              {config.description}
            </div>
          )}
        </div>
        
        {isEditing ? (
          <div className="flex-1 flex flex-col gap-2">
            <textarea
              value={editValue}
              onChange={(e) => onEditValueChange(e.target.value)}
              className="w-full px-3 py-2 bg-[--color-bg-main] border border-[--color-border] rounded-md text-sm font-mono"
              rows={3}
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={onCancel}
                className="px-3 py-1 text-sm text-[--color-text-muted] hover:text-[--color-text-primary]"
              >
                Cancel
              </button>
              <button
                onClick={onSave}
                disabled={saving}
                className="px-3 py-1 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? '...' : 'Save'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <code className="px-2 py-1 bg-[--color-bg-main] rounded text-sm max-w-xs truncate">
              {displayValue}
            </code>
            <button
              onClick={onEdit}
              className="text-sm text-blue-600 hover:text-blue-800"
            >
              Edit
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminConfig;
