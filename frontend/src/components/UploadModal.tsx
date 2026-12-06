import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { UploadCloud, X, Loader, Eye, EyeOff, FileText, Lock, AlertCircle } from 'lucide-react';
import { uploadStatement } from '../api';
import { ApiError } from '../types';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: () => void;
}

const UploadModal = ({ isOpen, onClose, onUploadSuccess }: UploadModalProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setFile(null);
      setPassword('');
      setPasswordRequired(false);
      setShowPassword(false);
      setError('');
    }
  }, [isOpen]);

  const uploadMutation = useMutation({
    mutationFn: ({ file, password }: { file: File; password: string }) =>
      uploadStatement(file, password),
    onSuccess: (result) => {
      if (result?.message) {
        window.sessionStorage.setItem('expenseai_last_upload_message', result.message);
      }
      onUploadSuccess();
      onClose();
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError && err.response.status === 401) {
        setPasswordRequired(true);
        setError('This statement is locked. Enter the PDF password to continue.');
      } else if (err instanceof ApiError) {
        const apiError =
          err.response.data.details || err.response.data.error || err.message;
        setError(apiError ? `Could not import: ${apiError}` : 'Could not import the file. Check the format.');
      } else {
        setError('Could not import the file. Check the format.');
      }
    },
  });

  if (!isOpen) return null;

  const validateAndSetFile = (selectedFile: File | undefined) => {
    if (!selectedFile) return;
    const lower = selectedFile.name.toLowerCase();
    const isSupported =
      selectedFile.type === 'text/csv' ||
      selectedFile.type === 'application/pdf' ||
      selectedFile.type === 'application/vnd.ms-excel' ||
      selectedFile.type ===
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      lower.endsWith('.csv') ||
      lower.endsWith('.pdf') ||
      lower.endsWith('.xls') ||
      lower.endsWith('.xlsx');

    if (isSupported) {
      setFile(selectedFile);
      setPassword('');
      setPasswordRequired(lower.endsWith('.pdf'));
      setShowPassword(false);
      setError('');
    } else {
      setFile(null);
      setPassword('');
      setPasswordRequired(false);
      setShowPassword(false);
      setError('That file type is not supported. Upload a CSV, PDF, or Excel statement.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    validateAndSetFile(e.target.files?.[0]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files?.[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleUpload = () => {
    if (!file) return;
    setError('');
    uploadMutation.mutate({ file, password });
  };

  const isUploading = uploadMutation.isPending;

  return (
    <div className="modal-overlay">
      <div className="modal-card relative">
        <button
          onClick={onClose}
          disabled={isUploading}
          className="absolute right-4 top-4 rounded-[5px] p-1.5 text-ink-faint transition-colors hover:bg-paper-sunken hover:text-ink"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-[5px] border border-stamp/30 bg-stamp/10 text-stamp">
            <UploadCloud size={20} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold tracking-tight text-ink">Import a statement</h3>
            <p className="text-xs text-ink-soft">New rows are merged into your permanent ledger. Duplicates are skipped.</p>
          </div>
        </div>

        <div className="mb-4 rounded-[5px] border border-stamp/20 bg-stamp/5 px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
          Supported banks: HDFC, ICICI, SBI, Indian Bank, Axis, Kotak. Formats: PDF, CSV, XLS, XLSX.
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-[5px] border border-debit/30 bg-debit/10 px-3 py-2.5 text-xs font-medium text-debit animate-fadeIn">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`mb-5 cursor-pointer rounded-[5px] border-2 border-dashed p-6 text-center transition-colors ${
            isDragOver
              ? 'border-stamp bg-stamp/5'
              : file
                ? 'border-credit/50 bg-paper-sunken'
                : 'border-rule-strong bg-paper-sunken hover:border-ink-faint'
          }`}
        >
          <input
            type="file"
            accept=".csv,.pdf,.xls,.xlsx"
            onChange={handleFileChange}
            className="hidden"
            id="file-upload"
            disabled={isUploading}
          />
          <label htmlFor="file-upload" className="block cursor-pointer">
            {file ? (
              <div className="flex flex-col items-center gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-[5px] border border-credit/30 bg-credit/10 text-credit">
                  <FileText size={22} />
                </div>
                <div>
                  <p className="max-w-[280px] truncate text-xs font-bold text-ink">{file.name}</p>
                  <p className="mt-0.5 font-mono text-[11px] font-medium text-credit">
                    {(file.size / 1024).toFixed(1)} KB, ready to read
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <UploadCloud size={28} className="text-ink-faint" />
                <p className="text-xs font-bold text-ink">Click to choose, or drop a statement here</p>
                <p className="text-[11px] text-ink-faint">HDFC, ICICI, SBI, Axis, Indian Bank, Kotak. PDF, CSV, or Excel.</p>
              </div>
            )}
          </label>
        </div>

        {passwordRequired && (
          <div className="mb-5 space-y-1.5 animate-fadeIn">
            <label
              htmlFor="statement-password"
              className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft"
            >
              <Lock size={13} className="text-warn" />
              Document password (if encrypted)
            </label>
            <div className="relative">
              <input
                id="statement-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter the statement password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-[5px] border border-rule-strong bg-paper-sunken px-3 py-2.5 text-xs text-ink placeholder:text-ink-faint"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-ink-faint hover:text-ink"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-rule pt-3">
          <button type="button" className="btn-surface px-4 py-2 text-xs" onClick={onClose} disabled={isUploading}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-emerald px-5 py-2 text-xs font-semibold"
            onClick={handleUpload}
            disabled={!file || isUploading}
          >
            {isUploading ? (
              <>
                <Loader size={15} className="animate-spin" />
                <span>Reading statement…</span>
              </>
            ) : (
              <span>Import statement</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UploadModal;
