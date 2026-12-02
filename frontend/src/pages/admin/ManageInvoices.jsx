import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  Plus,
  Search,
  Filter,
  Edit,
  Trash2,
  Eye,
  Send,
  Download,
  DollarSign,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  FileText
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import axios from 'axios';

const ManageInvoices = () => {
  const [invoices, setInvoices] = useState([]);
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [clientFilter, setClientFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [formData, setFormData] = useState({
    projectId: '',
    clientId: '',
    items: [
      {
        description: '',
        quantity: 1,
        unitPrice: '',
        amount: 0
      }
    ],
    dueDate: '',
    taxRate: 0,
    notes: '',
    terms: '',
    currency: 'USD'
  });
  const [sendingInvoice, setSendingInvoice] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');

  useEffect(() => {
    fetchInvoices();
    fetchProjects();
    fetchClients();
  }, []);

  const fetchInvoices = async () => {
    try {
      const response = await axios.get('/api/invoices');
      setInvoices(response.data.invoices || []);
    } catch (error) {
      toast.error('Failed to fetch invoices');
      console.error('Error fetching invoices:', error);
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await axios.get('/api/projects');
      setProjects(response.data.projects || []);
    } catch (error) {
      console.error('Error fetching projects:', error);
      setProjects([]);
    }
  };

  const fetchClients = async () => {
    try {
      const response = await axios.get('/api/users/clients');
      setClients(response.data.clients || []);
    } catch (error) {
      console.error('Error fetching clients:', error);
      setClients([]);
    }
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();

    // Validate required fields
    if (!formData.projectId || !formData.clientId || !formData.dueDate) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Validate items
    if (!formData.items || formData.items.length === 0) {
      toast.error('At least one invoice item is required');
      return;
    }

    // Validate each item has required fields
    for (let i = 0; i < formData.items.length; i++) {
      const item = formData.items[i];
      if (!item.description || !item.quantity || !item.unitPrice) {
        toast.error(`Item ${i + 1} is missing required fields`);
        return;
      }
      if (item.quantity < 1) {
        toast.error(`Item ${i + 1} quantity must be at least 1`);
        return;
      }
      if (item.unitPrice <= 0) {
        toast.error(`Item ${i + 1} unit price must be greater than 0`);
        return;
      }
    }

    try {
      console.log('Sending formData to backend:', JSON.stringify(formData, null, 2));
      await axios.post('/api/invoices', formData);
      toast.success('Invoice created successfully');
      setShowCreateModal(false);
      setFormData({
        projectId: '',
        clientId: '',
        items: [
          {
            description: '',
            quantity: 1,
            unitPrice: '',
            amount: 0
          }
        ],
        dueDate: '',
        taxRate: 0,
        notes: '',
        terms: '',
        currency: 'USD'
      });
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create invoice');
    }
  };

  const handleEditInvoice = async (e) => {
    e.preventDefault();

    // Validate required fields
    if (!formData.projectId || !formData.clientId || !formData.dueDate) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Validate items
    if (!formData.items || formData.items.length === 0) {
      toast.error('At least one invoice item is required');
      return;
    }

    // Validate each item has required fields
    for (let i = 0; i < formData.items.length; i++) {
      const item = formData.items[i];
      if (!item.description || !item.quantity || !item.unitPrice) {
        toast.error(`Item ${i + 1} is missing required fields`);
        return;
      }
      if (item.quantity < 1) {
        toast.error(`Item ${i + 1} quantity must be at least 1`);
        return;
      }
      if (item.unitPrice <= 0) {
        toast.error(`Item ${i + 1} unit price must be greater than 0`);
        return;
      }
    }

    try {
      await axios.put(`/api/invoices/${formData._id}`, formData);
      toast.success('Invoice updated successfully');
      setShowEditModal(false);
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update invoice');
    }
  };

  const handleDeleteInvoice = async (invoiceId) => {
    if (window.confirm('Are you sure you want to delete this invoice? This action cannot be undone.')) {
      try {
        await axios.delete(`/api/invoices/${invoiceId}`);
        toast.success('Invoice deleted successfully');
        fetchInvoices();
      } catch (error) {
        toast.error('Failed to delete invoice');
      }
    }
  };

  const handleSendInvoice = async (invoiceId) => {
    // Get invoice details for confirmation
    const invoice = invoices.find(inv => inv._id === invoiceId);
    if (!invoice) return;

    const clientName = invoice.clientId.company || invoice.clientId.name;
    const clientEmail = invoice.clientId.email;

    const confirmed = window.confirm(
      `Are you sure you want to send invoice ${invoice.invoiceNumber} to ${clientName} (${clientEmail})?\n\nThis will mark the invoice as sent and send an email notification to the client.`
    );

    if (!confirmed) return;

    try {
      setSendingInvoice(invoiceId);
      const response = await axios.post(`/api/invoices/${invoiceId}/send`);

      // Show detailed success message
      const updatedInvoice = response.data.invoice;
      const updatedClientName = updatedInvoice.clientId.company || updatedInvoice.clientId.name;
      const updatedClientEmail = updatedInvoice.clientId.email;

      toast.success(
        `Invoice ${updatedInvoice.invoiceNumber} sent successfully to ${updatedClientName} via email (${updatedClientEmail})`,
        { duration: 5000 }
      );

      fetchInvoices();
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to send invoice';
      toast.error(`Failed to send invoice: ${errorMessage}`);
    } finally {
      setSendingInvoice(null);
    }
  };

  const openEditModal = (invoice) => {
    setSelectedInvoice(invoice);
    setFormData({
      _id: invoice._id,
      projectId: invoice.projectId._id || invoice.projectId,
      clientId: invoice.clientId._id || invoice.clientId,
      items: invoice.items && invoice.items.length > 0 ? invoice.items.map(item => ({
        description: item.description || '',
        quantity: item.quantity || 1,
        unitPrice: item.unitPrice || '',
        amount: item.amount || 0
      })) : [
        {
          description: '',
          quantity: 1,
          unitPrice: '',
          amount: ''
        }
      ],
      dueDate: invoice.dueDate ? new Date(invoice.dueDate).toISOString().split('T')[0] : '',
      taxRate: invoice.taxRate || 0,
      notes: invoice.notes || '',
      terms: invoice.terms || '',
      currency: invoice.currency || 'USD',
      status: invoice.status || 'draft'
    });
    setShowEditModal(true);
  };

  const openViewModal = (invoice) => {
    setSelectedInvoice(invoice);
    setShowViewModal(true);
  };

  const openPaymentModal = (invoice) => {
    setSelectedInvoiceForPayment(invoice);
    setPaymentMethod('bank_transfer');
    setShowPaymentModal(true);
  };

  const handleMarkAsPaid = async () => {
    if (!selectedInvoiceForPayment) return;

    try {
      const response = await axios.post(`/api/invoices/${selectedInvoiceForPayment._id}/mark-paid`, {
        paymentMethod
      });

      toast.success(`Invoice ${selectedInvoiceForPayment.invoiceNumber} marked as paid via ${formatPaymentMethod(paymentMethod)}`);
      setShowPaymentModal(false);
      setSelectedInvoiceForPayment(null);
      fetchInvoices();
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to update invoice status';
      toast.error(`Failed to mark invoice as paid: ${errorMessage}`);
    }
  };

  const handleDownloadInvoice = async (invoice) => {
    try {
      const response = await axios.get(`/api/invoices/${invoice._id}/download`, {
        responseType: 'blob'
      });
      const downloadUrl = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `invoice-${invoice.invoiceNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 1000);
    } catch (error) {
      console.error('Invoice download error:', error);
      toast.error(error.response?.data?.message || 'Failed to download invoice');
    }
  };

  const filteredInvoices = invoices.filter(invoice => {
    const matchesSearch = invoice.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (invoice.description && invoice.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter;
    const matchesClient = clientFilter === 'all' || invoice.clientId._id === clientFilter || invoice.clientId === clientFilter;
    return matchesSearch && matchesStatus && matchesClient;
  });

  const getStatusColor = (status) => {
    switch (status) {
      case 'paid': return 'bg-green-100 text-green-800';
      case 'sent': return 'bg-blue-100 text-blue-800';
      case 'draft': return 'bg-gray-100 text-gray-800';
      case 'overdue': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount || 0);
  };

  const formatPaymentMethod = (method) => {
    if (!method) return 'Not specified';
    if (method === 'mpesa') return 'M-Pesa';
    return method.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const getDaysRemaining = (dueDate) => {
    const today = new Date();
    const due = new Date(dueDate);
    const diffTime = due - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const calculateItemsTotal = (items) => {
    return items.reduce((sum, item) => sum + (item.amount || 0), 0);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Manage Invoices</h1>
          <p className="text-gray-600">Manage all invoices and track payment status</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Create Invoice
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <DollarSign className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Invoices</p>
              <p className="text-2xl font-bold text-gray-900">{invoices.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Paid</p>
              <p className="text-2xl font-bold text-gray-900">
                {invoices.filter(inv => inv.status === 'paid').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Send className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Sent</p>
              <p className="text-2xl font-bold text-gray-900">
                {invoices.filter(inv => inv.status === 'sent').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-red-100 rounded-lg">
              <Clock className="w-6 h-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Overdue</p>
              <p className="text-2xl font-bold text-gray-900">
                {invoices.filter(inv => inv.status === 'overdue').length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search invoices..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Client</label>
            <select
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Clients</option>
              {clients.map(client => (
                <option key={client._id} value={client._id}>
                  {client.company || client.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Invoice
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Client
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Project
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Due Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredInvoices.map((invoice) => (
                <tr key={invoice._id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {invoice.invoiceNumber}
                      </div>
                      <div className="text-sm text-gray-500">
                        {invoice.items && invoice.items.length > 0
                          ? `${invoice.items.length} item${invoice.items.length > 1 ? 's' : ''}`
                          : 'No items'
                        }
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {invoice.clientId.company || invoice.clientId.name}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {invoice.projectId.name}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {invoice.total ? formatCurrency(invoice.total) :
                        invoice.subtotal ? formatCurrency(invoice.subtotal) :
                          invoice.items && invoice.items.length > 0
                            ? formatCurrency(invoice.items.reduce((sum, item) => sum + (item.amount || 0), 0))
                            : 'N/A'
                      }
                    </div>
                    {invoice.taxRate > 0 && (
                      <div className="text-xs text-gray-500">
                        +{invoice.taxRate}% tax
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(invoice.status)}`}>
                      {invoice.status}
                    </span>
                    {invoice.status === 'sent' && invoice.sentAt && (
                      <div className="text-xs text-gray-500 mt-1">
                        Sent {new Date(invoice.sentAt).toLocaleDateString()}
                        {invoice.sentBy && (
                          <span> by {invoice.sentBy.name || 'Admin'}</span>
                        )}
                      </div>
                    )}
                    {invoice.status === 'paid' && invoice.datePaid && (
                      <div className="text-xs text-gray-500 mt-1">
                        Paid {new Date(invoice.datePaid).toLocaleDateString()}
                        {invoice.paymentMethod && (
                          <span> via {formatPaymentMethod(invoice.paymentMethod)}</span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : 'No due date'}
                    </div>
                    {invoice.dueDate && (
                      <div className="text-xs text-gray-500">
                        {getDaysRemaining(invoice.dueDate) > 0
                          ? `${getDaysRemaining(invoice.dueDate)} days left`
                          : getDaysRemaining(invoice.dueDate) < 0
                            ? `${Math.abs(getDaysRemaining(invoice.dueDate))} days overdue`
                            : 'Due today'
                        }
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => openViewModal(invoice)}
                        className="text-blue-600 hover:text-blue-900"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEditModal(invoice)}
                        className="text-indigo-600 hover:text-indigo-900"
                        title="Edit Invoice"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      {invoice.status === 'draft' && (
                        <button
                          onClick={() => handleSendInvoice(invoice._id)}
                          className="text-green-600 hover:text-green-900"
                          title="Send Invoice"
                          disabled={sendingInvoice === invoice._id}
                        >
                          {sendingInvoice === invoice._id ? (
                            <svg className="animate-spin h-4 w-4 text-green-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      {invoice.status === 'sent' && (
                        <button
                          onClick={() => openPaymentModal(invoice)}
                          className="text-green-600 hover:text-green-900"
                          title="Mark as Paid"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDownloadInvoice(invoice)}
                        className="text-gray-600 hover:text-gray-900"
                        title="Download PDF"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteInvoice(invoice._id)}
                        className="text-red-600 hover:text-red-900"
                        title="Delete Invoice"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredInvoices.length === 0 && (
          <div className="text-center py-12">
            <FileText className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No invoices found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {searchTerm || statusFilter !== 'all' || clientFilter !== 'all'
                ? 'Try adjusting your filters or search terms.'
                : 'Get started by creating your first invoice.'
              }
            </p>
          </div>
        )}
      </div>

      {/* Create Invoice Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-lg shadow-xl">
            <div className="p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Create New Invoice</h3>
              <form onSubmit={handleCreateInvoice}>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Project *</label>
                      <select
                        required
                        value={formData.projectId}
                        onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Select Project</option>
                        {projects.map(project => (
                          <option key={project._id} value={project._id}>
                            {project.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Client *</label>
                      <select
                        required
                        value={formData.clientId}
                        onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Select Client</option>
                        {clients.map(client => (
                          <option key={client._id} value={client._id}>
                            {client.company || client.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Due Date *</label>
                    <input
                      type="date"
                      required
                      value={formData.dueDate}
                      onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tax Rate (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={formData.taxRate}
                      onChange={(e) => setFormData({ ...formData, taxRate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                    <select
                      value={formData.currency}
                      onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                      <option value="CAD">CAD</option>
                      <option value="AUD">AUD</option>
                    </select>
                  </div>

                  {/* Invoice Items */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Invoice Items *</label>
                    <div className="space-y-3">
                      {formData.items.map((item, index) => (
                        <div key={index} className="grid grid-cols-4 gap-2 p-3 border border-gray-200 rounded-lg">
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Description</label>
                            <input
                              type="text"
                              required
                              value={item.description}
                              onChange={(e) => {
                                const newItems = [...formData.items];
                                newItems[index].description = e.target.value;
                                setFormData({ ...formData, items: newItems });
                              }}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                              placeholder="Item description"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Quantity</label>
                            <input
                              type="number"
                              required
                              min="1"
                              value={item.quantity}
                              onChange={(e) => {
                                const newItems = [...formData.items];
                                newItems[index].quantity = parseInt(e.target.value) || 1;
                                newItems[index].amount = newItems[index].quantity * (newItems[index].unitPrice || 0);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Unit Price</label>
                            <input
                              type="number"
                              required
                              step="0.01"
                              min="0"
                              value={item.unitPrice}
                              onChange={(e) => {
                                const newItems = [...formData.items];
                                newItems[index].unitPrice = parseFloat(e.target.value) || 0;
                                newItems[index].amount = newItems[index].quantity * newItems[index].unitPrice;
                                setFormData({ ...formData, items: newItems });
                              }}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                              placeholder="0.00"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Amount</label>
                            <input
                              type="number"
                              value={item.amount}
                              readOnly
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded bg-gray-50"
                            />
                          </div>
                          {formData.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const newItems = formData.items.filter((_, i) => i !== index);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className="col-span-4 mt-2 text-red-600 hover:text-red-800 text-sm"
                            >
                              Remove Item
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setFormData({
                            ...formData,
                            items: [...formData.items, { description: '', quantity: 1, unitPrice: '', amount: 0 }]
                          });
                        }}
                        className="w-full py-2 px-4 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-gray-400 hover:text-gray-800 transition-colors"
                      >
                        + Add Item
                      </button>
                    </div>
                  </div>

                  {/* Invoice Summary */}
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="text-sm font-medium text-gray-700 mb-3">Invoice Summary</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Subtotal:</span>
                        <span className="font-medium">
                          {formatCurrency(calculateItemsTotal(formData.items))}
                        </span>
                      </div>
                      {formData.taxRate > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Tax ({formData.taxRate}%):</span>
                          <span className="font-medium">
                            {formatCurrency((calculateItemsTotal(formData.items) * formData.taxRate) / 100)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-base font-semibold border-t pt-2">
                        <span className="text-gray-800">Total:</span>
                        <span className="text-gray-900">
                          {formatCurrency(
                            calculateItemsTotal(formData.items) +
                            (calculateItemsTotal(formData.items) * formData.taxRate) / 100
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                    <textarea
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Additional notes"
                      rows="3"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Terms</label>
                    <textarea
                      value={formData.terms}
                      onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Payment terms and conditions"
                      rows="3"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Create Invoice
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Invoice Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-lg shadow-xl">
            <div className="p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Edit Invoice</h3>
              <form onSubmit={handleEditInvoice}>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Project *</label>
                      <select
                        required
                        value={formData.projectId}
                        onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Select Project</option>
                        {projects.map(project => (
                          <option key={project._id} value={project._id}>
                            {project.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Client *</label>
                      <select
                        required
                        value={formData.clientId}
                        onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Select Client</option>
                        {clients.map(client => (
                          <option key={client._id} value={client._id}>
                            {client.company || client.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Due Date *</label>
                    <input
                      type="date"
                      required
                      value={formData.dueDate}
                      onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tax Rate (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={formData.taxRate}
                      onChange={(e) => setFormData({ ...formData, taxRate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="0"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                    <select
                      value={formData.currency}
                      onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                      <option value="CAD">CAD</option>
                      <option value="AUD">AUD</option>
                    </select>
                  </div>

                  {/* Invoice Items */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Invoice Items *</label>
                    <div className="space-y-3">
                      {formData.items.map((item, index) => (
                        <div key={index} className="grid grid-cols-4 gap-2 p-3 border border-gray-200 rounded-lg">
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Description</label>
                            <input
                              type="text"
                              required
                              value={item.description}
                              onChange={(e) => {
                                const newItems = [...formData.items];
                                newItems[index].description = e.target.value;
                                setFormData({ ...formData, items: newItems });
                              }}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                              placeholder="Item description"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Quantity</label>
                            <input
                              type="number"
                              required
                              min="1"
                              value={item.quantity}
                              onChange={(e) => {
                                const newItems = [...formData.items];
                                newItems[index].quantity = parseInt(e.target.value) || 1;
                                newItems[index].amount = newItems[index].quantity * (newItems[index].unitPrice || 0);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Unit Price</label>
                            <input
                              type="number"
                              required
                              step="0.01"
                              min="0"
                              value={item.unitPrice}
                              onChange={(e) => {
                                const newItems = [...formData.items];
                                newItems[index].unitPrice = parseFloat(e.target.value) || 0;
                                newItems[index].amount = newItems[index].quantity * newItems[index].unitPrice;
                                setFormData({ ...formData, items: newItems });
                              }}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                              placeholder="0.00"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-gray-600 mb-1">Amount</label>
                            <input
                              type="number"
                              value={item.amount}
                              readOnly
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded bg-gray-50"
                            />
                          </div>
                          {formData.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const newItems = formData.items.filter((_, i) => i !== index);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className="col-span-4 mt-2 text-red-600 hover:text-red-800 text-sm"
                            >
                              Remove Item
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setFormData({
                            ...formData,
                            items: [...formData.items, { description: '', quantity: 1, unitPrice: '', amount: 0 }]
                          });
                        }}
                        className="w-full py-2 px-4 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-gray-400 hover:text-gray-800 transition-colors"
                      >
                        + Add Item
                      </button>
                    </div>
                  </div>

                  {/* Invoice Summary */}
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="text-sm font-medium text-gray-700 mb-3">Invoice Summary</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Subtotal:</span>
                        <span className="font-medium">
                          {formatCurrency(calculateItemsTotal(formData.items))}
                        </span>
                      </div>
                      {formData.taxRate > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Tax ({formData.taxRate}%):</span>
                          <span className="font-medium">
                            {formatCurrency((calculateItemsTotal(formData.items) * formData.taxRate) / 100)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-base font-semibold border-t pt-2">
                        <span className="text-gray-800">Total:</span>
                        <span className="text-gray-900">
                          {formatCurrency(
                            calculateItemsTotal(formData.items) +
                            (calculateItemsTotal(formData.items) * formData.taxRate) / 100
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                    <textarea
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Additional notes"
                      rows="3"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Terms</label>
                    <textarea
                      value={formData.terms}
                      onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Payment terms and conditions"
                      rows="3"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Update Invoice
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* View Invoice Modal */}
      {showViewModal && selectedInvoice && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-lg shadow-xl">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-900">Invoice Details</h3>
                <button
                  onClick={() => setShowViewModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Invoice Number</label>
                    <p className="text-sm text-gray-900">{selectedInvoice.invoiceNumber}</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Status</label>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(selectedInvoice.status)}`}>
                      {selectedInvoice.status}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Client</label>
                    <p className="text-sm text-gray-900">{selectedInvoice.clientId.company || selectedInvoice.clientId.name}</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Project</label>
                    <p className="text-sm text-gray-900">{selectedInvoice.projectId.name}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Currency</label>
                    <p className="text-sm text-gray-900">{selectedInvoice.currency || 'USD'}</p>
                  </div>

                  {selectedInvoice.taxRate > 0 && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Tax Rate</label>
                      <p className="text-sm text-gray-900">{selectedInvoice.taxRate}%</p>
                    </div>
                  )}
                </div>

                {/* Invoice Items */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Invoice Items</label>
                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Quantity</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Unit Price</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {selectedInvoice.items && selectedInvoice.items.map((item, index) => (
                          <tr key={index}>
                            <td className="px-3 py-2 text-sm text-gray-900">{item.description}</td>
                            <td className="px-3 py-2 text-sm text-gray-900">{item.quantity}</td>
                            <td className="px-3 py-2 text-sm text-gray-900">{formatCurrency(item.unitPrice)}</td>
                            <td className="px-3 py-2 text-sm text-gray-900">{formatCurrency(item.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {selectedInvoice.subtotal && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Subtotal</label>
                      <p className="text-sm text-gray-900">{formatCurrency(selectedInvoice.subtotal)}</p>
                    </div>

                    {selectedInvoice.taxAmount > 0 && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Tax Amount</label>
                        <p className="text-sm text-gray-900">{formatCurrency(selectedInvoice.taxAmount)}</p>
                      </div>
                    )}
                  </div>
                )}

                {selectedInvoice.total && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Total</label>
                    <p className="text-lg font-semibold text-gray-900">{formatCurrency(selectedInvoice.total)}</p>
                  </div>
                )}

                {selectedInvoice.notes && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Notes</label>
                    <p className="text-sm text-gray-900">{selectedInvoice.notes}</p>
                  </div>
                )}

                {selectedInvoice.terms && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Terms</label>
                    <p className="text-sm text-gray-900">{selectedInvoice.terms}</p>
                  </div>
                )}

                {selectedInvoice.dueDate && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Due Date</label>
                    <p className="text-sm text-gray-900">
                      {new Date(selectedInvoice.dueDate).toLocaleDateString()}
                      {getDaysRemaining(selectedInvoice.dueDate) > 0
                        ? ` (${getDaysRemaining(selectedInvoice.dueDate)} days left)`
                        : getDaysRemaining(selectedInvoice.dueDate) < 0
                          ? ` (${Math.abs(getDaysRemaining(selectedInvoice.dueDate))} days overdue)`
                          : ' (Due today)'
                      }
                    </p>
                  </div>
                )}

                {selectedInvoice.status === 'sent' && selectedInvoice.sentAt && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Sent Information</label>
                    <div className="text-sm text-gray-900">
                      <div>Date: {new Date(selectedInvoice.sentAt).toLocaleDateString()}</div>
                      {selectedInvoice.sentBy && (
                        <div>By: {selectedInvoice.sentBy.name || 'Admin'}</div>
                      )}
                      <div>Method: Email</div>
                      {selectedInvoice.clientId.email && (
                        <div>To: {selectedInvoice.clientId.email}</div>
                      )}
                    </div>
                  </div>
                )}

                {selectedInvoice.status === 'paid' && selectedInvoice.datePaid && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Payment Information</label>
                    <div className="text-sm text-gray-900">
                      <div>Date: {new Date(selectedInvoice.datePaid).toLocaleDateString()}</div>
                      <div>Method: {formatPaymentMethod(selectedInvoice.paymentMethod)}</div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700">Created</label>
                  <p className="text-sm text-gray-900">
                    {new Date(selectedInvoice.createdAt).toLocaleDateString()}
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

      {/* Payment Method Modal */}
      {showPaymentModal && selectedInvoiceForPayment && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
          <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-lg shadow-xl">
            <div className="p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Mark Invoice as Paid</h3>
              <p className="text-sm text-gray-700 mb-4">
                Please select the payment method for invoice {selectedInvoiceForPayment.invoiceNumber}.
              </p>
              <div className="space-y-3">
                <div className="flex items-center">
                  <input
                    type="radio"
                    id="bank_transfer"
                    name="paymentMethod"
                    value="bank_transfer"
                    checked={paymentMethod === 'bank_transfer'}
                    onChange={() => setPaymentMethod('bank_transfer')}
                    className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <label htmlFor="bank_transfer" className="text-sm text-gray-700">Bank Transfer</label>
                </div>
                <div className="flex items-center">
                  <input
                    type="radio"
                    id="credit_card"
                    name="paymentMethod"
                    value="credit_card"
                    checked={paymentMethod === 'credit_card'}
                    onChange={() => setPaymentMethod('credit_card')}
                    className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <label htmlFor="credit_card" className="text-sm text-gray-700">Credit Card</label>
                </div>
                <div className="flex items-center">
                  <input
                    type="radio"
                    id="paypal"
                    name="paymentMethod"
                    value="paypal"
                    checked={paymentMethod === 'paypal'}
                    onChange={() => setPaymentMethod('paypal')}
                    className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <label htmlFor="paypal" className="text-sm text-gray-700">PayPal</label>
                </div>
                <div className="flex items-center">
                  <input
                    type="radio"
                    id="check"
                    name="paymentMethod"
                    value="check"
                    checked={paymentMethod === 'check'}
                    onChange={() => setPaymentMethod('check')}
                    className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <label htmlFor="check" className="text-sm text-gray-700">Check</label>
                </div>
                <div className="flex items-center">
                  <input
                    type="radio"
                    id="cash"
                    name="paymentMethod"
                    value="cash"
                    checked={paymentMethod === 'cash'}
                    onChange={() => setPaymentMethod('cash')}
                    className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <label htmlFor="cash" className="text-sm text-gray-700">Cash</label>
                </div>
                <div className="flex items-center">
                  <input
                    type="radio"
                    id="mpesa"
                    name="paymentMethod"
                    value="mpesa"
                    checked={paymentMethod === 'mpesa'}
                    onChange={() => setPaymentMethod('mpesa')}
                    className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <label htmlFor="mpesa" className="text-sm text-gray-700">M-Pesa</label>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleMarkAsPaid}
                  className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                >
                  Mark as Paid
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageInvoices;
