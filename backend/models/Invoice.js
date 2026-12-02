const mongoose = require('mongoose');

const InvoiceItemSchema = new mongoose.Schema({
  description: {
    type: String,
    required: [true, 'Item description is required'],
    trim: true,
    maxlength: [200, 'Description cannot be more than 200 characters']
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: [1, 'Quantity must be at least 1']
  },
  unitPrice: {
    type: Number,
    required: [true, 'Unit price is required'],
    min: [0, 'Unit price cannot be negative']
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative']
  }
});

const InvoiceSchema = new mongoose.Schema({
  invoiceNumber: {
    type: String,
    required: [true, 'Invoice number is required'],
    unique: true,
    trim: true
  },
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Project is required']
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Client is required']
  },
  items: [InvoiceItemSchema],
  subtotal: {
    type: Number,
    required: [true, 'Subtotal is required'],
    min: [0, 'Subtotal cannot be negative']
  },
  taxRate: {
    type: Number,
    default: 0,
    min: [0, 'Tax rate cannot be negative'],
    max: [100, 'Tax rate cannot exceed 100%']
  },
  taxAmount: {
    type: Number,
    default: 0,
    min: [0, 'Tax amount cannot be negative']
  },
  total: {
    type: Number,
    required: [true, 'Total amount is required'],
    min: [0, 'Total cannot be negative']
  },
  currency: {
    type: String,
    default: 'USD',
    enum: ['USD', 'EUR', 'GBP', 'CAD', 'AUD']
  },
  status: {
    type: String,
    enum: ['draft', 'sent', 'paid', 'overdue', 'cancelled'],
    default: 'draft'
  },
  dateIssued: {
    type: Date,
    default: Date.now
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  datePaid: {
    type: Date
  },
  paymentMethod: {
    type: String,
    enum: ['bank_transfer', 'credit_card', 'paypal', 'check', 'cash', 'mpesa'],
    default: 'bank_transfer'
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [1000, 'Notes cannot be more than 1000 characters']
  },
  terms: {
    type: String,
    trim: true,
    maxlength: [500, 'Terms cannot be more than 500 characters']
  },
  pdfUrl: {
    type: String
  },
  sentAt: {
    type: Date
  },
  sentBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update timestamp on save
InvoiceSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Pre-save middleware to calculate amounts
InvoiceSchema.pre('save', function(next) {
  // Calculate subtotal from items
  this.subtotal = this.items.reduce((sum, item) => sum + item.amount, 0);
  
  // Calculate tax amount
  this.taxAmount = (this.subtotal * this.taxRate) / 100;
  
  // Calculate total
  this.total = this.subtotal + this.taxAmount;
  
  next();
});

// Virtual for days overdue
InvoiceSchema.virtual('daysOverdue').get(function() {
  if (this.status === 'paid' || this.status === 'cancelled') return 0;
  if (Date.now() > this.dueDate) {
    return Math.ceil((Date.now() - this.dueDate) / (1000 * 60 * 60 * 24));
  }
  return 0;
});

// Virtual for days until due
InvoiceSchema.virtual('daysUntilDue').get(function() {
  if (this.status === 'paid' || this.status === 'cancelled') return 0;
  if (Date.now() < this.dueDate) {
    return Math.ceil((this.dueDate - Date.now()) / (1000 * 60 * 60 * 24));
  }
  return 0;
});

// Method to mark as paid
InvoiceSchema.methods.markAsPaid = function(paymentMethod = 'bank_transfer') {
  this.status = 'paid';
  this.datePaid = Date.now();
  this.paymentMethod = paymentMethod;
};

// Method to mark as sent
InvoiceSchema.methods.markAsSent = function(sentBy) {
  this.status = 'sent';
  this.sentAt = Date.now();
  this.sentBy = sentBy;
};

// Method to check if overdue
InvoiceSchema.methods.isOverdue = function() {
  return this.status !== 'paid' && this.status !== 'cancelled' && Date.now() > this.dueDate;
};

// Static method to generate invoice number
InvoiceSchema.statics.generateInvoiceNumber = async function() {
  const count = await this.countDocuments();
  const year = new Date().getFullYear();
  return `INV-${year}-${String(count + 1).padStart(4, '0')}`;
};

// Index for better query performance
InvoiceSchema.index({ clientId: 1, status: 1 });
InvoiceSchema.index({ projectId: 1 });
InvoiceSchema.index({ dueDate: 1 });
InvoiceSchema.index({ status: 1, dueDate: 1 });

module.exports = mongoose.model('Invoice', InvoiceSchema);
