import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { 
  FolderOpen, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  Calendar,
  TrendingUp,
  FileText,
  MessageSquare,
  Upload,
  Download
} from 'lucide-react';
import toast from 'react-hot-toast';

const ClientProjects = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const response = await axios.get('https://clientportalproduction.up.railway.app/api/projects');
      setProjects(response.data.projects || []);
    } catch (error) {
      console.error('Error fetching projects:', error);
      toast.error('Failed to load projects');
      setProjects([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (projectId, file) => {
    setUploadingFile(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('projectId', projectId);

    try {
      await axios.post('https://clientportalproduction.up.railway.app/api/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success('File uploaded successfully');
      fetchProjects(); // Refresh to show new file
    } catch (error) {
      console.error('Error uploading file:', error);
      toast.error('Failed to upload file');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAddComment = async (projectId) => {
    if (!newComment.trim()) return;

    try {
      await axios.post(`https://clientportalproduction.up.railway.app/api/projects/${projectId}/comments`, {
        content: newComment
      });
      toast.success('Comment added successfully');
      setNewComment('');
      fetchProjects(); // Refresh to show new comment
    } catch (error) {
      console.error('Error adding comment:', error);
      toast.error('Failed to add comment');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'in-progress': return 'bg-blue-100 text-blue-800';
      case 'awaiting-client': return 'bg-yellow-100 text-yellow-800';
      case 'completed': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Projects</h1>
          <p className="text-gray-600">Track your project progress and milestones</p>
        </div>
        <div className="text-sm text-gray-500">
          {projects.length} project{projects.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {projects.map((project) => (
          <div key={project._id} className="card p-6 hover:shadow-lg transition-shadow duration-200">
            {/* Project Header */}
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900 mb-1">{project.name}</h3>
                <p className="text-sm text-gray-600 mb-2">{project.description}</p>
                <div className="flex items-center space-x-3">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(project.status)}`}>
                    {project.status.replace('-', ' ')}
                  </span>
                  {project.priority && (
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPriorityColor(project.priority)}`}>
                      {project.priority}
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedProject(project);
                  setShowProjectModal(true);
                }}
                className="text-primary-600 hover:text-primary-500 text-sm font-medium"
              >
                View Details
              </button>
            </div>

            {/* Progress Bar */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">Progress</span>
                <span className="text-sm text-gray-500">{project.progress}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${project.progress}%` }}
                ></div>
              </div>
            </div>

            {/* Project Info */}
            <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
              <div className="flex items-center text-gray-600">
                <Calendar className="h-4 w-4 mr-2" />
                <span>Due: {new Date(project.dueDate).toLocaleDateString()}</span>
              </div>
              <div className="flex items-center text-gray-600">
                <TrendingUp className="h-4 w-4 mr-2" />
                <span>Budget: ${project.budget?.toLocaleString() || 'N/A'}</span>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center space-x-2 pt-4 border-t border-gray-200">
              <button
                onClick={() => {
                  setSelectedProject(project);
                  setShowProjectModal(true);
                }}
                className="flex items-center px-3 py-1.5 text-xs font-medium text-primary-600 hover:text-primary-500 hover:bg-primary-50 rounded-md transition-colors duration-200"
              >
                <MessageSquare className="h-3 w-3 mr-1" />
                Comments
              </button>
              <button
                onClick={() => {
                  setSelectedProject(project);
                  setShowProjectModal(true);
                }}
                className="flex items-center px-3 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-500 hover:bg-gray-50 rounded-md transition-colors duration-200"
              >
                <FileText className="h-3 w-3 mr-1" />
                Files
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* No Projects State */}
      {projects.length === 0 && (
        <div className="text-center py-12">
          <FolderOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No projects yet</h3>
          <p className="text-gray-500">Your projects will appear here once they're created.</p>
        </div>
      )}

      {/* Project Detail Modal */}
      {showProjectModal && selectedProject && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-gray-900">{selectedProject.name}</h2>
                <button
                  onClick={() => setShowProjectModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <span className="sr-only">Close</span>
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Project Overview */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-2">Status</h4>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(selectedProject.status)}`}>
                    {selectedProject.status.replace('-', ' ')}
                  </span>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-2">Progress</h4>
                  <span className="text-lg font-semibold text-gray-900">{selectedProject.progress}%</span>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-2">Due Date</h4>
                  <span className="text-gray-600">{new Date(selectedProject.dueDate).toLocaleDateString()}</span>
                </div>
              </div>

              {/* Milestones */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Milestones</h3>
                <div className="space-y-3">
                  {selectedProject.milestones?.map((milestone, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <div className={`p-2 rounded-full ${
                        milestone.completed 
                          ? 'bg-green-100 text-green-600' 
                          : 'bg-yellow-100 text-yellow-600'
                      }`}>
                        {milestone.completed ? (
                          <CheckCircle className="h-4 w-4" />
                        ) : (
                          <Clock className="h-4 w-4" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{milestone.title}</p>
                        <p className="text-sm text-gray-500">
                          Due: {new Date(milestone.date).toLocaleDateString()}
                        </p>
                      </div>
                      <span className={`text-sm ${
                        milestone.completed ? 'text-green-600' : 'text-yellow-600'
                      }`}>
                        {milestone.completed ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Required Files */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Required Files</h3>
                <div className="space-y-3">
                  {selectedProject.requiredFiles?.map((file, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <FileText className="h-5 w-5 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">{file.name}</p>
                          <p className="text-sm text-gray-500">
                            {file.uploaded ? 'Uploaded' : 'Required'}
                          </p>
                        </div>
                      </div>
                      {!file.uploaded && (
                        <label className="cursor-pointer">
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files[0]) {
                                handleFileUpload(selectedProject._id, e.target.files[0]);
                              }
                            }}
                          />
                          <div className="flex items-center px-3 py-1.5 text-xs font-medium text-primary-600 hover:text-primary-500 hover:bg-primary-50 rounded-md transition-colors duration-200">
                            <Upload className="h-3 w-3 mr-1" />
                            Upload
                          </div>
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Comments */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Comments & Updates</h3>
                <div className="space-y-3 mb-4">
                  {selectedProject.comments?.map((comment, index) => (
                    <div key={index} className="p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-start space-x-3">
                        <div className="p-2 bg-primary-100 rounded-full">
                          <MessageSquare className="h-4 w-4 text-primary-600" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm text-gray-900">{comment.content}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            {comment.userId?.name || 'Admin'} • {new Date(comment.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                
                {/* Add Comment */}
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a comment or question..."
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  <button
                    onClick={() => handleAddComment(selectedProject._id)}
                    disabled={!newComment.trim()}
                    className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientProjects;
