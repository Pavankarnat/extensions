"use client";

import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Upload, FileText, CheckCircle, AlertCircle, X, ExternalLink } from 'lucide-react';

const API_BASE = "http://localhost:8000";

export default function Home() {
  const [files, setFiles] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const fileInputRef = useRef(null);

  // Fetch initial file list
  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
    try {
      const resp = await axios.get(`${API_BASE}/files`);
      if (resp.data && resp.data.files) {
        setFiles(resp.data.files);
      }
    } catch (err) {
      console.error("Error fetching files:", err);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(0);
    setStatusMsg(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const resp = await axios.post(`${API_BASE}/upload`, formData, {
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percent);
        }
      });

      setStatusMsg({ type: 'success', text: `File "${file.name}" uploaded successfully!` });
      fetchFiles();
    } catch (err) {
      setStatusMsg({ type: 'error', text: `Failed to upload "${file.name}". Is the backend running?` });
    } finally {
      setIsUploading(false);
      setTimeout(() => setUploadProgress(0), 1000);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const formatSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-800 p-6 font-sans">
      <div className="max-w-xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <span className="bg-blue-600 text-white p-1 rounded">L</span> Lawvyn Assistant
          </h1>
          <p className="text-slate-500 text-sm">Upload documents to analyze or store for later.</p>
        </div>

        {/* Upload Card */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-700">Upload New File</h2>
            <Upload className="w-5 h-5 text-blue-500" />
          </div>

          <div 
            onClick={() => !isUploading && fileInputRef.current.click()}
            className={`border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer transition-all ${
              isUploading ? 'bg-slate-50 border-slate-200' : 'hover:bg-blue-50 hover:border-blue-300 border-slate-200'
            }`}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleUpload} 
              className="hidden" 
              disabled={isUploading}
            />
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-3">
              <Upload className="w-6 h-6 text-blue-600" />
            </div>
            <p className="text-sm font-medium text-slate-700">
              {isUploading ? "Uploading..." : "Click to select or drag & drop"}
            </p>
            <p className="text-xs text-slate-400 mt-1">PDF, DOCX, TXT (Max 50MB)</p>
          </div>

          {/* Progress Bar */}
          {isUploading && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium">
                <span>Uploading...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-blue-600 h-full transition-all duration-300 ease-out" 
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
            </div>
          )}

          {/* Status Messages */}
          {statusMsg && (
            <div className={`p-3 rounded-lg text-sm flex items-center gap-2 ${
              statusMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-rose-50 text-rose-700 border border-rose-100'
            }`}>
              {statusMsg.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>

        {/* File List Card */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <h2 className="font-semibold text-slate-700">Recent Uploads</h2>
            <span className="text-xs font-medium text-slate-500 bg-slate-200 px-2 py-0.5 rounded-full">
              {files.length} {files.length === 1 ? 'file' : 'files'}
            </span>
          </div>
          
          <div className="divide-y divide-slate-100">
            {files.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm italic">No files uploaded yet.</p>
              </div>
            ) : (
              files.map((file, idx) => (
                <div key={idx} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-50 rounded">
                      <FileText className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900 truncate max-w-[200px]" title={file.name}>
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatSize(file.size)} • {new Date(file.modified * 1000).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <a 
                    href={`${API_BASE}/download/${file.name}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="p-2 text-slate-400 hover:text-blue-600 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </main>
  );
}
