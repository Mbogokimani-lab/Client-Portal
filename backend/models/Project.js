const mongoose = require('mongoose');

const MilestoneSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Milestone title is required'],
    trim: true,
    maxlength: [100, 'Milestone title cannot be more than 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot be more than 500 characters']
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  completed: {
    type: Boolean,
    default: false
  },
  completedDate: {
    type: Date
  },
  order: {
    type: Number,
    default: 0
  }
});

const RequiredFileSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'File name is required'],
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  uploaded: {
    type: Boolean,
    default: false
  },
  url: {
    type: String
  },
  uploadedAt: {
    type: Date
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
});

const CommentReplySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    required: [true, 'Reply content is required'],
    trim: true,
    maxlength: [1000, 'Reply cannot be more than 1000 characters']
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const CommentReactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['like'],
    default: 'like'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const CommentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    required: [true, 'Comment content is required'],
    trim: true,
    maxlength: [1000, 'Comment cannot be more than 1000 characters']
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  replies: [CommentReplySchema],
  reactions: [CommentReactionSchema]
});

const ProjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Project name is required'],
    trim: true,
    maxlength: [100, 'Project name cannot be more than 100 characters']
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Client is required']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [1000, 'Description cannot be more than 1000 characters']
  },
  status: {
    type: String,
    enum: ['planning', 'in-progress', 'awaiting-client', 'review', 'completed', 'on-hold'],
    default: 'planning'
  },
  progress: {
    type: Number,
    min: [0, 'Progress cannot be less than 0'],
    max: [100, 'Progress cannot be more than 100'],
    default: 0
  },
  startDate: {
    type: Date,
    default: Date.now
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  completedDate: {
    type: Date
  },
  budget: {
    type: Number,
    min: [0, 'Budget cannot be negative']
  },
  milestones: [MilestoneSchema],
  requiredFiles: [RequiredFileSchema],
  comments: [CommentSchema],
  tags: [{
    type: String,
    trim: true
  }],
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  assignedTo: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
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
ProjectSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Virtual for project duration
ProjectSchema.virtual('duration').get(function() {
  if (this.completedDate) {
    return Math.ceil((this.completedDate - this.startDate) / (1000 * 60 * 60 * 24));
  }
  return Math.ceil((Date.now() - this.startDate) / (1000 * 60 * 60 * 24));
});

// Virtual for days remaining
ProjectSchema.virtual('daysRemaining').get(function() {
  if (this.status === 'completed') return 0;
  const remaining = this.dueDate - Date.now();
  return Math.ceil(remaining / (1000 * 60 * 60 * 24));
});

// Method to update progress based on milestones
ProjectSchema.methods.updateProgress = function() {
  if (this.milestones.length === 0) return;
  
  const completedMilestones = this.milestones.filter(m => m.completed).length;
  this.progress = Math.round((completedMilestones / this.milestones.length) * 100);
  
  if (this.progress === 100 && this.status !== 'completed') {
    this.status = 'completed';
    this.completedDate = Date.now();
  }
};

// Index for better query performance
ProjectSchema.index({ clientId: 1, status: 1 });
ProjectSchema.index({ dueDate: 1 });
ProjectSchema.index({ status: 1, progress: 1 });

module.exports = mongoose.model('Project', ProjectSchema);
