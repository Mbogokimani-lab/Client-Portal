const express = require('express');
const User = require('../models/User');
const Project = require('../models/Project');
const Invoice = require('../models/Invoice');
const File = require('../models/File');
const Activity = require('../models/Activity');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/statistics/overview
// @desc    Get overview statistics (admin only)
// @access  Private (admin)
router.get('/overview', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const [
      totalClients,
      totalProjects,
      totalInvoices,
      totalFiles,
      totalRevenue,
      activeProjects,
      pendingInvoices,
      recentActivities
    ] = await Promise.all([
      User.countDocuments({ role: 'client' }),
      Project.countDocuments(),
      Invoice.countDocuments(),
      File.countDocuments(),
      Invoice.aggregate([
        { $match: { status: 'paid' } },
        { $group: { _id: null, total: { $sum: '$total' } } }
      ]),
      Project.countDocuments({ status: { $in: ['in-progress', 'awaiting-client'] } }),
      Invoice.countDocuments({ status: 'unpaid' }),
      Activity.countDocuments({ createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } })
    ]);

    res.json({
      overview: {
        totalClients,
        totalProjects,
        totalInvoices,
        totalFiles,
        totalRevenue: totalRevenue[0]?.total || 0,
        activeProjects,
        pendingInvoices,
        recentActivities
      }
    });

  } catch (error) {
    console.error('Overview statistics error:', error);
    res.status(500).json({ message: 'Server error fetching overview statistics' });
  }
});

// @route   GET /api/statistics/revenue
// @desc    Get revenue statistics (admin only)
// @access  Private (admin)
router.get('/revenue', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const { period = 'monthly', year = new Date().getFullYear() } = req.query;

    let revenueData = [];

    if (period === 'monthly') {
      // Monthly revenue for the specified year
      revenueData = await Invoice.aggregate([
        {
          $match: {
            status: 'paid',
            datePaid: {
              $gte: new Date(year, 0, 1),
              $lt: new Date(year + 1, 0, 1)
            }
          }
        },
        {
          $group: {
            _id: { $month: '$datePaid' },
            total: { $sum: '$total' },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]);

      // Fill in missing months with zero
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];

      const filledData = monthNames.map((month, index) => {
        const monthData = revenueData.find(item => item._id === index + 1);
        return {
          month: month,
          revenue: monthData?.total || 0,
          count: monthData?.count || 0
        };
      });

      revenueData = filledData;

    } else if (period === 'yearly') {
      // Yearly revenue for the last 5 years
      const currentYear = new Date().getFullYear();
      revenueData = await Invoice.aggregate([
        {
          $match: {
            status: 'paid',
            datePaid: {
              $gte: new Date(currentYear - 4, 0, 1)
            }
          }
        },
        {
          $group: {
            _id: { $year: '$datePaid' },
            total: { $sum: '$total' },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]);

      revenueData = revenueData.map(item => ({
        year: item._id,
        revenue: item.total,
        count: item.count
      }));
    }

    // Get top clients by revenue
    const topClients = await Invoice.aggregate([
      { $match: { status: 'paid' } },
      {
        $group: {
          _id: '$clientId',
          totalRevenue: { $sum: '$total' },
          invoiceCount: { $sum: 1 }
        }
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'client'
        }
      },
      { $unwind: '$client' },
      {
        $project: {
          clientName: '$client.name',
          clientEmail: '$client.email',
          totalRevenue: 1,
          invoiceCount: 1
        }
      }
    ]);

    res.json({
      revenue: {
        period,
        data: revenueData,
        topClients
      }
    });

  } catch (error) {
    console.error('Revenue statistics error:', error);
    res.status(500).json({ message: 'Server error fetching revenue statistics' });
  }
});

// @route   GET /api/statistics/projects
// @desc    Get project statistics (admin only)
// @access  Private (admin)
router.get('/projects', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const [
      statusDistribution,
      progressDistribution,
      priorityDistribution,
      monthlyProjects,
      topPerformingClients
    ] = await Promise.all([
      // Project status distribution
      Project.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } }
      ]),

      // Project progress distribution
      Project.aggregate([
        {
          $group: {
            _id: {
              $switch: {
                branches: [
                  { case: { $lt: ['$progress', 25] }, then: '0-24%' },
                  { case: { $lt: ['$progress', 50] }, then: '25-49%' },
                  { case: { $lt: ['$progress', 75] }, then: '50-74%' },
                  { case: { $lt: ['$progress', 100] }, then: '75-99%' }
                ],
                default: '100%'
              }
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),

      // Project priority distribution
      Project.aggregate([
        {
          $group: {
            _id: '$priority',
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } }
      ]),

      // Monthly project creation
      Project.aggregate([
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' }
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
        { $limit: 12 }
      ]),

      // Top performing clients by project count
      Project.aggregate([
        {
          $group: {
            _id: '$clientId',
            projectCount: { $sum: 1 },
            totalProgress: { $sum: '$progress' }
          }
        },
        { $sort: { projectCount: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'client'
          }
        },
        { $unwind: '$client' },
        {
          $project: {
            clientName: '$client.name',
            clientEmail: '$client.email',
            projectCount: 1,
            averageProgress: { $divide: ['$totalProgress', '$projectCount'] }
          }
        }
      ])
    ]);

    res.json({
      projects: {
        statusDistribution,
        progressDistribution,
        priorityDistribution,
        monthlyProjects,
        topPerformingClients
      }
    });

  } catch (error) {
    console.error('Project statistics error:', error);
    res.status(500).json({ message: 'Server error fetching project statistics' });
  }
});

// @route   GET /api/statistics/activity
// @desc    Get activity statistics (admin only)
// @access  Private (admin)
router.get('/activity', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date(Date.now() - parseInt(days) * 24 * 60 * 60 * 1000);

    const [
      activityByType,
      activityByUser,
      dailyActivity,
      topActions
    ] = await Promise.all([
      // Activity by entity type
      Activity.aggregate([
        {
          $match: {
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: '$entityType',
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } }
      ]),

      // Activity by user
      Activity.aggregate([
        {
          $match: {
            createdAt: { $gte: startDate },
            user: { $exists: true }
          }
        },
        {
          $group: {
            _id: '$user',
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'user'
          }
        },
        { $unwind: '$user' },
        {
          $project: {
            userName: '$user.name',
            userEmail: '$user.email',
            count: 1
          }
        }
      ]),

      // Daily activity
      Activity.aggregate([
        {
          $match: {
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
              day: { $dayOfMonth: '$createdAt' }
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
      ]),

      // Top actions
      Activity.aggregate([
        {
          $match: {
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: '$action',
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ])
    ]);

    res.json({
      activity: {
        period: `${days} days`,
        activityByType,
        activityByUser,
        dailyActivity,
        topActions
      }
    });

  } catch (error) {
    console.error('Activity statistics error:', error);
    res.status(500).json({ message: 'Server error fetching activity statistics' });
  }
});

// @route   GET /api/statistics/performance
// @desc    Get performance metrics (admin only)
// @access  Private (admin)
router.get('/performance', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const { period = 'monthly' } = req.query;
    const currentDate = new Date();
    let startDate;

    if (period === 'monthly') {
      startDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    } else if (period === 'quarterly') {
      const quarter = Math.floor(currentDate.getMonth() / 3);
      startDate = new Date(currentDate.getFullYear(), quarter * 3, 1);
    } else if (period === 'yearly') {
      startDate = new Date(currentDate.getFullYear(), 0, 1);
    }

    const [
      projectCompletionRate,
      averageProjectDuration,
      invoicePaymentRate,
      averagePaymentTime,
      clientSatisfaction
    ] = await Promise.all([
      // Project completion rate
      Project.aggregate([
        {
          $match: {
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            completed: {
              $sum: {
                $cond: [{ $eq: ['$status', 'completed'] }, 1, 0]
              }
            }
          }
        }
      ]),

      // Average project duration
      Project.aggregate([
        {
          $match: {
            status: 'completed',
            completedAt: { $exists: true },
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: null,
            averageDuration: {
              $avg: {
                $divide: [
                  { $subtract: ['$completedAt', '$createdAt'] },
                  1000 * 60 * 60 * 24 // Convert to days
                ]
              }
            }
          }
        }
      ]),

      // Invoice payment rate
      Invoice.aggregate([
        {
          $match: {
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            paid: {
              $sum: {
                $cond: [{ $eq: ['$status', 'paid'] }, 1, 0]
              }
            }
          }
        }
      ]),

      // Average payment time
      Invoice.aggregate([
        {
          $match: {
            status: 'paid',
            datePaid: { $exists: true },
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: null,
            averagePaymentTime: {
              $avg: {
                $divide: [
                  { $subtract: ['$datePaid', '$createdAt'] },
                  1000 * 60 * 60 * 24 // Convert to days
                ]
              }
            }
          }
        }
      ]),

      // Client satisfaction (based on project completion and file uploads)
      Project.aggregate([
        {
          $match: {
            clientId: { $exists: true },
            createdAt: { $gte: startDate }
          }
        },
        {
          $lookup: {
            from: 'files',
            localField: '_id',
            foreignField: 'projectId',
            as: 'files'
          }
        },
        {
          $group: {
            _id: '$clientId',
            projectCount: { $sum: 1 },
            completedProjects: {
              $sum: {
                $cond: [{ $eq: ['$status', 'completed'] }, 1, 0]
              }
            },
            fileCount: { $sum: { $size: '$files' } }
          }
        },
        {
          $group: {
            _id: null,
            averageCompletionRate: {
              $avg: {
                $divide: ['$completedProjects', '$projectCount']
              }
            },
            averageFileCount: { $avg: '$fileCount' }
          }
        }
      ])
    ]);

    const performance = {
      period,
      projectCompletionRate: projectCompletionRate[0] ? 
        (projectCompletionRate[0].completed / projectCompletionRate[0].total * 100).toFixed(2) : 0,
      averageProjectDuration: averageProjectDuration[0]?.averageDuration?.toFixed(1) || 0,
      invoicePaymentRate: invoicePaymentRate[0] ? 
        (invoicePaymentRate[0].paid / invoicePaymentRate[0].total * 100).toFixed(2) : 0,
      averagePaymentTime: averagePaymentTime[0]?.averagePaymentTime?.toFixed(1) || 0,
      clientSatisfaction: {
        completionRate: clientSatisfaction[0]?.averageCompletionRate * 100 || 0,
        averageFileCount: clientSatisfaction[0]?.averageFileCount || 0
      }
    };

    res.json({ performance });

  } catch (error) {
    console.error('Performance statistics error:', error);
    res.status(500).json({ message: 'Server error fetching performance statistics' });
  }
});

module.exports = router;
