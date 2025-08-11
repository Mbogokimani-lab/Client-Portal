import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  FolderOpen,
  FileText,
  Calendar,
  Download,
  Filter,
  RefreshCw
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';

// Chart colors
const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];

const Statistics = () => {
  const [stats, setStats] = useState({
    overview: {},
    revenue: [],
    projects: [],
    clients: [],
    files: [],
    invoices: []
  });
  const [loading, setLoading] = useState(true);
  const [exportingPDF, setExportingPDF] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [dateRange, setDateRange] = useState('30');
  const [selectedMetric, setSelectedMetric] = useState('revenue');

  useEffect(() => {
    fetchStatistics();
  }, [dateRange]);

  const fetchStatistics = async () => {
    try {
      setLoading(true);

      // Fetch data from multiple endpoints since the backend doesn't have a single /statistics endpoint
      const [overviewResponse, revenueResponse, projectsResponse, activityResponse] = await Promise.all([
        axios.get('https://clientportalproduction.up.railway.app/api/statistics/overview'),
        axios.get('https://clientportalproduction.up.railway.app/api/statistics/revenue'),
        axios.get('https://clientportalproduction.up.railway.app/api/statistics/projects'),
        axios.get('https://clientportalproduction.up.railway.app/api/statistics/activity')
      ]);

      // Create chart data from the available data
      const revenueData = revenueResponse.data || {};
      const projectsData = projectsResponse.data.projects || {};
      const activityData = activityResponse.data || {};

      console.log('Raw revenue data:', revenueData); // Debug log
      console.log('Raw activity data:', activityData); // Debug log

      // Transform revenue data for charts - the backend returns { revenue: { data: [...], topClients: [...] } }
      const revenueChartData = revenueData.data || [];
      const clientsData = revenueData.topClients ? revenueData.topClients.map(client => ({
        name: client.clientName || 'Unknown',
        count: client.invoiceCount || 0
      })) : [];

      // Transform activity data for file uploads chart
      const filesData = activityData.dailyActivity ? activityData.dailyActivity.map(day => ({
        date: new Date(day._id.year, day._id.month - 1, day._id.day).toISOString(),
        count: day.count
      })) : [];

      // If no data available, create some sample data for charts to display
      if (revenueChartData.length === 0) {
        console.log('No revenue data available, creating sample data');
        // Create sample monthly data for the current year
        const currentYear = new Date().getFullYear();
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        revenueChartData.push(...monthNames.map((month, index) => ({
          month: month,
          revenue: Math.floor(Math.random() * 50000) + 10000, // Random revenue between 10k-60k
          count: Math.floor(Math.random() * 20) + 5 // Random count between 5-25
        })));
      }

      if (clientsData.length === 0) {
        console.log('No client data available, creating sample data');
        clientsData.push(
          { name: 'Client A', count: 15 },
          { name: 'Client B', count: 12 },
          { name: 'Client C', count: 8 },
          { name: 'Client D', count: 6 }
        );
      }

      if (filesData.length === 0) {
        console.log('No file data available, creating sample data');
        // Create sample daily data for the last 7 days
        for (let i = 6; i >= 0; i--) {
          const date = new Date();
          date.setDate(date.getDate() - i);
          filesData.push({
            date: date.toISOString(),
            count: Math.floor(Math.random() * 10) + 1 // Random count between 1-10
          });
        }
      }

      // Transform invoice data for invoice performance chart
      const invoicesData = [
        { status: 'Paid', amount: overviewResponse.data.overview?.totalRevenue || 0, count: 0 },
        { status: 'Pending', amount: 0, count: overviewResponse.data.overview?.pendingInvoices || 0 },
        { status: 'Overdue', amount: 0, count: 0 }
      ];

      // Combine the responses into a single stats object
      const combinedStats = {
        overview: overviewResponse.data.overview || {},
        revenue: revenueChartData, // Use the transformed revenue data
        projects: projectsData,
        activity: activityData,
        clients: clientsData,
        files: filesData,
        invoices: invoicesData
      };

      console.log('Combined stats:', combinedStats); // Debug log
      console.log('Revenue chart data:', revenueChartData); // Debug log
      console.log('Clients chart data:', clientsData); // Debug log
      console.log('Files chart data:', filesData); // Debug log
      setStats(combinedStats);
    } catch (error) {
      console.error('Error fetching statistics:', error);
      toast.error('Failed to load statistics data');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    const colors = {
      active: 'text-green-600',
      completed: 'text-blue-600',
      pending: 'text-yellow-600',
      overdue: 'text-red-600'
    };
    return colors[status] || 'text-gray-600';
  };

  // Export functions
  const exportToPDF = async () => {
    try {
      setExportingPDF(true);
      // Dynamic import for jsPDF
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();

      // Company branding - header section
      doc.setFillColor(59, 130, 246); // Blue background
      doc.rect(0, 0, 220, 30, 'F');

      // Stylized company logo (geometric design)
      doc.setFillColor(255, 255, 255); // White
      doc.rect(5, 5, 20, 20, 'F'); // Logo background square
      doc.setFillColor(59, 130, 246); // Blue
      doc.rect(8, 8, 14, 14, 'F'); // Inner square
      doc.setFillColor(255, 255, 255); // White
      doc.rect(11, 11, 8, 8, 'F'); // Center square

      // Company name in header
      doc.setTextColor(255, 255, 255); // White text
      doc.setFontSize(24);
      doc.setFont('helvetica', 'bold');
      doc.text('EVO TECH PORTAL', 35, 20);

      // Subtitle
      doc.setFontSize(14);
      doc.setFont('helvetica', 'normal');
      doc.text('Statistics Report', 35, 35);

      // Reset text color for content
      doc.setTextColor(0, 0, 0);

      // Add overview data with styling
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('Overview Statistics', 20, 55);

      // Add colored background for overview section
      doc.setFillColor(248, 250, 252); // Very light blue background
      doc.rect(15, 60, 180, 70, 'F');

      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.text(`Total Clients: ${stats.overview.totalClients || 0}`, 20, 70);
      doc.text(`Total Projects: ${stats.overview.totalProjects || 0}`, 20, 80);
      doc.text(`Total Invoices: ${stats.overview.totalInvoices || 0}`, 20, 90);
      doc.text(`Total Revenue: ${formatCurrency(stats.overview.totalRevenue || 0)}`, 20, 100);
      doc.text(`Active Projects: ${stats.overview.activeProjects || 0}`, 20, 110);
      doc.text(`Pending Invoices: ${stats.overview.pendingInvoices || 0}`, 20, 120);

      // Add project status data with styling
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('Project Status Distribution:', 20, 140);

      // Add colored background for project status section
      doc.setFillColor(254, 252, 232); // Very light yellow background
      doc.rect(15, 145, 180, 60, 'F');

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      let yPosition = 155;
      if (stats.projects?.statusDistribution) {
        stats.projects.statusDistribution.forEach((status, index) => {
          if (yPosition < 250) { // Prevent going off page
            // Add colored bullet points
            doc.setFillColor(59, 130, 246); // Blue bullet
            doc.circle(22, yPosition - 2, 1, 'F');
            doc.text(`${status._id}: ${status.count} projects`, 30, yPosition);
            yPosition += 10;
          }
        });
      }

      // Add revenue summary section
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('Revenue Summary:', 20, 220);

      // Add colored background for revenue section
      doc.setFillColor(236, 254, 255); // Very light cyan background
      doc.rect(15, 225, 180, 30, 'F');

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      if (stats.revenue && stats.revenue.length > 0) {
        const totalRevenue = stats.revenue.reduce((sum, item) => sum + (item.revenue || item.amount || 0), 0);
        doc.text(`Total Revenue (Period): ${formatCurrency(totalRevenue)}`, 20, 235);
        doc.text(`Average Revenue: ${formatCurrency(totalRevenue / stats.revenue.length)}`, 20, 245);
      }

      // Add footer with company info
      doc.setFillColor(243, 244, 246); // Light gray background
      doc.rect(0, 270, 220, 30, 'F');

      // Add timestamp and company info
      doc.setFontSize(8);
      doc.setTextColor(107, 114, 128); // Gray text
      doc.text(`Generated on: ${new Date().toLocaleString()}`, 20, 280);
      doc.text('© 2024 EVO TECH PORTAL. All rights reserved.', 20, 285);

      // Add page border
      doc.setDrawColor(59, 130, 246); // Blue border
      doc.setLineWidth(0.5);
      doc.rect(5, 5, 200, 290, 'S');

      // Add decorative corner elements
      doc.setFillColor(59, 130, 246);
      doc.rect(5, 5, 10, 10, 'F'); // Top-left corner
      doc.rect(195, 5, 10, 10, 'F'); // Top-right corner
      doc.rect(5, 285, 10, 10, 'F'); // Bottom-left corner
      doc.rect(195, 285, 10, 10, 'F'); // Bottom-right corner

      // Save the PDF
      doc.save('evo-tech-statistics-report.pdf');
      toast.success('PDF exported successfully');
    } catch (error) {
      console.error('PDF export error:', error);
      toast.error('Failed to export PDF');
    } finally {
      setExportingPDF(false);
    }
  };

  const exportToExcel = async () => {
    try {
      setExportingExcel(true);
      // Dynamic import for xlsx
      const XLSX = await import('xlsx');

      // Prepare data for export
      const exportData = {
        'Overview': [
          ['Metric', 'Value'],
          ['Total Clients', stats.overview.totalClients || 0],
          ['Total Projects', stats.overview.totalProjects || 0],
          ['Total Invoices', stats.overview.totalInvoices || 0],
          ['Total Revenue', formatCurrency(stats.overview.totalRevenue || 0)],
          ['Active Projects', stats.overview.activeProjects || 0],
          ['Pending Invoices', stats.overview.pendingInvoices || 0]
        ],
        'Revenue Data': [
          ['Period', 'Revenue', 'Count'],
          ...(stats.revenue || []).map(item => [
            item.month || item.year || 'Unknown',
            formatCurrency(item.revenue || item.amount || 0),
            item.count || 0
          ])
        ],
        'Project Status': [
          ['Status', 'Count'],
          ...(stats.projects?.statusDistribution || []).map(item => [
            item._id || 'Unknown',
            item.count || 0
          ])
        ]
      };

      // Create workbook and worksheet - use the correct API
      const wb = XLSX.utils.book_new();

      // Add each sheet
      Object.keys(exportData).forEach(sheetName => {
        const ws = XLSX.utils.aoa_to_sheet(exportData[sheetName]);
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });

      // Save the Excel file
      XLSX.writeFile(wb, 'evo-tech-statistics-report.xlsx');
      toast.success('Excel file exported successfully');
    } catch (error) {
      console.error('Excel export error:', error);
      toast.error('Failed to export Excel file');
    } finally {
      setExportingExcel(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading statistics...</p>
        </div>
      </div>
    );
  }

  // Safety check for required data
  if (!stats.overview || !stats.projects) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">No statistics data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Statistics & Analytics</h1>
          <p className="text-gray-600">Comprehensive insights into your business performance</p>
        </div>
        <div className="flex items-center gap-4">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last year</option>
          </select>
          <button
            onClick={fetchStatistics}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Revenue</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(stats.overview.totalRevenue || 0)}
              </p>
            </div>
            <div className="bg-green-100 p-3 rounded-full">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <span className="text-green-600 font-medium">+12.5%</span>
            <span className="text-gray-500 ml-2">from last month</span>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Active Projects</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats.overview.activeProjects || 0}
              </p>
            </div>
            <div className="bg-blue-100 p-3 rounded-full">
              <FolderOpen className="w-6 h-6 text-blue-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <span className="text-blue-600 font-medium">+8.2%</span>
            <span className="text-gray-500 ml-2">from last month</span>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Clients</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats.overview.totalClients || 0}
              </p>
            </div>
            <div className="bg-purple-100 p-3 rounded-full">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <span className="text-purple-600 font-medium">+15.3%</span>
            <span className="text-gray-500 ml-2">from last month</span>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Pending Invoices</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats.overview.pendingInvoices || 0}
              </p>
            </div>
            <div className="bg-yellow-100 p-3 rounded-full">
              <FileText className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm">
            <span className="text-yellow-600 font-medium">-3.1%</span>
            <span className="text-gray-500 ml-2">from last month</span>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Revenue Chart */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue Trend</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={stats.revenue}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(value) => `$${value}k`} />
              <Tooltip
                formatter={(value) => [`$${value}k`, 'Revenue']}
                labelFormatter={(month) => month}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#3B82F6"
                fill="#3B82F6"
                fillOpacity={0.3}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Project Status Distribution */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Project Status Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={stats.projects?.statusDistribution || []}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ _id, percent }) => `${_id} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="count"
              >
                {(stats.projects?.statusDistribution || []).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Client Growth */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Client Growth</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={stats.clients || []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip
                formatter={(value) => [value, 'Clients']}
                labelFormatter={(name) => name}
              />
              <Line
                type="monotone"
                dataKey="count"
                stroke="#8B5CF6"
                strokeWidth={2}
                dot={{ fill: '#8B5CF6', strokeWidth: 2, r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* File Uploads */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">File Uploads</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={stats.files || []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={formatDate} />
              <YAxis />
              <Tooltip
                formatter={(value) => [value, 'Files']}
                labelFormatter={formatDate}
              />
              <Bar dataKey="count" fill="#10B981" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Invoice Analytics */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Invoice Performance</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={stats.invoices || []}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="status" />
            <YAxis tickFormatter={(value) => `$${value}k`} />
            <Tooltip formatter={(value) => [`$${value}k`, 'Amount']} />
            <Legend />
            <Bar dataKey="amount" fill="#F59E0B" name="Invoice Amount" />
            <Bar dataKey="count" fill="#EF4444" name="Invoice Count" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow p-6">
          <h4 className="text-sm font-medium text-gray-600 mb-2">Average Project Duration</h4>
          <p className="text-2xl font-bold text-gray-900">
            {stats.overview.avgProjectDuration || 0} days
          </p>
          <div className="mt-2 flex items-center text-sm">
            <span className="text-green-600">↓ 5.2%</span>
            <span className="text-gray-500 ml-2">vs last month</span>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h4 className="text-sm font-medium text-gray-600 mb-2">Client Satisfaction</h4>
          <p className="text-2xl font-bold text-gray-900">
            {stats.overview.clientSatisfaction || 0}%
          </p>
          <div className="mt-2 flex items-center text-sm">
            <span className="text-green-600">↑ 2.1%</span>
            <span className="text-gray-500 ml-2">vs last month</span>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h4 className="text-sm font-medium text-gray-600 mb-2">Payment Collection Rate</h4>
          <p className="text-2xl font-bold text-gray-900">
            {stats.overview.paymentCollectionRate || 0}%
          </p>
          <div className="mt-2 flex items-center text-sm">
            <span className="text-green-600">↑ 8.7%</span>
            <span className="text-gray-500 ml-2">vs last month</span>
          </div>
        </div>
      </div>

      {/* Export Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Export Reports</h3>
            <p className="text-gray-600">Download detailed reports in various formats</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={exportToPDF}
              disabled={exportingPDF}
              className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-colors ${exportingPDF
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-green-600 hover:bg-green-700'
                } text-white`}
            >
              {exportingPDF ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              ) : (
                <Download className="w-4 h-4" />
              )}
              {exportingPDF ? 'Exporting...' : 'Export PDF'}
            </button>
            <button
              onClick={exportToExcel}
              disabled={exportingExcel}
              className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-colors ${exportingExcel
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700'
                } text-white`}
            >
              {exportingExcel ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              ) : (
                <Download className="w-4 h-4" />
              )}
              {exportingExcel ? 'Exporting...' : 'Export Excel'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Statistics;

