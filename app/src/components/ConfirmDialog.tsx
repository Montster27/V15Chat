interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmVariant?: 'danger' | 'primary';
}

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  confirmVariant = 'primary'
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000
      }}
      onClick={onCancel}
    >
      <div
        className="panel"
        style={{
          padding: 24,
          minWidth: 300,
          maxWidth: 500,
          margin: 20
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 16px 0', fontSize: 18 }}>{title}</h3>
        <p style={{ margin: '0 0 24px 0', lineHeight: 1.5, color: 'var(--text-secondary)' }}>
          {message}
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button
            className="button"
            onClick={onCancel}
            style={{ padding: '8px 16px' }}
          >
            {cancelText}
          </button>
          <button
            className="button"
            onClick={onConfirm}
            style={{
              padding: '8px 16px',
              backgroundColor: confirmVariant === 'danger' ? '#dc3545' : 'var(--primary)',
              color: 'white',
              border: 'none'
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}