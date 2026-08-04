import React, { useState, useEffect } from 'react';
import { UploadCloud, X, Loader, Eye, EyeOff } from 'lucide-react';
import { uploadStatement } from '../api';

const UploadModal = ({ isOpen, onClose, onUploadSuccess }) => {
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setFile(null);
      setPassword('');
      setPasswordRequired(false);
      setShowPassword(false);
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && (selectedFile.type === 'text/csv' || selectedFile.type === 'application/pdf' || selectedFile.name.endsWith('.csv') || selectedFile.name.endsWith('.pdf'))) {
      console.log(selectedFile,"selectedFile")
      setFile(selectedFile);
      setPassword('');
      setPasswordRequired(true);
      setShowPassword(false);
      setError('');
    } else {
      setFile(null);
      setPassword('');
      setPasswordRequired(false);
      setShowPassword(false);
      setError('Please select a valid CSV or PDF file.');
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsUploading(true);
    setError('');

    try {
      await uploadStatement(file, password);
      onUploadSuccess();
      onClose();
    } catch (err) {
      if (err.response?.status === 401) {
        setPasswordRequired(true);
        setError('This statement is password-protected. Please enter the password.');
      } else {
        const apiError = err.response?.data?.details || err.response?.data?.error;
        setError(apiError ? `Error: ${apiError}` : 'Failed to upload file. Please try again.');
      }
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-card" style={{ position: 'relative' }}>
        <button 
          onClick={onClose}
          style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
        >
          <X size={24} />
        </button>
        
        <h2 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <UploadCloud className="text-accent" /> Upload Statement
        </h2>

        <div style={{ marginBottom: '1.5rem' }}>
          <input 
            type="file" 
            accept=".csv,.pdf" 
            onChange={handleFileChange} 
            style={{ display: 'none' }}
            id="file-upload"
          />
          <label htmlFor="file-upload" className="btn btn-secondary" style={{ display: 'inline-block', cursor: 'pointer' }}>
            Select CSV or PDF File
          </label>
          {error && <p style={{ color: 'var(--danger)', marginTop: '0.5rem', fontSize: '0.9rem' }}>{error}</p>}
          {file && !error && <p style={{ color: 'var(--success)', marginTop: '0.5rem', fontSize: '0.9rem' }}>Selected: {file.name}</p>}
        </div>

        {passwordRequired && (
          <div style={{ marginBottom: '1.5rem', animation: 'fadeIn 0.3s ease' }}>
            <label 
              htmlFor="statement-password" 
              style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 500 }}
            >
              Document Password (if encrypted)
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input 
                id="statement-password"
                type={showPassword ? "text" : "password"} 
                placeholder="Enter PDF password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', paddingRight: '2.5rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
          <button className="btn btn-secondary" onClick={onClose} disabled={isUploading}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={handleUpload} disabled={!file || isUploading}>
            {isUploading ? <Loader size={18} className="spin" /> : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UploadModal;
