const express = require('express');
const Project = require('../models/Project');
const Invoice = require('../models/Invoice');
const File = require('../models/File');
const User = require('../models/User');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/search
// @desc    Search across projects, invoices, and files
// @access  Private
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { 
      q: query, 
      type, 
      status, 
      dateFrom, 
      dateTo, 
      page = 1, 
      limit = 20 
    } = req.query;

    const skip = (page - 1) * limit;
    let results = {};

    // Build search query
    const searchQuery = {};
    if (query) {
      searchQuery.$or = [
        { name: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } }
      ];
    }

    // Add status filter
    if (status) {
      searchQuery.status = status;
    }

    // Add date range filter
    if (dateFrom || dateTo) {
      searchQuery.createdAt = {};
      if (dateFrom) searchQuery.createdAt.$gte = new Date(dateFrom);
      if (dateTo) searchQuery.createdAt.$lte = new Date(dateTo);
    }

    // Search based on type or all if no type specified
    if (!type || type === 'all' || type === 'projects') {
      let projectQuery = { ...searchQuery };
      
      // Filter by user role
      if (req.user.role === 'client') {
        projectQuery.clientId = req.user._id;
      }

      const projects = await Project.find(projectQuery)
        .populate('clientId', 'name email company')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const totalProjects = await Project.countDocuments(projectQuery);

      results.projects = {
        data: projects,
        total: totalProjects,
        page: parseInt(page),
        totalPages: Math.ceil(totalProjects / limit)
      };
    }

    if (!type || type === 'all' || type === 'invoices') {
      let invoiceQuery = { ...searchQuery };
      
      // Filter by user role
      if (req.user.role === 'client') {
        invoiceQuery.clientId = req.user._id;
      }

      const invoices = await Invoice.find(invoiceQuery)
        .populate('clientId', 'name email company')
        .populate('projectId', 'name status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const totalInvoices = await Invoice.countDocuments(invoiceQuery);

      results.invoices = {
        data: invoices,
        total: totalInvoices,
        page: parseInt(page),
        totalPages: Math.ceil(totalInvoices / limit)
      };
    }

    if (!type || type === 'all' || type === 'files') {
      let fileQuery = { ...searchQuery };
      
      // Filter by user role
      if (req.user.role === 'client') {
        fileQuery.$or = [
          { uploadedBy: req.user._id },
          { projectId: { $in: await Project.find({ clientId: req.user._id }).select('_id') } }
        ];
      }

      const files = await File.find(fileQuery)
        .populate('projectId', 'name')
        .populate('uploadedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

      const totalFiles = await File.countDocuments(fileQuery);

      results.files = {
        data: files,
        total: totalFiles,
        page: parseInt(page),
        totalPages: Math.ceil(totalFiles / limit)
      };
    }

    if (!type || type === 'all' || type === 'users') {
      // Only admins can search users
      if (req.user.role === 'admin') {
        let userQuery = { ...searchQuery };
        userQuery.role = 'client'; // Only search clients

        const users = await User.find(userQuery)
          .select('-password')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(parseInt(limit));

        const totalUsers = await User.countDocuments(userQuery);

        results.users = {
          data: users,
          total: totalUsers,
          page: parseInt(page),
          totalPages: Math.ceil(totalUsers / limit)
        };
      }
    }

    res.json({ results });

  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ message: 'Server error during search' });
  }
});

// @route   GET /api/search/projects
// @desc    Search projects with advanced filters
// @access  Private
router.get('/projects', authenticateToken, async (req, res) => {
  try {
    const { 
      q: query, 
      status, 
      progress, 
      priority, 
      clientId, 
      dateFrom, 
      dateTo, 
      tags,
      page = 1, 
      limit = 20 
    } = req.query;

    const skip = (page - 1) * limit;
    const searchQuery = {};

    // Text search
    if (query) {
      searchQuery.$or = [
        { name: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } }
      ];
    }

    // Filters
    if (status) searchQuery.status = status;
    if (priority) searchQuery.priority = priority;
    if (clientId) searchQuery.clientId = clientId;
    if (tags) {
      searchQuery.tags = { $in: tags.split(',') };
    }

    // Progress range
    if (progress) {
      const [min, max] = progress.split('-').map(Number);
      if (max) {
        searchQuery.progress = { $gte: min, $lte: max };
      } else {
        searchQuery.progress = { $gte: min };
      }
    }

    // Date range
    if (dateFrom || dateTo) {
      searchQuery.createdAt = {};
      if (dateFrom) searchQuery.createdAt.$gte = new Date(dateFrom);
      if (dateTo) searchQuery.createdAt.$lte = new Date(dateTo);
    }

    // Filter by user role
    if (req.user.role === 'client') {
      searchQuery.clientId = req.user._id;
    }

    const projects = await Project.find(searchQuery)
      .populate('clientId', 'name email company')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Project.countDocuments(searchQuery);

    res.json({
      projects,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Project search error:', error);
    res.status(500).json({ message: 'Server error during project search' });
  }
});

// @route   GET /api/search/invoices
// @desc    Search invoices with advanced filters
// @access  Private
router.get('/invoices', authenticateToken, async (req, res) => {
  try {
    const { 
      q: query, 
      status, 
      amountMin, 
      amountMax, 
      clientId, 
      projectId, 
      dateFrom, 
      dateTo, 
      page = 1, 
      limit = 20 
    } = req.query;

    const skip = (page - 1) * limit;
    const searchQuery = {};

    // Text search
    if (query) {
      searchQuery.$or = [
        { invoiceNumber: { $regex: query, $options: 'i' } },
        { notes: { $regex: query, $options: 'i' } }
      ];
    }

    // Filters
    if (status) searchQuery.status = status;
    if (clientId) searchQuery.clientId = clientId;
    if (projectId) searchQuery.projectId = projectId;

    // Amount range
    if (amountMin || amountMax) {
      searchQuery.total = {};
      if (amountMin) searchQuery.total.$gte = parseFloat(amountMin);
      if (amountMax) searchQuery.total.$lte = parseFloat(amountMax);
    }

    // Date range
    if (dateFrom || dateTo) {
      searchQuery.dateIssued = {};
      if (dateFrom) searchQuery.dateIssued.$gte = new Date(dateFrom);
      if (dateTo) searchQuery.dateIssued.$lte = new Date(dateTo);
    }

    // Filter by user role
    if (req.user.role === 'client') {
      searchQuery.clientId = req.user._id;
    }

    const invoices = await Invoice.find(searchQuery)
      .populate('clientId', 'name email company')
      .populate('projectId', 'name status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Invoice.countDocuments(searchQuery);

    res.json({
      invoices,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Invoice search error:', error);
    res.status(500).json({ message: 'Server error during invoice search' });
  }
});

// @route   GET /api/search/files
// @desc    Search files with advanced filters
// @access  Private
router.get('/files', authenticateToken, async (req, res) => {
  try {
    const { 
      q: query, 
      category, 
      mimeType, 
      sizeMin, 
      sizeMax, 
      projectId, 
      uploadedBy, 
      dateFrom, 
      dateTo, 
      page = 1, 
      limit = 20 
    } = req.query;

    const skip = (page - 1) * limit;
    const searchQuery = {};

    // Text search
    if (query) {
      searchQuery.$or = [
        { filename: { $regex: query, $options: 'i' } },
        { originalName: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } }
      ];
    }

    // Filters
    if (category) searchQuery.category = category;
    if (mimeType) searchQuery.mimeType = mimeType;
    if (projectId) searchQuery.projectId = projectId;
    if (uploadedBy) searchQuery.uploadedBy = uploadedBy;

    // Size range
    if (sizeMin || sizeMax) {
      searchQuery.size = {};
      if (sizeMin) searchQuery.size.$gte = parseInt(sizeMin);
      if (sizeMax) searchQuery.size.$lte = parseInt(sizeMax);
    }

    // Date range
    if (dateFrom || dateTo) {
      searchQuery.createdAt = {};
      if (dateFrom) searchQuery.createdAt.$gte = new Date(dateFrom);
      if (dateTo) searchQuery.createdAt.$lte = new Date(dateTo);
    }

    // Filter by user role
    if (req.user.role === 'client') {
      searchQuery.$or = [
        { uploadedBy: req.user._id },
        { projectId: { $in: await Project.find({ clientId: req.user._id }).select('_id') } }
      ];
    }

    const files = await File.find(searchQuery)
      .populate('projectId', 'name')
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await File.countDocuments(searchQuery);

    res.json({
      files,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('File search error:', error);
    res.status(500).json({ message: 'Server error during file search' });
  }
});

module.exports = router;
