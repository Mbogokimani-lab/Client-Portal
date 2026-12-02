const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Project = require('../models/Project');
const Invoice = require('../models/Invoice');
const Activity = require('../models/Activity');
const {
  authenticateToken,
  requireAdmin
} = require('../middleware/auth');

const router = express.Router();

// Get all users (admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { role, search, isActive, page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    let query = {};

    if (role) query.role = role;
    if (isActive !== undefined) query.isActive = isActive === 'true';
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(query);

    res.json({
      users,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / limit),
        hasNext: skip + users.length < total,
        hasPrev: page > 1
      }
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ message: 'Error fetching users' });
  }
});

// Get all clients (admin only)
router.get('/clients', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { search, isActive, page = 1, limit = 50 } = req.query;
    const skip = (page - 1) * limit;

    let query = { role: 'client' };

    if (isActive !== undefined) query.isActive = isActive === 'true';
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } }
      ];
    }

    const clients = await User.find(query)
      .select('_id name email company phone address isActive createdAt')
      .sort({ name: 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(query);

    res.json({
      clients,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / limit),
        hasNext: skip + clients.length < total,
        hasPrev: page > 1
      }
    });
  } catch (error) {
    console.error('Error fetching clients:', error);
    res.status(500).json({ message: 'Error fetching clients' });
  }
});

// Get single user (admin or own profile)
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    // Users can only access their own profile unless they're admin
    if (req.user.role !== 'admin' && req.params.id !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ message: 'Error fetching user' });
  }
});

// Create new user (admin only)
router.post('/', [
  authenticateToken,
  requireAdmin,
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(['client', 'admin']).withMessage('Invalid role'),
  body('company').optional().trim().isLength({ max: 100 }).withMessage('Company name too long'),
  body('phone').optional().trim().isLength({ max: 20 }).withMessage('Phone number too long'),
  body('address').optional().trim().isLength({ max: 200 }).withMessage('Address too long'),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email: req.body.email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    const userData = {
      name: req.body.name,
      email: req.body.email,
      password: req.body.password,
      role: req.body.role,
      company: req.body.company || '',
      phone: req.body.phone || '',
      address: req.body.address || '',
      isActive: req.body.isActive !== undefined ? req.body.isActive : true
    };

    const user = new User(userData);
    await user.save();

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'user_created',
      entityType: 'User',
      entityId: user._id,
      description: `User "${user.name}" created with role ${user.role}`,
      details: {
        email: user.email,
        company: user.company
      }
    });

    // Return user without password
    const userResponse = user.toObject();
    delete userResponse.password;

    res.status(201).json(userResponse);
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ message: 'Error creating user' });
  }
});

// Update user (admin or own profile)
router.put('/:id', [
  authenticateToken,
  body('name').optional().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Please enter a valid email'),
  body('company').optional().trim().isLength({ max: 100 }).withMessage('Company name too long'),
  body('phone').optional().trim().isLength({ max: 20 }).withMessage('Phone number too long'),
  body('address').optional().trim().isLength({ max: 200 }).withMessage('Address too long'),
  body('avatar').optional().trim().isURL().withMessage('Avatar must be a valid URL'),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check access: admin or own profile
    if (req.user.role !== 'admin' && req.params.id !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Only admins can change role and isActive
    if (req.user.role !== 'admin') {
      delete req.body.role;
      delete req.body.isActive;
    }

    // Check if email is being changed and if it already exists
    if (req.body.email && req.body.email !== user.email) {
      const existingUser = await User.findOne({ email: req.body.email });
      if (existingUser) {
        return res.status(400).json({ message: 'Email already registered' });
      }
    }

    // Update fields
    const updateFields = {};
    if (req.body.name !== undefined) updateFields.name = req.body.name;
    if (req.body.email !== undefined) updateFields.email = req.body.email;
    if (req.body.company !== undefined) updateFields.company = req.body.company;
    if (req.body.phone !== undefined) updateFields.phone = req.body.phone;
    if (req.body.address !== undefined) updateFields.address = req.body.address;
    if (req.body.avatar !== undefined) updateFields.avatar = req.body.avatar;
    if (req.body.role !== undefined) updateFields.role = req.body.role;
    if (req.body.isActive !== undefined) updateFields.isActive = req.body.isActive;

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).select('-password');

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'user_updated',
      entityType: 'User',
      entityId: user._id,
      description: `User "${user.name}" profile updated`,
      details: updateFields
    });

    res.json(updatedUser);
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ message: 'Error updating user' });
  }
});

// Change user password
router.post('/:id/change-password', [
  authenticateToken,
  body('currentPassword').isLength({ min: 1 }).withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const user = await User.findById(req.params.id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check access: admin or own profile
    if (req.user.role !== 'admin' && req.params.id !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Verify current password (unless admin is changing it for someone else)
    if (req.user.role !== 'admin' || req.params.id === req.user._id.toString()) {
      const isPasswordValid = await user.comparePassword(req.body.currentPassword);
      if (!isPasswordValid) {
        return res.status(400).json({ message: 'Current password is incorrect' });
      }
    }

    // Update password
    user.password = req.body.newPassword;
    await user.save();

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'password_changed',
      entityType: 'User',
      entityId: user._id,
      description: `Password changed for user "${user.name}"`,
      details: {
        changedBy: req.user.role === 'admin' ? 'admin' : 'user'
      }
    });

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ message: 'Error changing password' });
  }
});

// Delete user (admin only)
router.delete('/:id', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent admin from deleting themselves
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }

    // Check if user has associated projects or invoices
    const projectCount = await Project.countDocuments({ clientId: user._id });
    const invoiceCount = await Invoice.countDocuments({ clientId: user._id });

    if (projectCount > 0 || invoiceCount > 0) {
      return res.status(400).json({
        message: 'Cannot delete user with associated projects or invoices',
        details: {
          projects: projectCount,
          invoices: invoiceCount
        }
      });
    }

    // Log activity before deletion
    await Activity.log({
      user: req.user._id,
      action: 'user_deleted',
      entityType: 'User',
      entityId: user._id,
      description: `User "${user.name}" deleted`,
      details: {
        email: user.email,
        role: user.role
      }
    });

    await User.findByIdAndDelete(req.params.id);

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ message: 'Error deleting user' });
  }
});

// Deactivate/Reactivate user (admin only)
router.patch('/:id/toggle-status', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Prevent admin from deactivating themselves
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot deactivate your own account' });
    }

    user.isActive = !user.isActive;
    await user.save();

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: user.isActive ? 'user_reactivated' : 'user_deactivated',
      entityType: 'User',
      entityId: user._id,
      description: `User "${user.name}" ${user.isActive ? 'reactivated' : 'deactivated'}`,
      details: {
        email: user.email,
        role: user.role
      }
    });

    res.json({
      message: `User ${user.isActive ? 'reactivated' : 'deactivated'} successfully`,
      isActive: user.isActive
    });
  } catch (error) {
    console.error('Error toggling user status:', error);
    res.status(500).json({ message: 'Error toggling user status' });
  }
});

// Get user statistics (admin only)
router.get('/stats/overview', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const adminUsers = await User.countDocuments({ role: 'admin', isActive: true });
    const clientUsers = await User.countDocuments({ role: 'client', isActive: true });

    const recentRegistrations = await User.find()
      .select('name email role createdAt')
      .sort({ createdAt: -1 })
      .limit(10);

    const userActivity = await Activity.aggregate([
      { $match: { entityType: 'User' } },
      {
        $group: {
          _id: '$action',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    res.json({
      overview: {
        total: totalUsers,
        active: activeUsers,
        inactive: totalUsers - activeUsers,
        admins: adminUsers,
        clients: clientUsers
      },
      recentRegistrations,
      userActivity
    });
  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({ message: 'Error fetching user statistics' });
  }
});

// Get user dashboard data (for admin viewing specific user)
router.get('/:id/dashboard', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get user's projects
    const projects = await Project.find({ clientId: user._id })
      .select('name status progress dueDate')
      .sort({ dueDate: 1 });

    // Get user's invoices
    const invoices = await Invoice.find({ clientId: user._id })
      .select('invoiceNumber amount status dueDate')
      .sort({ dueDate: -1 })
      .limit(10);

    // Get recent activities
    const activities = await Activity.find({ user: user._id })
      .sort({ createdAt: -1 })
      .limit(20);

    // Calculate summary stats
    const totalProjects = projects.length;
    const activeProjects = projects.filter(p => p.status !== 'completed').length;
    const totalInvoices = invoices.length;
    const unpaidInvoices = invoices.filter(i => i.status === 'unpaid').length;
    const totalAmount = invoices.reduce((sum, inv) => sum + inv.amount, 0);
    const unpaidAmount = invoices
      .filter(i => i.status === 'unpaid')
      .reduce((sum, inv) => sum + inv.amount, 0);

    res.json({
      user,
      summary: {
        totalProjects,
        activeProjects,
        totalInvoices,
        unpaidInvoices,
        totalAmount,
        unpaidAmount
      },
      projects,
      invoices,
      activities
    });
  } catch (error) {
    console.error('Error fetching user dashboard:', error);
    res.status(500).json({ message: 'Error fetching user dashboard' });
  }
});

module.exports = router;
