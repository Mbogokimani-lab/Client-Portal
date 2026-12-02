const express = require('express');
const User = require('../models/User');
const Project = require('../models/Project');
const Invoice = require('../models/Invoice');
const File = require('../models/File');
const Activity = require('../models/Activity');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/dashboard
// @desc    Get dashboard statistics based on user role
// @access  Private
router.get('/', authenticateToken, async (req, res) => {
  try {
    let dashboardData = {};

    if (req.user.role === 'admin') {
      // Admin dashboard data
      const [
        totalClients,
        activeProjects,
        pendingPayments,
        recentActivities,
        totalRevenue,
        monthlyRevenue
      ] = await Promise.all([
        User.countDocuments({ role: 'client', isActive: true }),
        Project.countDocuments({ status: { $in: ['in-progress', 'awaiting-client'] } }),
        Invoice.countDocuments({ status: 'unpaid' }),
        Activity.find()
          .populate('user', 'name email')
          .sort({ createdAt: -1 })
          .limit(10),
        Invoice.aggregate([
          { $match: { status: 'paid' } },
          { $group: { _id: null, total: { $sum: '$total' } } }
        ]),
        Invoice.aggregate([
          {
            $match: {
              status: 'paid',
              datePaid: {
                $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
              }
            }
          },
          { $group: { _id: null, total: { $sum: '$total' } } }
        ])
      ]);

      dashboardData = {
        totalClients,
        activeProjects,
        pendingPayments,
        recentActivities,
        totalRevenue: totalRevenue[0]?.total || 0,
        monthlyRevenue: monthlyRevenue[0]?.total || 0,
        role: 'admin'
      };

    } else {
      // Client dashboard data
      const [
        projects,
        invoices,
        recentActivities,
        pendingFiles
      ] = await Promise.all([
        Project.find({ clientId: req.user._id })
          .select('name status progress milestones dueDate')
          .sort({ updatedAt: -1 }),
        Invoice.find({ clientId: req.user._id })
          .select('invoiceNumber total status dueDate projectId')
          .populate('projectId', 'name')
          .sort({ createdAt: -1 }),
        Activity.find({ user: req.user._id })
          .sort({ createdAt: -1 })
          .limit(5),
        Project.find({
          clientId: req.user._id,
          'requiredFiles.uploaded': false
        }).select('name requiredFiles')
      ]);

      // Calculate overall progress
      const totalProgress = projects.reduce((sum, project) => sum + project.progress, 0);
      const averageProgress = projects.length > 0 ? Math.round(totalProgress / projects.length) : 0;

      // Calculate upcoming milestones
      const upcomingMilestones = projects
        .flatMap(project =>
          project.milestones
            .filter(milestone => !milestone.completed && milestone.date > new Date())
            .map(milestone => ({
              ...milestone.toObject(),
              projectName: project.name
            }))
        )
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 5);

      // Calculate invoice summary
      const totalInvoiced = invoices.reduce((sum, invoice) => sum + invoice.total, 0);
      const totalPaid = invoices
        .filter(invoice => invoice.status === 'paid')
        .reduce((sum, invoice) => sum + invoice.total, 0);
      const totalPending = totalInvoiced - totalPaid;

      dashboardData = {
        projects,
        invoices,
        recentActivities,
        pendingFiles,
        averageProgress,
        upcomingMilestones,
        totalInvoiced,
        totalPaid,
        totalPending,
        role: 'client'
      };
    }

    res.json({ dashboardData });

  } catch (error) {
    console.error('Dashboard fetch error:', error);
    res.status(500).json({ message: 'Server error fetching dashboard data' });
  }
});

// @route   GET /api/dashboard/activity
// @desc    Get recent activity for user
// @access  Private
router.get('/activity', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    let query = {};
    if (req.user.role === 'client') {
      query.user = req.user._id;
    }

    const activities = await Activity.find(query)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Activity.countDocuments(query);

    res.json({
      activities,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Activity fetch error:', error);
    res.status(500).json({ message: 'Server error fetching activities' });
  }
});

// @route   GET /api/dashboard/notifications
// @desc    Get user notifications
// @access  Private
router.get('/notifications', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    let query = { user: req.user._id };
    if (req.user.role === 'admin') {
      // Admins can see system-wide notifications
      query = { $or: [{ user: req.user._id }, { user: { $exists: false } }] };
    } else {
      const projectIds = await Project.find({ clientId: req.user._id }).distinct('_id');
      query = {
        $or: [
          { user: req.user._id },
          { entityType: 'Project', entityId: { $in: projectIds } }
        ]
      };
    }

    const notifications = await Activity.find(query)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Activity.countDocuments(query);

    res.json({
      notifications,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Notifications fetch error:', error);
    res.status(500).json({ message: 'Server error fetching notifications' });
  }
});

module.exports = router;
