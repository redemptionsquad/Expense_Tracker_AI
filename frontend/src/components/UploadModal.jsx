import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { UploadCloud, X, Loader, Eye, EyeOff, FileText, Lock, AlertCircle } from 'lucide-react';
import { uploadStatement } from '../api';

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['.csv', '.pdf', '.xls', '.xlsx']);

const getExtension = (name = '') => {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot).toLowerCase();
};

const formatFileSize = (bytes) => {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
};

const UploadModal = ({ isOpen, onClose, onUploadSuccess }) => {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const resetForm = () => {
    setFile(null);
    setPassword('');
    setPasswordRequired(false);
    setShowPassword(false);
    setError('');
    setIsDragOver(false);
  };

  const uploadMutation = useMutation({
    mutationFn: ({ file, password }) => uploadStatement(file, password),
    onSuccess: () => {
      resetForm();
      onUploadSuccess();
      onClose();
    },
    onError: (err) => {
      const status = err.response?.status;
      const message = err.response?.data?.details || err.response?.data?.error || err.message;

      if (status === 401 && /password/i.test(message || '')) {
        setPasswordRequired(true);
        setError('This statement is password-protected. Please enter the correct PDF password.');
      } else if (status === 401) {
        setError('Your session has expired. Please sign in again.');
      } else if (status === 413) {
        setError('The statement is larger than the 15 MB limit.');
      } else if (status === 422) {
        setError('No valid transactions could be read from this statement. Your existing data was not changed.');
      } else if (status === 400) {
        setError(message || 'Unsupported or unreadable file.');
      } else if (status === 502) {
        setError('The statement parser is unavailable right now. Please try again.');
      } else {
        setError(message ? `Upload failed: ${message}` : 'Failed to upload file. Please verify the file format.');
      }
    },
  });

  const isUploading = uploadMutation.isPending;

  if (!isOpen) return null;

  const handleClose = () => {
    if (isUploading) return;
    resetForm();
    onClose();
  };

  const validateAndSetFile = (selectedFile) => {
    if (!selectedFile) return;

    const extension = getExtension(selectedFile.name);
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      setFile(null);
      setPassword('');
      setPasswordRequired(false);
      setError('Invalid file type. Please upload a CSV, PDF, or Excel bank statement.');
      return;
    }

    if (selectedFile.size === 0) {
      setFile(null);
      setError('This file is empty. Please select a statement that contains transactions.');
      return;
    }

    if (selectedFile.size > MAX_FILE_BYTES) {
      setFile(null);
      setError('This file is larger than the 15 MB limit.');
      return;
    }

    setFile(selectedFile);
    setPassword('');
    setPasswordRequired(extension === '.pdf');
    setShowPassword(false);
    setError('');
  };

  const handleFileChange = (event) => {
    validateAndSetFile(event.target.files?.[0]);
    // Allow selecting the same file again after a failed attempt.
    event.target.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragOver(false);
    if (!isUploading) {
      validateAndSetFile(event.dataTransfer.files?.[0]);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!isUploading) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleUpload = () => {
    if (!file || isUploading) return;
    setError('');
    uploadMutation.mutate({ file, password });
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card relative" role="dialog" aria-modal="true" aria-labelledby="upload-title">

        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          disabled={isUploading}
          aria-label="Close upload dialog"
          className="absolute top-5 right-5 p-1.5 rounded-lg text-[var(--text-subtle)] hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-50"
        >
          <X size={20} />
        </button>

        {/* Title */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20 flex items-center justify-center">
            <UploadCloud size={22} />
          </div>
          <div>
            <h3 id="upload-title" className="text-lg font-bold text-white tracking-tight">Upload Bank Statement</h3>
            <p className="text-xs text-[var(--text-muted)]">Import CSV, PDF, or Excel statement files for AI extraction</p>
          </div>
        </div>

        {/* Error Callout */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-medium flex items-start gap-2 animate-fadeIn">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Dropzone File Upload Area */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`
            border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer mb-5
            ${isDragOver
              ? 'border-emerald-500 bg-emerald-500/10'
              : file
                ? 'border-emerald-500/50 bg-slate-900/90'
                : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900'}
          `}
        >
          <input
            type="file"
            accept=".csv,.pdf,.xls,.xlsx"
            onChange={handleFileChange}
            className="hidden"
            id="file-upload"
            disabled={isUploading}
          />
          <label htmlFor="file-upload" className="cursor-pointer block">
            {file ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
                  <FileText size={24} />
                </div>
                <div>
                  <p className="font-bold text-xs text-white truncate max-w-[280px]">{file.name}</p>
                  <p className="text-[11px] text-emerald-400 font-semibold mt-0.5">
                    {formatFileSize(file.size)} • Ready for extraction
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <UploadCloud size={32} className="text-slate-500" />
                <p className="text-xs font-bold text-slate-200">
                  Click to select or drag & drop a bank statement
                </p>
                <p className="text-[11px] text-[var(--text-subtle)]">
                  Supports ICICI, HDFC, SBI, Axis PDF, CSV & Excel formats
                </p>
                <p className="text-[10px] text-[var(--text-subtle)]">Maximum file size: 15 MB</p>
              </div>
            )}
          </label>
        </div>

        {/* Statement Password Prompt */}
        {passwordRequired && (
          <div className="mb-5 space-y-1.5 animate-fadeIn">
            <label
              htmlFor="statement-password"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-300"
            >
              <Lock size={14} className="text-amber-400" />
              Document Password (If encrypted)
            </label>
            <div className="relative">
              <input
                id="statement-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter statement PDF password..."
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isUploading}
                autoComplete="off"
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide statement password' : 'Show statement password'}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--text-subtle)] hover:text-white"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="text-[10px] text-[var(--text-subtle)]">
              The password is only used to open the file and is never stored.
            </p>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            className="btn-surface text-xs py-2 px-4"
            onClick={handleClose}
            disabled={isUploading}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-emerald text-xs py-2 px-5 font-bold"
            onClick={handleUpload}
            disabled={!file || isUploading}
          >
            {isUploading ? (
              <>
                <Loader size={16} className="animate-spin" />
                <span>Processing Statement...</span>
              </>
            ) : (
              <span>Upload &amp; Parse Statement</span>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};

export default UploadModal;
