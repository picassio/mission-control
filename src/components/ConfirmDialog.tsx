/**
 * Confirmation Dialog Component
 * Reusable confirmation dialog for destructive actions
 * 
 * Now uses the base Modal component with mobile-first design
 */

import { AlertTriangle, Trash2, Info } from "lucide-react";
import { Modal } from "./Modal";
import { cn } from "../lib/utils";

interface ConfirmDialogProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "warning" | "info";
  isLoading?: boolean;
}

const VARIANT_CONFIG = {
  danger: {
    Icon: Trash2,
    iconBg: "bg-error-500/10",
    iconColor: "text-error-500",
    confirmClass: "bg-error-500 hover:bg-error-600 text-white",
  },
  warning: {
    Icon: AlertTriangle,
    iconBg: "bg-warning-500/10",
    iconColor: "text-warning-500",
    confirmClass: "bg-warning-500 hover:bg-warning-600 text-white",
  },
  info: {
    Icon: Info,
    iconBg: "bg-info-500/10",
    iconColor: "text-info-500",
    confirmClass: "bg-info-500 hover:bg-info-600 text-white",
  },
};

export function ConfirmDialog({
  isOpen,
  onConfirm,
  onCancel,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "danger",
  isLoading = false,
}: ConfirmDialogProps) {
  const config = VARIANT_CONFIG[variant];
  const { Icon } = config;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      size="sm"
      showCloseButton={false}
      footer={
        <div className="flex gap-3 w-full">
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="btn btn-secondary flex-1"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className={cn("btn flex-1", config.confirmClass)}
            autoFocus
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Processing...
              </span>
            ) : (
              confirmText
            )}
          </button>
        </div>
      }
    >
      <div className="text-center py-2">
        {/* Icon */}
        <div
          className={cn(
            "w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-4",
            config.iconBg
          )}
        >
          <Icon className={cn("w-7 h-7", config.iconColor)} />
        </div>

        {/* Title */}
        <h3 className="text-lg font-semibold text-text-primary mb-2">
          {title}
        </h3>

        {/* Message */}
        <p className="text-sm text-text-secondary max-w-sm mx-auto">
          {message}
        </p>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
