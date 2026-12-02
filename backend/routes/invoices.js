const express = require('express');
const { body, validationResult } = require('express-validator');
const Invoice = require('../models/Invoice');
const Project = require('../models/Project');
const Activity = require('../models/Activity');
const {
  authenticateToken,
  requireAdmin,
  requireInvoiceAccess
} = require('../middleware/auth');
const EmailService = require('../services/emailService');

const router = express.Router();

// @route   GET /api/invoices
// @desc    Get all invoices (admin) or user invoices (client)
// @access  Private
router.get('/', authenticateToken, async (req, res) => {
  try {
    let invoices;

    if (req.user.role === 'admin') {
      // Admin gets all invoices with client and project details
      invoices = await Invoice.find()
        .populate('clientId', 'name email company')
        .populate('projectId', 'name status')
        .populate('sentBy', 'name email')
        .sort({ createdAt: -1 });
    } else {
      // Client gets only their invoices
      invoices = await Invoice.find({ clientId: req.user._id })
        .populate('projectId', 'name status')
        .populate('sentBy', 'name email')
        .sort({ createdAt: -1 });
    }

    res.json({ invoices });
  } catch (error) {
    console.error('Invoices fetch error:', error);
    res.status(500).json({ message: 'Server error fetching invoices' });
  }
});

// @route   GET /api/invoices/:id
// @desc    Get single invoice by ID
// @access  Private (admin or invoice owner)
router.get('/:id', authenticateToken, requireInvoiceAccess, async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate('clientId', 'name email company phone')
      .populate('projectId', 'name description status')
      .populate('sentBy', 'name email');

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    res.json({ invoice });
  } catch (error) {
    console.error('Invoice fetch error:', error);
    res.status(500).json({ message: 'Server error fetching invoice' });
  }
});

// @route   POST /api/invoices
// @desc    Create a new invoice (admin only)
// @access  Private (admin)
router.post('/', [
  authenticateToken,
  requireAdmin,
  body('projectId')
    .isMongoId()
    .withMessage('Valid project ID is required'),
  body('clientId')
    .isMongoId()
    .withMessage('Valid client ID is required'),
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one item is required'),
  body('items.*.description')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Item description must be between 1 and 200 characters'),
  body('items.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
  body('items.*.unitPrice')
    .isFloat({ min: 0 })
    .withMessage('Unit price must be a positive number'),
  body('dueDate')
    .isISO8601()
    .withMessage('Valid due date is required'),
  body('taxRate')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Tax rate must be between 0 and 100'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
  body('terms')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Terms cannot exceed 500 characters')
], async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const {
      projectId,
      clientId,
      items,
      dueDate,
      taxRate = 0,
      notes,
      terms,
      currency = 'USD'
    } = req.body;

    console.log('Received request body:', JSON.stringify(req.body, null, 2));
    console.log('Items received:', JSON.stringify(items, null, 2));

    // Verify project exists and belongs to client
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    if (project.clientId.toString() !== clientId) {
      return res.status(400).json({ message: 'Project does not belong to specified client' });
    }

    // Generate invoice number
    const invoiceNumber = await Invoice.generateInvoiceNumber();

    // Calculate item amounts
    const itemsWithAmounts = items.map(item => ({
      ...item,
      amount: item.quantity * item.unitPrice
    }));

    // Calculate subtotal, tax amount, and total
    const subtotal = itemsWithAmounts.reduce((sum, item) => sum + item.amount, 0);
    const taxAmount = (subtotal * taxRate) / 100;
    const total = subtotal + taxAmount;

    console.log('Calculated values:', { subtotal, taxAmount, total, taxRate });

    // Create invoice
    const invoiceData = {
      invoiceNumber,
      projectId,
      clientId,
      items: itemsWithAmounts,
      subtotal,
      taxAmount,
      total,
      dueDate,
      taxRate,
      notes,
      terms,
      currency
    };

    console.log('Creating invoice with data:', JSON.stringify(invoiceData, null, 2));

    const invoice = new Invoice(invoiceData);

    await invoice.save();

    // Populate references
    await invoice.populate('clientId', 'name email company');
    await invoice.populate('projectId', 'name status');

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'invoice_created',
      entityType: 'Invoice',
      entityId: invoice._id,
      description: `Invoice ${invoice.invoiceNumber} created for ${invoice.clientId.name}`,
      ipAddress: req.ip || undefined,
      userAgent: req.get('User-Agent') || undefined
    });

    res.status(201).json({
      message: 'Invoice created successfully',
      invoice
    });

  } catch (error) {
    console.error('Invoice creation error:', error);
    res.status(500).json({ message: 'Server error creating invoice' });
  }
});

// @route   PUT /api/invoices/:id
// @desc    Update invoice
// @access  Private (admin only)
router.put('/:id', [
  authenticateToken,
  requireAdmin,
  requireInvoiceAccess,
  body('items')
    .optional()
    .isArray({ min: 1 })
    .withMessage('At least one item is required'),
  body('items.*.description')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Item description must be between 1 and 200 characters'),
  body('items.*.quantity')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
  body('items.*.unitPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Unit price must be a positive number'),
  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Valid due date is required'),
  body('taxRate')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Tax rate must be between 0 and 100'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
  body('terms')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Terms cannot exceed 500 characters'),
  body('status')
    .optional()
    .isIn(['draft', 'sent', 'paid', 'overdue', 'cancelled'])
    .withMessage('Invalid status')
], async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const invoice = req.invoice;
    const updateFields = {};

    // Update fields
    if (req.body.items) {
      updateFields.items = req.body.items.map(item => ({
        ...item,
        amount: item.quantity * item.unitPrice
      }));

      // Recalculate subtotal, tax amount, and total
      const subtotal = updateFields.items.reduce((sum, item) => sum + item.amount, 0);
      const taxRate = req.body.taxRate !== undefined ? req.body.taxRate : invoice.taxRate;
      const taxAmount = (subtotal * taxRate) / 100;
      const total = subtotal + taxAmount;

      updateFields.subtotal = subtotal;
      updateFields.taxAmount = taxAmount;
      updateFields.total = total;

      console.log('PUT route - Recalculated values:', { subtotal, taxAmount, total, taxRate });
    }
    if (req.body.dueDate) updateFields.dueDate = req.body.dueDate;
    if (req.body.taxRate !== undefined) {
      updateFields.taxRate = req.body.taxRate;
      // If items exist, recalculate tax amount and total
      if (updateFields.items) {
        const subtotal = updateFields.items.reduce((sum, item) => sum + item.amount, 0);
        const taxAmount = (subtotal * req.body.taxRate) / 100;
        const total = subtotal + taxAmount;
        updateFields.taxAmount = taxAmount;
        updateFields.total = total;
      }
    }
    if (req.body.notes !== undefined) updateFields.notes = req.body.notes;
    if (req.body.terms !== undefined) updateFields.terms = req.body.terms;
    if (req.body.status) updateFields.status = req.body.status;

    const updatedInvoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    )
      .populate('clientId', 'name email company')
      .populate('projectId', 'name status')
      .populate('sentBy', 'name email');

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'invoice_updated',
      entityType: 'Invoice',
      entityId: invoice._id,
      description: `Invoice ${invoice.invoiceNumber} updated`,
      ipAddress: req.ip || undefined,
      userAgent: req.get('User-Agent') || undefined
    });

    res.json({
      message: 'Invoice updated successfully',
      invoice: updatedInvoice
    });

  } catch (error) {
    console.error('Invoice update error:', error);
    res.status(500).json({ message: 'Server error updating invoice' });
  }
});

// @route   DELETE /api/invoices/:id
// @desc    Delete invoice (admin only)
// @access  Private (admin)
router.delete('/:id', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    await Invoice.findByIdAndDelete(req.params.id);

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'invoice_deleted',
      entityType: 'Invoice',
      entityId: invoice._id,
      description: `Invoice ${invoice.invoiceNumber} deleted`,
      ipAddress: req.ip || undefined,
      userAgent: req.get('User-Agent') || undefined
    });

    res.json({ message: 'Invoice deleted successfully' });

  } catch (error) {
    console.error('Invoice deletion error:', error);
    res.status(500).json({ message: 'Server error deleting invoice' });
  }
});

// @route   POST /api/invoices/:id/send
// @desc    Send invoice to client (admin only)
// @access  Private (admin)
router.post('/:id/send', [authenticateToken, requireAdmin, requireInvoiceAccess], async (req, res) => {
  try {
    const invoice = req.invoice;

    if (invoice.status === 'paid') {
      return res.status(400).json({ message: 'Cannot send a paid invoice' });
    }

    // Prepare the email with the status it will have once successfully sent.
    invoice.status = 'sent';
    invoice.sentAt = Date.now();
    invoice.sentBy = req.user._id;

    // Populate references
    await invoice.populate('clientId', 'name email company');
    await invoice.populate('projectId', 'name status');

    // Send email notification to client
    try {
      await EmailService.sendInvoiceEmail(invoice, invoice.clientId, invoice.projectId);
    } catch (emailError) {
      console.error('Failed to send invoice email:', emailError);
      return res.status(502).json({ message: 'Failed to send invoice email' });
    }

    await invoice.save();
    await invoice.populate('sentBy', 'name email');

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'invoice_sent',
      entityType: 'Invoice',
      entityId: invoice._id,
      description: `Invoice ${invoice.invoiceNumber} sent to ${invoice.clientId.name}`,
      ipAddress: req.ip || undefined,
      userAgent: req.get('User-Agent') || undefined
    });

    res.json({
      message: 'Invoice sent successfully',
      invoice
    });

  } catch (error) {
    console.error('Invoice send error:', error);
    res.status(500).json({ message: 'Server error sending invoice' });
  }
});

// @route   POST /api/invoices/:id/mark-paid
// @desc    Mark invoice as paid (admin only)
// @access  Private (admin)
router.post('/:id/mark-paid', [
  authenticateToken,
  requireAdmin,
  requireInvoiceAccess,
  body('paymentMethod')
    .optional()
    .isIn(['bank_transfer', 'credit_card', 'paypal', 'check', 'cash', 'mpesa'])
    .withMessage('Invalid payment method')
], async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const invoice = req.invoice;
    const { paymentMethod = 'bank_transfer' } = req.body;

    if (invoice.status === 'paid') {
      return res.status(400).json({ message: 'Invoice is already marked as paid' });
    }

    // Mark as paid
    invoice.markAsPaid(paymentMethod);
    await invoice.save();

    // Populate references
    await invoice.populate('clientId', 'name email company');
    await invoice.populate('projectId', 'name status');

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'invoice_paid',
      entityType: 'Invoice',
      entityId: invoice._id,
      description: `Invoice ${invoice.invoiceNumber} marked as paid`,
      ipAddress: req.ip || undefined,
      userAgent: req.get('User-Agent') || undefined
    });

    res.json({
      message: 'Invoice marked as paid successfully',
      invoice
    });

  } catch (error) {
    console.error('Invoice mark paid error:', error);
    res.status(500).json({ message: 'Server error marking invoice as paid' });
  }
});

// @route   GET /api/invoices/:id/download
// @desc    Download invoice PDF
// @access  Private (admin or invoice owner)
router.get('/:id/download', authenticateToken, requireInvoiceAccess, async (req, res) => {
  try {
    const invoice = req.invoice;

    // Generate PDF using PDFKit
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ margin: 50 });

    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`);

    // Pipe PDF to response
    doc.pipe(res);

    // Add company header
    doc.fontSize(24).text('EVO TECH', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(12).text('Client Portal Invoice', { align: 'center' });
    doc.moveDown(2);

    // Invoice details
    doc.fontSize(16).text(`INVOICE #${invoice.invoiceNumber}`);
    doc.moveDown(0.5);
    doc.fontSize(10).text(`Date Issued: ${new Date(invoice.dateIssued).toLocaleDateString()}`);
    doc.fontSize(10).text(`Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}`);
    doc.fontSize(10).text(`Status: ${invoice.status.toUpperCase()}`);
    doc.moveDown(1);

    // Client information
    doc.fontSize(12).text('Bill To:', { underline: true });
    doc.fontSize(10).text(invoice.clientId.name);
    if (invoice.clientId.company) {
      doc.fontSize(10).text(invoice.clientId.company);
    }
    if (invoice.clientId.email) {
      doc.fontSize(10).text(invoice.clientId.email);
    }
    if (invoice.clientId.phone) {
      doc.fontSize(10).text(invoice.clientId.phone);
    }
    doc.moveDown(1);

    // Project information
    if (invoice.projectId) {
      doc.fontSize(12).text('Project:', { underline: true });
      doc.fontSize(10).text(invoice.projectId.name);
      if (invoice.projectId.description) {
        doc.fontSize(10).text(invoice.projectId.description);
      }
      doc.moveDown(1);
    }

    // Invoice items table
    if (invoice.items && invoice.items.length > 0) {
      doc.fontSize(12).text('Items:', { underline: true });
      doc.moveDown(0.5);

      // Table headers
      const tableTop = doc.y;
      doc.fontSize(10).text('Description', 50, tableTop);
      doc.text('Quantity', 300, tableTop);
      doc.text('Rate', 400, tableTop);
      doc.text('Amount', 500, tableTop);

      // Table rows
      let currentY = tableTop + 20;
      invoice.items.forEach(item => {
        doc.fontSize(10).text(item.description || '', 50, currentY);
        doc.text(item.quantity || 1, 300, currentY);
        doc.text(`$${item.unitPrice || 0}`, 400, currentY);
        doc.text(`$${item.amount || 0}`, 500, currentY);
        currentY += 20;
      });

      doc.moveDown(1);
    }

    // Totals
    doc.fontSize(12).text(`Subtotal: $${invoice.subtotal}`, { align: 'right' });
    if (invoice.taxAmount > 0) {
      doc.fontSize(10).text(`Tax (${invoice.taxRate}%): $${invoice.taxAmount}`, { align: 'right' });
    }
    doc.fontSize(14).text(`Total: $${invoice.total}`, { align: 'right', underline: true });
    doc.moveDown(2);

    // Payment terms and notes
    if (invoice.terms) {
      doc.fontSize(10).text('Payment Terms:', { underline: true });
      doc.fontSize(10).text(invoice.terms);
      doc.moveDown(1);
    }

    if (invoice.notes) {
      doc.fontSize(10).text('Notes:', { underline: true });
      doc.fontSize(10).text(invoice.notes);
      doc.moveDown(1);
    }

    // Footer
    doc.fontSize(8).text('Thank you for your business!', { align: 'center' });

    // Finalize PDF
    doc.end();

    // Log download activity
    await Activity.log({
      user: req.user._id,
      action: 'invoice_downloaded',
      entityType: 'Invoice',
      entityId: invoice._id,
      description: `Invoice ${invoice.invoiceNumber} downloaded`,
      details: {
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.total
      },
      ipAddress: req.ip || undefined,
      userAgent: req.get('User-Agent') || undefined
    });

  } catch (error) {
    console.error('Invoice download error:', error);
    res.status(500).json({ message: 'Server error downloading invoice' });
  }
});

module.exports = router;
