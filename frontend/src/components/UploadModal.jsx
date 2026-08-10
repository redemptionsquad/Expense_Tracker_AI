import React, { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { UploadCloud, X, Loader, Eye, EyeOff, FileText, Lock, CheckCircle, AlertCircle } from 'lucide-react';
import { uploadStatement } from '../api';

const UploadModal = ({ isOpen, onClose, onUploadSuccess }) => {
  const [file, setFile] = useState(null);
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
    mutationFn: ({ file, password }) => uploadStatement(file, password),
    onSuccess: () => {
      onUploadSuccess();
      onClose();
    },
    onError: (err) => {
      if (err.response?.status === 401) {
        setPasswordRequired(true);
        setError('This statement is password-protected. Please enter the PDF password.');
      } else {
        const apiError = err.response?.data?.details || err.response?.data?.error || err.message;
        setError(apiError ? `Error: ${apiError}` : 'Failed to upload file. Please verify file format.');
      }
    }
  });

  if (!isOpen) return null;

  const validateAndSetFile = (selectedFile) => {
    if (!selectedFile) return;
    const isCsvOrPdf = 
      selectedFile.type === 'text/csv' || 
      selectedFile.type === 'application/pdf' || 
      selectedFile.name.endsWith('.csv') || 
      selectedFile.name.endsWith('.pdf');

    if (isCsvOrPdf) {
      setFile(selectedFile);
      setPassword('');
      setPasswordRequired(selectedFile.name.endsWith('.pdf'));
      setShowPassword(false);
      setError('');
    } else {
      setFile(null);
      setPassword('');
      setPasswordRequired(false);
      setShowPassword(false);
      setError('Invalid file type. Please upload a valid CSV or PDF bank statement.');
    }
  };

  const handleFileChange = (e) => {
    validateAndSetFile(e.target.files[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e) => {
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
        
        {/* Close Button */}
        <button 
          onClick={onClose}
          disabled={isUploading}
          className="absolute top-5 right-5 p-1.5 rounded-lg text-[var(--text-subtle)] hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X size={20} />
        </button>

        {/* Title */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20 flex items-center justify-center">
            <UploadCloud size={22} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white tracking-tight">Upload Bank Statement</h3>
            <p className="text-xs text-[var(--text-muted)]">Import CSV or PDF statement files for AI extraction</p>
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
            accept=".csv,.pdf" 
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
                    {(file.size / 1024).toFixed(1)} KB • Ready for extraction
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <UploadCloud size={32} className="text-slate-500" />
                <p className="text-xs font-bold text-slate-200">
                  Click to select or drag & drop bank statement
                </p>
                <p className="text-[11px] text-[var(--text-subtle)]">
                  Supports ICICI, HDFC, SBI, Axis PDF & CSV formats
                </p>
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
                type={showPassword ? "text" : "password"} 
                placeholder="Enter statement PDF password..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--text-subtle)] hover:text-white"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-subtle)]">
          <button 
            type="button"
            className="btn-surface text-xs py-2 px-4" 
            onClick={onClose} 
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
                <span>Processing AI Statement...</span>
              </>
            ) : (
              <span>Upload & Parse Statement</span>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};

export default UploadModal;
