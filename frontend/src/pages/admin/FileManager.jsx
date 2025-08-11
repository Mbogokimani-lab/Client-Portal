import React, { useState, useEffect } from 'react';
import { Upload, Search, Filter, Download, Trash2, Eye, Folder, File, Image, FileText, Archive, Video, Music } from 'lucide-react';
import { toast } from 'react-hot-toast';
import axios from 'axios';

const FileManager = () => {
  const [files, setFiles] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadData, setUploadData] = useState({
    projectId: '',
    category: 'document',
    tags: '',
    description: ''
  });
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const initializeData = async () => {
      try {
        await Promise.all([fetchFiles(), fetchProjects()]);
      } catch (error) {
        console.error('Error initializing data:', error);
      } finally {
        setLoading(false);
      }
    };

    initializeData();
  }, []);

  const fetchFiles = async () => {
    try {
      const response = await axios.get('https://clientportalproduction.up.railway.app/api/files/');
      console.log('Fetched files data:', response.data);
      setFiles(response.data);
    } catch (error) {
      console.error('Error fetching files:', error);
      toast.error('Failed to fetch files');
      throw error; // Re-throw to be caught by the Promise.all
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await axios.get('https://clientportalproduction.up.railway.app/api/projects');
      setProjects(response.data.projects || []);
    } catch (error) {
      console.error('Failed to fetch projects');
      setProjects([]);
      throw error; // Re-throw to be caught by the Promise.all
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!uploadData.projectId) {
      toast.error('Please select a project');
      return;
    }

    const fileInput = document.getElementById('file-upload');
    const selectedFiles = fileInput.files;

    if (selectedFiles.length === 0) {
      toast.error('Please select files to upload');
      return;
    }

    // Check file sizes (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain', 'application/zip', 'application/x-rar-compressed'
    ];

    for (let i = 0; i < selectedFiles.length; i++) {
      if (selectedFiles[i].size > maxSize) {
        toast.error(`File "${selectedFiles[i].name}" is too large. Maximum size is 10MB.`);
        return;
      }

      if (!allowedTypes.includes(selectedFiles[i].type)) {
        toast.error(`File "${selectedFiles[i].name}" has an unsupported file type.`);
        return;
      }
    }

    setUploading(true);
    const formData = new FormData();

    for (let i = 0; i < selectedFiles.length; i++) {
      formData.append('files', selectedFiles[i]);
    }

    formData.append('projectId', uploadData.projectId);
    formData.append('category', uploadData.category);
    formData.append('tags', uploadData.tags ? uploadData.tags.split(',').map(tag => tag.trim()).filter(tag => tag) : []);
    formData.append('description', uploadData.description);

    try {
      const response = await axios.post('https://clientportalproduction.up.railway.app/api/files/', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      // Refresh the files list to get properly populated data
      await fetchFiles();
      setShowUploadModal(false);
      resetUploadForm();

      // Debug: Log the response data to see the structure
      console.log('Upload response data:', response.data);
      console.log('Files after refresh:', files);

      toast.success(`${response.data.length} file(s) uploaded successfully`);
    } catch (error) {
      console.error('Upload error:', error);
      const errorMessage = error.response?.data?.message ||
        error.response?.data?.errors?.[0]?.msg ||
        'Failed to upload files';
      toast.error(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteFile = async (fileId) => {
    if (window.confirm('Are you sure you want to delete this file?')) {
      try {
        await axios.delete(`https://clientportalproduction.up.railway.app/api/files/${fileId}`);
        setFiles(files.filter(file => file._id !== fileId));
        toast.success('File deleted successfully');
      } catch (error) {
        toast.error('Failed to delete file');
      }
    }
  };

  const handleDownload = async (file) => {
    try {
      const response = await axios.get(`https://clientportalproduction.up.railway.app/api/files/${file._id}/download`);

      // The backend returns a JSON response with download URL
      if (response.data.downloadUrl) {
        // Create a temporary link to download the file
        const link = document.createElement('a');
        link.href = response.data.downloadUrl;
        link.setAttribute('download', file.originalName);
        link.setAttribute('target', '_blank');
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        toast.error('Download URL not available');
      }
    } catch (error) {
      toast.error('Failed to download file');
    }
  };

  const openViewModal = (file) => {
    setSelectedFile(file);
    setShowViewModal(true);
  };

  const resetUploadForm = () => {
    setUploadData({
      projectId: '',
      category: 'document',
      tags: '',
      description: ''
    });
    const fileInput = document.getElementById('file-upload');
    if (fileInput) fileInput.value = '';
  };

  const getFileIcon = (mimeType) => {
    if (mimeType.startsWith('image/')) return <Image className="w-6 h-6 text-green-600" />;
    if (mimeType.startsWith('video/')) return <Video className="w-6 h-6 text-purple-600" />;
    if (mimeType.startsWith('audio/')) return <Music className="w-6 h-6 text-pink-600" />;
    if (mimeType.includes('pdf') || mimeType.includes('document')) return <FileText className="w-6 h-6 text-blue-600" />;
    if (mimeType.includes('zip') || mimeType.includes('rar')) return <Archive className="w-6 h-6 text-orange-600" />;
    return <File className="w-6 h-6 text-gray-600" />;
  };

  const getFileCategory = (file) => {
    // If file has a category, use it; otherwise, infer from mime type
    if (file.category) return file.category;

    const mimeType = file.mimeType || '';
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('word') || mimeType.includes('excel') || mimeType.includes('text')) return 'document';
    if (mimeType.includes('zip') || mimeType.includes('rar')) return 'archive';
    return 'document'; // default fallback
  };

  const getCategoryColor = (category) => {
    switch (category) {
      case 'document': return 'bg-blue-100 text-blue-800';
      case 'image': return 'bg-green-100 text-green-800';
      case 'video': return 'bg-purple-100 text-purple-800';
      case 'audio': return 'bg-pink-100 text-pink-800';
      case 'archive': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const filteredFiles = files.filter(file => {
    const matchesSearch = file.originalName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (file.description && file.description.toLowerCase().includes(searchTerm.toLowerCase()));

    const fileCategory = getFileCategory(file);
    const matchesCategory = categoryFilter === 'all' || fileCategory === categoryFilter;
    const matchesProject = projectFilter === 'all' || file.projectId === projectFilter;
    return matchesSearch && matchesCategory && matchesProject;
  });

  console.log('Filtered files:', filteredFiles.length, 'Search term:', searchTerm, 'Category filter:', categoryFilter, 'Project filter:', projectFilter);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading files...</p>
          <p className="text-sm text-gray-500">Files loaded: {files.length}</p>
          <p className="text-sm text-gray-500">Projects loaded: {projects.length}</p>
        </div>
      </div>
    );
  }

  console.log('Rendering FileManager - loading:', loading, 'files:', files.length, 'projects:', projects.length);
  console.log('Files data:', files);
  console.log('Projects data:', projects);

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">File Manager</h1>
          <p className="text-gray-600">Upload, organize, and manage project files</p>
        </div>
        <button
          onClick={() => setShowUploadModal(true)}
          className="btn btn-primary flex items-center gap-2"
        >
          <Upload className="w-4 h-4" />
          Upload Files
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <File className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Files</p>
              <p className="text-2xl font-bold text-gray-900">{files.length}</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <Image className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Images</p>
              <p className="text-2xl font-bold text-gray-900">
                {files.filter(f => getFileCategory(f) === 'image').length}
              </p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <FileText className="w-6 h-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Documents</p>
              <p className="text-2xl font-bold text-gray-900">
                {files.filter(f => getFileCategory(f) === 'document').length}
              </p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 rounded-lg">
              <Folder className="w-6 h-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Projects</p>
              <p className="text-2xl font-bold text-gray-900">
                {new Set(files.map(f => f.projectId)).size}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search files..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
          <div className="sm:w-48">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Categories</option>
              <option value="document">Documents</option>
              <option value="image">Images</option>
              <option value="video">Videos</option>
              <option value="audio">Audio</option>
              <option value="archive">Archives</option>
            </select>
          </div>
          <div className="sm:w-48">
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Projects</option>
              {projects.map(project => (
                <option key={project._id} value={project._id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Files Grid */}
      <div className="card">
        {filteredFiles.length === 0 ? (
          <div className="text-center py-12">
            <Folder className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No files found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {searchTerm || categoryFilter !== 'all' || projectFilter !== 'all'
                ? 'Try adjusting your search or filter criteria.'
                : 'Get started by uploading some files.'
              }
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredFiles.map((file) => (
              <div key={file._id} className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-3">
                  {getFileIcon(file.mimeType)}
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => openViewModal(file)}
                      className="text-blue-600 hover:text-blue-900 p-1"
                      title="View Details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDownload(file)}
                      className="text-green-600 hover:text-green-900 p-1"
                      title="Download"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteFile(file._id)}
                      className="text-red-600 hover:text-red-900 p-1"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mb-3">
                  <h3 className="font-medium text-gray-900 text-sm truncate" title={file.originalName}>
                    {file.originalName}
                  </h3>
                  <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                </div>

                <div className="space-y-2">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getCategoryColor(getFileCategory(file))}`}>
                    {getFileCategory(file)}
                  </span>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Project</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {file.projectId
                        ? (typeof file.projectId === 'object' && file.projectId.name
                          ? file.projectId.name
                          : projects.find(p => p._id === file.projectId)?.name || 'Unknown')
                        : 'No Project'}
                    </p>
                  </div>
                  {file.uploadedAt && (
                    <p className="text-xs text-gray-500">
                      {new Date(file.uploadedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-lg shadow-xl">
            <div className="p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Upload Files</h3>
              <form onSubmit={handleFileUpload}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Project</label>
                    <select
                      required
                      value={uploadData.projectId}
                      onChange={(e) => setUploadData({ ...uploadData, projectId: e.target.value })}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">Select a project</option>
                      {projects.map(project => (
                        <option key={project._id} value={project._id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Category</label>
                    <select
                      value={uploadData.category}
                      onChange={(e) => setUploadData({ ...uploadData, category: e.target.value })}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="document">Document</option>
                      <option value="image">Image</option>
                      <option value="video">Video</option>
                      <option value="audio">Audio</option>
                      <option value="archive">Archive</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Files</label>
                    <input
                      id="file-upload"
                      type="file"
                      multiple
                      required
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Tags (comma separated)</label>
                    <input
                      type="text"
                      value={uploadData.tags}
                      onChange={(e) => setUploadData({ ...uploadData, tags: e.target.value })}
                      placeholder="design, mockup, final"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Description</label>
                    <textarea
                      value={uploadData.description}
                      onChange={(e) => setUploadData({ ...uploadData, description: e.target.value })}
                      rows={3}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                  >
                    {uploading ? 'Uploading...' : 'Upload Files'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* View File Modal */}
      {showViewModal && selectedFile && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-lg shadow-xl">
            <div className="p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">File Details</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">File Name</label>
                  <p className="mt-1 text-sm text-gray-900">{selectedFile.originalName}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Size</label>
                  <p className="mt-1 text-sm text-gray-900">{formatFileSize(selectedFile.size)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Type</label>
                  <p className="mt-1 text-sm text-gray-900">{selectedFile.mimeType}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Category</label>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getCategoryColor(selectedFile.category)}`}>
                    {selectedFile.category}
                  </span>
                </div>
                {selectedFile.projectId && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Project</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {typeof selectedFile.projectId === 'object' && selectedFile.projectId.name
                        ? selectedFile.projectId.name
                        : projects.find(p => p._id === selectedFile.projectId)?.name || 'Unknown'}
                    </p>
                  </div>
                )}
                {selectedFile.tags && selectedFile.tags.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Tags</label>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {selectedFile.tags.map((tag, index) => (
                        <span key={index} className="inline-flex px-2 py-1 text-xs bg-gray-100 text-gray-800 rounded-full">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {selectedFile.description && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Description</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedFile.description}</p>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700">Uploaded</label>
                  <p className="mt-1 text-sm text-gray-900">
                    {selectedFile.createdAt ? new Date(selectedFile.createdAt).toLocaleDateString() : 'Unknown'}
                  </p>
                </div>
              </div>
              <div className="flex justify-end mt-6">
                <button
                  onClick={() => setShowViewModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileManager;
