import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  FolderOpen,
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  DollarSign,
  Calendar
} from 'lucide-react';
import toast from 'react-hot-toast';

const ClientDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await axios.get('https://clientportalproduction.up.railway.app/api/dashboard');
      console.log('Dashboard API response:', response.data); // Debug log
      // The API returns { dashboardData: { ... } }, so we need to extract dashboardData
      setDashboardData(response.data.dashboardData);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!dashboardData) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">No dashboard data available</p>
        <p className="text-sm text-gray-400 mt-2">Debug: dashboardData is null</p>
      </div>
    );
  }

  console.log('Dashboard data structure:', dashboardData); // Debug log
  console.log('Invoices data:', dashboardData.invoices); // Debug log for invoices

  // Extract data with fallbacks
  const projects = dashboardData.projects || [];
  const invoices = dashboardData.invoices || [];
  const recentActivity = dashboardData.recentActivities || [];
  const notifications = dashboardData.recentActivities || []; // Use recentActivities as notifications for now

  // Calculate derived values
  const activeProjects = projects.filter(p => p.status === 'in-progress' || p.status === 'awaiting-client').length;
  const pendingInvoices = invoices.filter(i => i.status === 'unpaid').length;
  const dueThisWeek = projects.filter(p => {
    const dueDate = new Date(p.dueDate);
    const now = new Date();
    const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    return dueDate <= weekFromNow && dueDate >= now;
  }).length;

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-lg p-6 text-white">
        <h1 className="text-2xl font-bold mb-2">Welcome back!</h1>
        <p className="text-primary-100">
          Here's what's happening with your projects today.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card p-6">
          <div className="flex items-center">
            <div className="p-2 bg-primary-100 rounded-lg">
              <FolderOpen className="h-6 w-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Active Projects</p>
              <p className="text-2xl font-bold text-gray-900">{activeProjects}</p>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center">
            <div className="p-2 bg-success-100 rounded-lg">
              <TrendingUp className="h-6 w-6 text-success-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Progress</p>
              <p className="text-2xl font-bold text-gray-900">
                {projects?.averageProgress || 0}%
              </p>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center">
            <div className="p-2 bg-warning-100 rounded-lg">
              <DollarSign className="h-6 w-6 text-warning-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Pending Invoices</p>
              <p className="text-2xl font-bold text-gray-900">{pendingInvoices}</p>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center">
            <div className="p-2 bg-info-100 rounded-lg">
              <Calendar className="h-6 w-6 text-info-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Due This Week</p>
              <p className="text-2xl font-bold text-gray-900">{dueThisWeek}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Project Progress */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Project Progress</h2>
            <Link to="/projects" className="text-sm text-primary-600 hover:text-primary-500">
              View all
            </Link>
          </div>

          {projects && projects.length > 0 ? (
            <div className="space-y-4">
              {projects.slice(0, 3).map((project) => (
                <div key={project._id} className="border-b border-gray-200 pb-4 last:border-b-0">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-medium text-gray-900">{project.name}</h3>
                    <span className="text-sm text-gray-500">{project.progress || 0}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${project.progress || 0}%` }}
                    ></div>
                  </div>
                  <div className="flex items-center justify-between mt-2 text-sm text-gray-500">
                    <span>Status: {project.status || 'Unknown'}</span>
                    <span>Due: {project.dueDate ? new Date(project.dueDate).toLocaleDateString() : 'No due date'}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">No active projects</p>
          )}
        </div>

        {/* Upcoming Milestones */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Upcoming Milestones</h2>
            <Link to="/projects" className="text-sm text-primary-600 hover:text-primary-500">
              View all
            </Link>
          </div>

          {dashboardData.upcomingMilestones && dashboardData.upcomingMilestones.length > 0 ? (
            <div className="space-y-4">
              {dashboardData.upcomingMilestones.slice(0, 4).map((milestone, index) => (
                <div key={index} className="flex items-center space-x-3">
                  <div className={`p-2 rounded-full ${milestone.completed
                    ? 'bg-success-100 text-success-600'
                    : 'bg-warning-100 text-warning-600'
                    }`}>
                    {milestone.completed ? (
                      <CheckCircle className="h-4 w-4" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">{milestone.title}</p>
                    <p className="text-xs text-gray-500">
                      {milestone.date ? new Date(milestone.date).toLocaleDateString() : 'No date'}
                    </p>
                    {milestone.projectName && (
                      <p className="text-xs text-gray-400">Project: {milestone.projectName}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">No upcoming milestones</p>
          )}
        </div>
      </div>

      {/* Invoice Summary and Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Invoice Summary */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Invoice Summary</h2>
            <Link to="/invoices" className="text-sm text-primary-600 hover:text-primary-500">
              View all
            </Link>
          </div>

          {invoices && invoices.length > 0 ? (
            <div className="space-y-3">
              {invoices.slice(0, 3).map((invoice) => (
                <div key={invoice._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">#{invoice.invoiceNumber || 'N/A'}</p>
                    <p className="text-sm text-gray-500">{invoice.projectId?.name || 'General'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">${invoice.total || 0}</p>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${invoice.status === 'paid'
                      ? 'bg-success-100 text-success-800'
                      : 'bg-warning-100 text-warning-800'
                      }`}>
                      {invoice.status || 'Unknown'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">No recent invoices</p>
          )}
        </div>

        {/* Notifications */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Recent Updates</h2>
            <button className="text-sm text-primary-600 hover:text-primary-500">
              Mark all read
            </button>
          </div>

          {recentActivity && recentActivity.length > 0 ? (
            <div className="space-y-3">
              {recentActivity.slice(0, 4).map((activity, index) => (
                <div key={index} className="flex items-start space-x-3 p-3 bg-gray-50 rounded-lg">
                  <div className="p-1 bg-primary-100 rounded-full">
                    <AlertCircle className="h-4 w-4 text-primary-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-gray-900">{activity.action || 'Activity update'}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {activity.createdAt ? new Date(activity.createdAt).toLocaleDateString() : 'Recent'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-4">No recent updates</p>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/projects"
            className="flex items-center p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors duration-200"
          >
            <FolderOpen className="h-6 w-6 text-primary-600 mr-3" />
            <div>
              <p className="font-medium text-gray-900">View Projects</p>
              <p className="text-sm text-gray-500">Check project status</p>
            </div>
          </Link>

          <Link
            to="/invoices"
            className="flex items-center p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors duration-200"
          >
            <FileText className="h-6 w-6 text-primary-600 mr-3" />
            <div>
              <p className="font-medium text-gray-900">View Invoices</p>
              <p className="text-sm text-gray-500">Check payment status</p>
            </div>
          </Link>

          <Link
            to="/profile"
            className="flex items-center p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors duration-200"
          >
            <CheckCircle className="h-6 w-6 text-primary-600 mr-3" />
            <div>
              <p className="font-medium text-gray-900">Update Profile</p>
              <p className="text-sm text-gray-500">Manage your information</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ClientDashboard;
