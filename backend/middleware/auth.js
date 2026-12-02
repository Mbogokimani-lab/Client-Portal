const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Middleware to verify JWT token
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ message: 'Access token required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password');

    if (!user) {
      return res.status(401).json({ message: 'Invalid token' });
    }

    if (!user.isActive) {
      return res.status(401).json({ message: 'Account is deactivated' });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Invalid token' });
    }
    return res.status(500).json({ message: 'Token verification failed' });
  }
};

// Middleware to check if user is admin
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};

// Middleware to check if user is client
const requireClient = (req, res, next) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ message: 'Client access required' });
  }
  next();
};

// Middleware to check if user can access resource (admin or owner)
const requireOwnerOrAdmin = (resourceModel) => {
  return async (req, res, next) => {
    try {
      const resourceId = req.params.id;
      const resource = await resourceModel.findById(resourceId);

      if (!resource) {
        return res.status(404).json({ message: 'Resource not found' });
      }

      // Admin can access all resources
      if (req.user.role === 'admin') {
        req.resource = resource;
        return next();
      }

      // Check if user owns the resource
      let isOwner = false;
      
      if (resource.clientId) {
        isOwner = resource.clientId.toString() === req.user._id.toString();
      } else if (resource.user) {
        isOwner = resource.user.toString() === req.user._id.toString();
      } else if (resource.uploadedBy) {
        isOwner = resource.uploadedBy.toString() === req.user._id.toString();
      }

      if (!isOwner) {
        return res.status(403).json({ message: 'Access denied' });
      }

      req.resource = resource;
      next();
    } catch (error) {
      return res.status(500).json({ message: 'Access verification failed' });
    }
  };
};

// Middleware to check if user can access project
const requireProjectAccess = async (req, res, next) => {
  try {
    const projectId = req.params.id;
    const Project = require('../models/Project');
    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Admin can access all projects
    if (req.user.role === 'admin') {
      req.project = project;
      return next();
    }

    // Client can only access their own projects
    if (project.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied to this project' });
    }

    req.project = project;
    next();
  } catch (error) {
    return res.status(500).json({ message: 'Project access verification failed' });
  }
};

// Middleware to check if user can access invoice
const requireInvoiceAccess = async (req, res, next) => {
  try {
    const invoiceId = req.params.id;
    const Invoice = require('../models/Invoice');
    const invoice = await Invoice.findById(invoiceId);

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Admin can access all invoices
    if (req.user.role === 'admin') {
      req.invoice = invoice;
      return next();
    }

    // Client can only access their own invoices
    if (invoice.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied to this invoice' });
    }

    req.invoice = invoice;
    next();
  } catch (error) {
    return res.status(500).json({ message: 'Invoice access verification failed' });
  }
};

module.exports = {
  authenticateToken,
  requireAdmin,
  requireClient,
  requireOwnerOrAdmin,
  requireProjectAccess,
  requireInvoiceAccess
};
