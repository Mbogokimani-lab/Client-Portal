const mongoose = require('mongoose');

const ActivitySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required']
  },
  action: {
    type: String,
    required: [true, 'Action is required'],
    enum: [
      'project_created',
      'project_updated',
      'project_completed',
      'milestone_completed',
      'file_uploaded',
      'file_updated',
      'file_deleted',
      'file_downloaded',
      'invoice_created',
      'invoice_sent',
      'invoice_paid',
      'invoice_updated',
      'invoice_deleted',
      'invoice_downloaded',
      'comment_added',
      'user_registered',
      'user_logged_in',
      'profile_updated',
      'user_created',
      'user_updated',
      'user_deleted',
      'user_activated',
      'user_deactivated',
      'password_changed',
      'password_reset'
    ]
  },
  entityType: {
    type: String,
    required: [true, 'Entity type is required'],
    enum: ['Project', 'Invoice', 'File', 'User', 'Milestone', 'Comment']
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'entityType'
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [500, 'Description cannot be more than 500 characters']
  },
  details: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  ipAddress: {
    type: String
  },
  userAgent: {
    type: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Index for better query performance
ActivitySchema.index({ user: 1, createdAt: -1 });
ActivitySchema.index({ entityType: 1, entityId: 1 });
ActivitySchema.index({ action: 1, createdAt: -1 });
ActivitySchema.index({ createdAt: -1 });

// Static method to log activity
ActivitySchema.statics.log = function (data) {
  return this.create(data);
};

// Static method to get user activities
ActivitySchema.statics.getUserActivities = function (userId, limit = 50) {
  return this.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('user', 'name email');
};

// Static method to get project activities
ActivitySchema.statics.getProjectActivities = function (projectId, limit = 100) {
  return this.find({
    entityType: 'Project',
    entityId: projectId
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('user', 'name email');
};

// Static method to get recent activities
ActivitySchema.statics.getRecentActivities = function (limit = 20) {
  return this.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('user', 'name email');
};

module.exports = mongoose.model('Activity', ActivitySchema);
