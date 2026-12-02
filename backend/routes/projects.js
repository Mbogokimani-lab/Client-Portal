const express = require('express');
const { body, validationResult } = require('express-validator');
const Project = require('../models/Project');
const Activity = require('../models/Activity');
const EmailService = require('../services/emailService');
const { 
  authenticateToken, 
  requireAdmin, 
  requireProjectAccess 
} = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/projects
// @desc    Get all projects (admin) or user projects (client)
// @access  Private
router.get('/', authenticateToken, async (req, res) => {
  try {
    let projects;
    
    if (req.user.role === 'admin') {
      // Admin gets all projects with client details
      projects = await Project.find()
        .populate('clientId', 'name email company')
        .populate('assignedTo', 'name email')
        .populate('comments.user', 'name email')
        .populate('comments.replies.user', 'name email')
        .sort({ createdAt: -1 });
    } else {
      // Client gets only their projects
      projects = await Project.find({ clientId: req.user._id })
        .populate('assignedTo', 'name email')
        .populate('comments.user', 'name email')
        .populate('comments.replies.user', 'name email')
        .sort({ createdAt: -1 });
    }

    res.json({ projects });
  } catch (error) {
    console.error('Projects fetch error:', error);
    res.status(500).json({ message: 'Server error fetching projects' });
  }
});

// @route   GET /api/projects/:id
// @desc    Get single project by ID
// @access  Private (admin or project owner)
router.get('/:id', authenticateToken, requireProjectAccess, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('clientId', 'name email company phone')
      .populate('assignedTo', 'name email')
      .populate('comments.user', 'name email')
      .populate('comments.replies.user', 'name email');

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    res.json({ project });
  } catch (error) {
    console.error('Project fetch error:', error);
    res.status(500).json({ message: 'Server error fetching project' });
  }
});

// @route   POST /api/projects
// @desc    Create a new project (admin only)
// @access  Private (admin)
router.post('/', [
  authenticateToken,
  requireAdmin,
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Project name must be between 2 and 100 characters'),
  body('clientId')
    .isMongoId()
    .withMessage('Valid client ID is required'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('dueDate')
    .isISO8601()
    .withMessage('Valid due date is required'),
  body('status')
    .optional()
    .isIn(['planning', 'in-progress', 'awaiting-client', 'review', 'completed', 'on-hold'])
    .withMessage('Invalid status'),
  body('budget')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Budget must be a positive number'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Priority must be low, medium, high, or urgent')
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
      name, 
      clientId, 
      description, 
      status,
      dueDate, 
      budget, 
      priority,
      milestones,
      requiredFiles 
    } = req.body;

    // Create project
    const project = new Project({
      name,
      clientId,
      description,
      status: status || 'planning',
      ...(status === 'completed' ? { progress: 100, completedDate: new Date() } : {}),
      dueDate,
      budget,
      priority,
      milestones: milestones || [],
      requiredFiles: requiredFiles || []
    });

    await project.save();

    // Populate client details
    await project.populate('clientId', 'name email company');

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'project_created',
      entityType: 'Project',
      entityId: project._id,
      description: `Project "${project.name}" created for ${project.clientId.name}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.status(201).json({
      message: 'Project created successfully',
      project
    });

  } catch (error) {
    console.error('Project creation error:', error);
    res.status(500).json({ message: 'Server error creating project' });
  }
});

// @route   PUT /api/projects/:id
// @desc    Update project
// @access  Private (admin or project owner for limited fields)
router.put('/:id', [
  authenticateToken,
  requireProjectAccess,
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Project name must be between 2 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Valid due date is required'),
  body('budget')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Budget must be a positive number'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Priority must be low, medium, high, or urgent'),
  body('status')
    .optional()
    .isIn(['planning', 'in-progress', 'awaiting-client', 'review', 'completed', 'on-hold'])
    .withMessage('Invalid status'),
  body('progress')
    .optional()
    .isInt({ min: 0, max: 100 })
    .withMessage('Progress must be a whole number from 0 to 100')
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

    const project = req.project;
    const updateFields = {};

    // Determine what fields can be updated based on user role
    if (req.user.role === 'admin') {
      // Admin can update all fields
      if (req.body.name) updateFields.name = req.body.name;
      if (req.body.description !== undefined) updateFields.description = req.body.description;
      if (req.body.dueDate) updateFields.dueDate = req.body.dueDate;
      if (req.body.budget !== undefined) updateFields.budget = req.body.budget;
      if (req.body.priority) updateFields.priority = req.body.priority;
      if (req.body.status) updateFields.status = req.body.status;
      if (req.body.assignedTo) updateFields.assignedTo = req.body.assignedTo;
      if (req.body.progress !== undefined) {
        updateFields.progress = Number(req.body.progress);
        if (updateFields.progress === 100) {
          if (!req.body.status) updateFields.status = 'completed';
          updateFields.completedDate = updateFields.status === 'completed'
            ? (project.completedDate || new Date())
            : null;
        } else {
          if (updateFields.status === 'completed' || (!req.body.status && project.status === 'completed')) {
            updateFields.status = 'in-progress';
          }
          updateFields.completedDate = null;
        }
      }
    } else {
      // Client can only update limited fields
      if (req.body.description !== undefined) updateFields.description = req.body.description;
    }

    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    )
      .populate('clientId', 'name email company')
      .populate('assignedTo', 'name email');

    if (req.user.role === 'admin' && Object.keys(updateFields).length > 0) {
      try {
        await EmailService.sendProjectUpdateEmail(
          updatedProject,
          updatedProject.clientId,
          { description: updateFields.description || '' }
        );
      } catch (emailError) {
        console.error('Failed to send project update email:', emailError);
      }
    }

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'project_updated',
      entityType: 'Project',
      entityId: project._id,
      description: `Project "${project.name}" updated`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      message: 'Project updated successfully',
      project: updatedProject
    });

  } catch (error) {
    console.error('Project update error:', error);
    res.status(500).json({ message: 'Server error updating project' });
  }
});

// @route   DELETE /api/projects/:id
// @desc    Delete project (admin only)
// @access  Private (admin)
router.delete('/:id', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    await Project.findByIdAndDelete(req.params.id);

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'project_deleted',
      entityType: 'Project',
      entityId: project._id,
      description: `Project "${project.name}" deleted`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({ message: 'Project deleted successfully' });

  } catch (error) {
    console.error('Project deletion error:', error);
    res.status(500).json({ message: 'Server error deleting project' });
  }
});

// @route   POST /api/projects/:id/milestones
// @desc    Add milestone to project (admin only)
// @access  Private (admin)
router.post('/:id/milestones', [
  authenticateToken,
  requireAdmin,
  body('title')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Milestone title must be between 2 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('dueDate')
    .isISO8601()
    .withMessage('Valid due date is required')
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

    const project = req.project;
    const { title, description, dueDate } = req.body;

    const milestone = {
      title,
      description,
      dueDate,
      order: project.milestones.length
    };

    project.milestones.push(milestone);
    await project.save();

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'milestone_added',
      entityType: 'Project',
      entityId: project._id,
      description: `Milestone "${title}" added to project "${project.name}"`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      message: 'Milestone added successfully',
      milestone,
      project
    });

  } catch (error) {
    console.error('Milestone addition error:', error);
    res.status(500).json({ message: 'Server error adding milestone' });
  }
});

// @route   PUT /api/projects/:id/milestones/:milestoneId
// @desc    Update milestone (admin only)
// @access  Private (admin)
router.put('/:id/milestones/:milestoneId', [
  authenticateToken,
  requireAdmin,
  body('title')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Milestone title must be between 2 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Valid due date is required'),
  body('completed')
    .optional()
    .isBoolean()
    .withMessage('Completed must be a boolean')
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

    const project = req.project;
    const milestoneId = req.params.milestoneId;
    const milestone = project.milestones.id(milestoneId);

    if (!milestone) {
      return res.status(404).json({ message: 'Milestone not found' });
    }

    // Update milestone fields
    if (req.body.title) milestone.title = req.body.title;
    if (req.body.description !== undefined) milestone.description = req.body.description;
    if (req.body.dueDate) milestone.dueDate = req.body.dueDate;
    if (req.body.completed !== undefined) {
      milestone.completed = req.body.completed;
      milestone.completedDate = req.body.completed ? Date.now() : null;
    }

    await project.save();

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'milestone_updated',
      entityType: 'Project',
      entityId: project._id,
      description: `Milestone "${milestone.title}" updated in project "${project.name}"`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      message: 'Milestone updated successfully',
      milestone,
      project
    });

  } catch (error) {
    console.error('Milestone update error:', error);
    res.status(500).json({ message: 'Server error updating milestone' });
  }
});

// @route   POST /api/projects/:id/comments
// @desc    Add comment to project
// @access  Private (admin or project owner)
router.post('/:id/comments', [
  authenticateToken,
  requireProjectAccess,
  body('content')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Comment content must be between 1 and 1000 characters')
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

    const project = req.project;
    const { content } = req.body;

    const comment = {
      user: req.user._id,
      content
    };

    project.comments.push(comment);
    await project.save();

    // Populate user details for the new comment
    await project.populate('comments.user', 'name email');
    await project.populate('comments.replies.user', 'name email');

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'comment_added',
      entityType: 'Project',
      entityId: project._id,
      description: `Comment added to project "${project.name}"`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      message: 'Comment added successfully',
      comment: project.comments[project.comments.length - 1],
      project
    });

  } catch (error) {
    console.error('Comment addition error:', error);
    res.status(500).json({ message: 'Server error adding comment' });
  }
});

router.post('/:id/comments/:commentId/replies', [
  authenticateToken,
  requireProjectAccess,
  body('content')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Reply must be between 1 and 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const project = req.project;
    const comment = project.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    comment.replies.push({ user: req.user._id, content: req.body.content });
    await project.save();
    await project.populate('comments.user', 'name email');
    await project.populate('comments.replies.user', 'name email');

    await Activity.log({
      user: req.user._id,
      action: 'comment_added',
      entityType: 'Project',
      entityId: project._id,
      description: `Reply added to a comment on project "${project.name}"`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      message: 'Reply added successfully',
      project
    });
  } catch (error) {
    console.error('Comment reply error:', error);
    res.status(500).json({ message: 'Server error adding reply' });
  }
});

router.post('/:id/comments/:commentId/reactions', [
  authenticateToken,
  requireProjectAccess
], async (req, res) => {
  try {
    const project = req.project;
    const comment = project.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    const userId = req.user._id.toString();
    const reactionIndex = comment.reactions.findIndex(
      reaction => reaction.type === 'like' && reaction.user.toString() === userId
    );
    if (reactionIndex === -1) {
      comment.reactions.push({ user: req.user._id, type: 'like' });
    } else {
      comment.reactions.splice(reactionIndex, 1);
    }

    await project.save();
    await project.populate('comments.user', 'name email');
    await project.populate('comments.replies.user', 'name email');

    res.json({
      message: 'Reaction updated successfully',
      project
    });
  } catch (error) {
    console.error('Comment reaction error:', error);
    res.status(500).json({ message: 'Server error updating reaction' });
  }
});

module.exports = router;
