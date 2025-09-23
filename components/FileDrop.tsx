'use client';
import { useState, useEffect } from 'react';

interface Category {
  id: string;
  name: string;
  description: string;
  color: string;
  document_count: number;
}

interface Document {
  id: string;
  title: string;
  category: string;
  category_name: string;
  category_color: string;
  chunk_count: number;
  updated_at: string;
  tags: string[];
}

export default function FileDrop() {
  const [msg, setMsg] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showUploadForm, setShowUploadForm] = useState(false);
  
  // Form fields
  const [selectedCategory, setSelectedCategory] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [author, setAuthor] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [version, setVersion] = useState('');
  const [accessLevel, setAccessLevel] = useState('staff');
  
  // Search and filter
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  useEffect(() => {
    fetchCategories();
    fetchRecentDocuments();
  }, []);

  const fetchCategories = async () => {
    try {
      const sessionId = localStorage.getItem('sessionId');
      if (!sessionId) return;

      const response = await fetch('/api/documents/categories', {
        headers: { 'x-session-id': sessionId }
      });

      if (response.ok) {
        const data = await response.json();
        setCategories(data.categories);
        // Auto-select the first category if none is selected yet
        if (!selectedCategory && Array.isArray(data.categories) && data.categories.length > 0) {
          setSelectedCategory(data.categories[0].name);
        }
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  const fetchRecentDocuments = async () => {
    try {
      const sessionId = localStorage.getItem('sessionId');
      if (!sessionId) return;

      const params = new URLSearchParams({
        limit: '10',
        page: '1'
      });
      
      if (searchTerm) params.append('search', searchTerm);
      if (filterCategory) params.append('category', filterCategory);

      const response = await fetch(`/api/documents?${params}`, {
        headers: { 'x-session-id': sessionId }
      });

      if (response.ok) {
        const data = await response.json();
        setDocuments(data.documents);
      }
    } catch (error) {
      console.error('Failed to fetch documents:', error);
    }
  };

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setShowUploadForm(true);
    setMsg('');
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    let sessionId = localStorage.getItem('sessionId');
    const userData = localStorage.getItem('user');
    
    if (!sessionId) {
      setMsg('Error: Not authenticated. Please login again.');
      return;
    }

    // In development, try to restore session if it's invalid
    if (process.env.NODE_ENV === 'development' && userData) {
      try {
        const verifyResponse = await fetch('/api/auth/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, userData: JSON.parse(userData) })
        });
        
        if (verifyResponse.ok) {
          const verifyData = await verifyResponse.json();
          if (verifyData.sessionId && verifyData.sessionId !== sessionId) {
            sessionId = verifyData.sessionId;
            localStorage.setItem('sessionId', verifyData.sessionId);
          }
        }
      } catch (e) {
        console.log('Session verification failed, proceeding with upload attempt');
      }
    }

    if (!sessionId) {
      setMsg('Error: Session restoration failed. Please login again.');
      return;
    }

    setIsUploading(true);
    setMsg('Uploading and processing document...');

    const fd = new FormData(); 
    fd.append('file', selectedFile);
    fd.append('userData', userData || '');
    if (selectedCategory) fd.append('category', selectedCategory);
    if (description) fd.append('description', description);
    if (tags) fd.append('tags', tags);
    if (author) fd.append('author', author);
    if (expiryDate) fd.append('expiryDate', expiryDate);
    if (version) fd.append('version', version);
    if (accessLevel) fd.append('accessLevel', accessLevel);
    
    try {
    const r = await fetch('/api/upload', { 
      method: 'POST', 
      body: fd,
      headers: {
        'x-session-id': sessionId
      }
    });
    const j = await r.json();
    
    if (j.sessionId && j.sessionId !== sessionId) {
      localStorage.setItem('sessionId', j.sessionId);
    }
    
      if (r.ok) {
        setMsg(`✅ Document processed successfully: ${j.chunks} chunks created`);
        setSelectedFile(null);
        setShowUploadForm(false);
        resetForm();
        fetchRecentDocuments(); // Refresh the document list
      } else {
        setMsg(`❌ Upload failed: ${j.error}`);
      }
    } catch (error) {
      setMsg('❌ Upload failed: Network error');
    } finally {
      setIsUploading(false);
    }
  };

  const resetForm = () => {
    setSelectedCategory('');
    setDescription('');
    setTags('');
    setAuthor('');
    setExpiryDate('');
    setVersion('');
    setAccessLevel('staff');
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6">
      {/* Left Panel - Upload & Recent Documents */}
      <div className="space-y-6">
        {/* File Upload Section */}
        <div className="bg-white rounded-lg border p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">📄 Upload New Document</h3>
          
          {!showUploadForm ? (
            <div className="space-y-4">
              <div className="p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-gray-400 transition-colors">
      <input
        type="file"
        accept="application/pdf,.txt,.md,.docx,.rtf"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }}
                  className="w-full"
                />
                <p className="text-sm text-gray-500 mt-2">
                  Supported formats: PDF, TXT, MD, DOCX, RTF (max 20MB)
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Selected File Info */}
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-blue-900">{selectedFile?.name}</p>
                    <p className="text-sm text-blue-700">{formatFileSize(selectedFile?.size || 0)}</p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      setShowUploadForm(false);
                      resetForm();
                    }}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Upload Form */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    >
                      <option value="">Select a category</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.name}>
                          {category.name} ({category.document_count} docs)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Access Level</label>
                    <select
                      value={accessLevel}
                      onChange={(e) => setAccessLevel(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="staff">Staff Only</option>
                      <option value="public">Public</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief description of the document..."
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Author</label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Document author"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Version</label>
                    <input
                      type="text"
                      value={version}
                      onChange={(e) => setVersion(e.target.value)}
                      placeholder="e.g., v1.0, 2024.1"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tags</label>
                  <input
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="e.g., important, specs, manual (comma-separated)"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Upload Button */}
                <div className="flex space-x-3 pt-4">
                  <button
                    onClick={handleUpload}
                    disabled={isUploading || !selectedCategory}
                    className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                  >
                    {isUploading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Processing...
                      </>
                    ) : (
                      '📤 Upload & Process Document'
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setSelectedFile(null);
                      setShowUploadForm(false);
                      resetForm();
                    }}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {msg && (
            <div className={`mt-4 p-3 rounded-md ${
              msg.includes('✅') ? 'bg-green-50 text-green-800' : 
              msg.includes('❌') ? 'bg-red-50 text-red-800' : 
              'bg-blue-50 text-blue-800'
            }`}>
              {msg}
            </div>
          )}
        </div>

        {/* Recent Documents */}
        <div className="bg-white rounded-lg border p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">📚 Recent Documents</h3>
            <button
              onClick={fetchRecentDocuments}
              className="text-sm text-blue-600 hover:text-blue-800"
            >
              Refresh
            </button>
          </div>

          {/* Search and Filter */}
          <div className="mb-4 space-y-2">
            <input
              type="text"
              placeholder="Search documents..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                fetchRecentDocuments();
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                fetchRecentDocuments();
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.name}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          {documents.length === 0 ? (
            <p className="text-gray-500 text-center py-4">No documents found</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {documents.map((doc) => (
                <div key={doc.id} className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <p className="font-medium text-gray-900 truncate">{doc.title}</p>
                        {doc.category && (
                          <span
                            className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium"
                            style={{ backgroundColor: doc.category_color + '20', color: doc.category_color }}
                          >
                            {doc.category_name}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-2 text-sm text-gray-500 mt-1">
                        <span>{doc.chunk_count} chunks</span>
                        <span>•</span>
                        <span>{formatDate(doc.updated_at)}</span>
                      </div>
                      {doc.tags && doc.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {doc.tags.slice(0, 3).map((tag, index) => (
                            <span
                              key={index}
                              className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800"
                            >
                              {tag}
                            </span>
                          ))}
                          {doc.tags.length > 3 && (
                            <span className="text-xs text-gray-500">+{doc.tags.length - 3} more</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Panel - Categories Overview */}
      <div className="bg-white rounded-lg border p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">📂 Document Categories</h3>
        <div className="space-y-3">
          {categories.map((category) => (
            <div key={category.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
              <div className="flex items-center space-x-3">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: category.color }}
                ></div>
                <div>
                  <p className="font-medium text-gray-900">{category.name}</p>
                  <p className="text-sm text-gray-500">{category.description}</p>
                </div>
              </div>
              <span className="text-sm font-medium text-gray-600">
                {category.document_count} docs
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
