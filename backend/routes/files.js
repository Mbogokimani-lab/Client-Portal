const express = require('express');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { body, validationResult } = require('express-validator');
const File = require('../models/File');
const Project = require('../models/Project');
const Activity = require('../models/Activity');
const {
  authenticateToken,
  requireAdmin,
  requireProjectAccess
} = require('../middleware/auth');

const router = express.Router();

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow common file types
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain', 'application/zip', 'application/x-rar-compressed'
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'), false);
    }
  }
}).array('files', 10);

// Wrapper for multer to handle errors
const uploadMiddleware = (req, res, next) => {
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File too large. Maximum size is 10MB.' });
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({ message: 'Too many files. Maximum is 10 files.' });
      }
      return res.status(400).json({ message: 'File upload error: ' + err.message });
    } else if (err) {
      return res.status(400).json({ message: 'File validation error: ' + err.message });
    }
    next();
  });
};

// Test route to verify file upload functionality
router.get('/test', authenticateToken, (req, res) => {
  res.json({
    message: 'File routes are working',
    cloudinaryConfigured: !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET),
    user: req.user._id,
    role: req.user.role
  });
});

// Get all files (admin) or project-specific files (client)
router.get('/', authenticateToken, async (req, res) => {
  try {
    let files;

    if (req.user.role === 'admin') {
      // Admin can see all files
      const { projectId, category, search } = req.query;
      let query = {};

      if (projectId) query.projectId = projectId;
      if (category) query.category = category;
      if (search) {
        query.$or = [
          { filename: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } }
        ];
      }

      files = await File.find(query)
        .populate('projectId', 'name')
        .populate('uploadedBy', 'name')
        .sort({ createdAt: -1 });
    } else {
      // Client can only see files from their projects
      const userProjects = await Project.find({ clientId: req.user._id }).select('_id');
      const projectIds = userProjects.map(p => p._id);

      files = await File.find({ projectId: { $in: projectIds } })
        .populate('projectId', 'name')
        .populate('uploadedBy', 'name')
        .sort({ createdAt: -1 });
    }

    res.json(files);
  } catch (error) {
    console.error('Error fetching files:', error);
    res.status(500).json({ message: 'Error fetching files' });
  }
});

// Get single file
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const file = await File.findById(req.params.id)
      .populate('projectId', 'name clientId')
      .populate('uploadedBy', 'name');

    if (!file) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Check access: admin or file belongs to user's project
    if (req.user.role !== 'admin' && file.projectId.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Increment download count
    await file.incrementDownloadCount();

    res.json(file);
  } catch (error) {
    console.error('Error fetching file:', error);
    res.status(500).json({ message: 'Error fetching file' });
  }
});

// Upload file
router.post('/', [
  authenticateToken,
  uploadMiddleware, // Use the new uploadMiddleware
  body('projectId').optional().isMongoId().withMessage('Invalid project ID'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description too long'),
  body('category').optional().isIn(['document', 'image', 'video', 'audio', 'archive', 'other']).withMessage('Invalid category'),
  body('tags').optional().custom((value) => {
    if (Array.isArray(value)) {
      return true;
    }
    if (typeof value === 'string') {
      // Convert comma-separated string to array
      return value.split(',').map(tag => tag.trim()).filter(tag => tag);
    }
    return false;
  }).withMessage('Tags must be an array or comma-separated string'),
  body('isPublic').optional().isBoolean().withMessage('isPublic must be boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded' });
    }

    // Check if project exists and user has access
    if (req.body.projectId) {
      const project = await Project.findById(req.body.projectId);
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }

      if (req.user.role !== 'admin' && project.clientId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied to project' });
      }
    }

    const uploadedFiles = [];

    // Process each uploaded file
    for (let i = 0; i < req.files.length; i++) {
      const file = req.files[i];
      console.log(`Processing file ${i + 1}/${req.files.length}: ${file.originalname}`);

      try {
        // Upload to Cloudinary
        let result;

        if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
          // Use Cloudinary if configured
          console.log('Using Cloudinary for file:', file.originalname);
          result = await new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
              {
                resource_type: 'auto',
                folder: 'evo-tech-portal',
                public_id: `${Date.now()}_${file.originalname.replace(/\.[^/.]+$/, '')}`,
              },
              (error, result) => {
                if (error) reject(error);
                else resolve(result);
              }
            );

            uploadStream.end(file.buffer);
          });
          console.log('Cloudinary upload successful for:', file.originalname);
        } else {
          // Fallback: Store file info locally (for development/testing)
          console.log('Using local fallback for file:', file.originalname);
          result = {
            secure_url: `/uploads/${Date.now()}_${file.originalname}`,
            public_id: `local_${Date.now()}_${file.originalname}`
          };
        }

        console.log('Creating file record for:', file.originalname);

        // Create file record
        const fileData = {
          filename: file.originalname,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          url: result.secure_url,
          cloudinaryId: result.public_id,
          projectId: req.body.projectId || null,
          uploadedBy: req.user._id,
          category: req.body.category || 'other',
          tags: Array.isArray(req.body.tags) ? req.body.tags :
            (typeof req.body.tags === 'string' ? req.body.tags.split(',').map(tag => tag.trim()).filter(tag => tag) : []),
          description: req.body.description || '',
          isPublic: req.body.isPublic || false
        };

        console.log('Saving file to database:', file.originalname);
        const newFile = new File(fileData);
        await newFile.save();
        console.log('File saved to database:', file.originalname);

        // Log activity
        try {
          console.log('Logging activity for file:', file.originalname);
          await Activity.log({
            user: req.user._id,
            action: 'file_uploaded',
            entityType: 'File',
            entityId: newFile._id,
            description: `File "${file.originalname}" uploaded`,
            details: {
              projectId: req.body.projectId,
              size: file.size,
              category: fileData.category
            }
          });
          console.log('Activity logged successfully for file:', file.originalname);
        } catch (activityError) {
          console.error('Failed to log activity for file:', file.originalname, activityError);
          // Don't fail the upload if activity logging fails
        }

        // Populate references
        console.log('Populating references for file:', file.originalname);
        if (newFile.projectId) {
          await newFile.populate('projectId', 'name');
        }
        await newFile.populate('uploadedBy', 'name');

        uploadedFiles.push(newFile);
        console.log('File processing completed successfully:', file.originalname);
      } catch (fileError) {
        console.error(`Error processing file ${file.originalname}:`, fileError);
        console.error('File error stack:', fileError.stack);
        // Continue with other files even if one fails
        continue;
      }
    }

    if (uploadedFiles.length === 0) {
      return res.status(500).json({ message: 'No files were successfully uploaded' });
    }

    res.status(201).json(uploadedFiles);
  } catch (error) {
    console.error('Error uploading files:', error);
    console.error('Error stack:', error.stack);
    console.error('Request body:', req.body);
    console.error('Request files:', req.files ? req.files.map(f => ({ name: f.originalname, size: f.size, mimetype: f.mimetype })) : 'No files');
    res.status(500).json({ message: 'Error uploading files', error: error.message });
  }
});

// Update file metadata
router.put('/:id', [
  authenticateToken,
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description too long'),
  body('category').optional().isIn(['document', 'image', 'video', 'audio', 'archive', 'other']).withMessage('Invalid category'),
  body('tags').optional().isArray().withMessage('Tags must be an array'),
  body('isPublic').optional().isBoolean().withMessage('isPublic must be boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const file = await File.findById(req.params.id);
    if (!file) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Check access: admin or file belongs to user's project
    if (req.user.role !== 'admin') {
      if (file.projectId) {
        const project = await Project.findById(file.projectId);
        if (!project || project.clientId.toString() !== req.user._id.toString()) {
          return res.status(403).json({ message: 'Access denied' });
        }
      } else {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    // Update fields
    const updateFields = {};
    if (req.body.description !== undefined) updateFields.description = req.body.description;
    if (req.body.category !== undefined) updateFields.category = req.body.category;
    if (req.body.tags !== undefined) updateFields.tags = req.body.tags;
    if (req.body.isPublic !== undefined) updateFields.isPublic = req.body.isPublic;

    const updatedFile = await File.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    ).populate('projectId', 'name').populate('uploadedBy', 'name');

    // Log activity
    await Activity.log({
      user: req.user._id,
      action: 'file_updated',
      entityType: 'File',
      entityId: file._id,
      description: `File "${file.filename}" metadata updated`,
      details: updateFields
    });

    res.json(updatedFile);
  } catch (error) {
    console.error('Error updating file:', error);
    res.status(500).json({ message: 'Error updating file' });
  }
});

// Delete file
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const file = await File.findById(req.params.id);
    if (!file) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Check access: admin or file belongs to user's project
    if (req.user.role !== 'admin') {
      if (file.projectId) {
        const project = await Project.findById(file.projectId);
        if (!project || project.clientId.toString() !== req.user._id.toString()) {
          return res.status(403).json({ message: 'Access denied' });
        }
      } else {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    // Delete from Cloudinary
    try {
      await cloudinary.uploader.destroy(file.cloudinaryId);
    } catch (cloudinaryError) {
      console.error('Error deleting from Cloudinary:', cloudinaryError);
      // Continue with local deletion even if Cloudinary fails
    }

    // Log activity before deletion
    await Activity.log({
      user: req.user._id,
      action: 'file_deleted',
      entityType: 'File',
      entityId: file._id,
      description: `File "${file.filename}" deleted`,
      details: {
        projectId: file.projectId,
        size: file.size,
        category: file.category
      }
    });

    // Delete from database
    await File.findByIdAndDelete(req.params.id);

    res.json({ message: 'File deleted successfully' });
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ message: 'Error deleting file' });
  }
});

// Get files by project
router.get('/project/:projectId', authenticateToken, async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check access: admin or project belongs to user
    if (req.user.role !== 'admin' && project.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const files = await File.find({ projectId: req.params.projectId })
      .populate('uploadedBy', 'name')
      .sort({ createdAt: -1 });

    res.json(files);
  } catch (error) {
    console.error('Error fetching project files:', error);
    res.status(500).json({ message: 'Error fetching project files' });
  }
});

// Get file statistics (admin only)
router.get('/stats/overview', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const stats = await File.aggregate([
      {
        $group: {
          _id: null,
          totalFiles: { $sum: 1 },
          totalSize: { $sum: '$size' },
          avgFileSize: { $avg: '$size' }
        }
      }
    ]);

    const categoryStats = await File.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          totalSize: { $sum: '$size' }
        }
      },
      { $sort: { count: -1 } }
    ]);

    const recentUploads = await File.find()
      .populate('uploadedBy', 'name')
      .populate('projectId', 'name')
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      overview: stats[0] || { totalFiles: 0, totalSize: 0, avgFileSize: 0 },
      categoryStats,
      recentUploads
    });
  } catch (error) {
    console.error('Error fetching file stats:', error);
    res.status(500).json({ message: 'Error fetching file statistics' });
  }
});

// Download file
router.get('/:id/download', authenticateToken, async (req, res) => {
  try {
    const file = await File.findById(req.params.id);
    if (!file) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Check access: admin or file belongs to user's project
    if (req.user.role !== 'admin') {
      const project = await Project.findById(file.projectId);
      if (!project || project.clientId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    // Log download activity
    await Activity.log({
      user: req.user._id,
      action: 'file_downloaded',
      entityType: 'File',
      entityId: file._id,
      description: `File "${file.filename}" downloaded`,
      details: {
        projectId: file.projectId,
        size: file.size,
        category: file.category
      }
    });

    // For now, return the file URL (in production, you might want to stream the file)
    res.json({
      downloadUrl: file.url,
      filename: file.filename,
      message: 'File ready for download'
    });
  } catch (error) {
    console.error('Error downloading file:', error);
    res.status(500).json({ message: 'Error downloading file' });
  }
});

module.exports = router;
