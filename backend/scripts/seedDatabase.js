const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import models
const User = require('../models/User');
const Project = require('../models/Project');
const Invoice = require('../models/Invoice');
const File = require('../models/File');
const Activity = require('../models/Activity');

// Sample data
const sampleUsers = [
  {
    name: 'Admin User',
    email: 'admin@evotech.com',
    password: 'admin123',
    role: 'admin',
    company: 'Evo Tech',
    phone: '+1-555-0123',
    isActive: true
  },
  {
    name: 'John Client',
    email: 'john@client.com',
    password: 'client123',
    role: 'client',
    company: 'Client Corp',
    phone: '+1-555-0124',
    isActive: true
  },
  {
    name: 'Sarah Client',
    email: 'sarah@client.com',
    password: 'client123',
    role: 'client',
    company: 'Client Inc',
    phone: '+1-555-0125',
    isActive: true
  }
];

const sampleProjects = [
  {
    name: 'Website Redesign',
    description: 'Complete redesign of company website with modern UI/UX',
    status: 'in-progress',
    progress: 65,
    priority: 'high',
    budget: 15000,
    startDate: new Date('2024-01-15'),
    dueDate: new Date('2024-03-15'),
    milestones: [
      { title: 'Design Approval', completed: true, date: new Date('2024-01-30') },
      { title: 'Development Start', completed: true, date: new Date('2024-02-01') },
      { title: 'Testing Phase', completed: false, date: new Date('2024-02-28') },
      { title: 'Launch', completed: false, date: new Date('2024-03-15') }
    ],
    requiredFiles: [
      { name: 'Brand Guidelines', uploaded: true, url: 'https://example.com/brand.pdf' },
      { name: 'Content Assets', uploaded: false, url: '' }
    ],
    tags: ['web-design', 'ui-ux', 'responsive']
  },
  {
    name: 'Mobile App Development',
    description: 'iOS and Android app for customer management',
    status: 'awaiting-client',
    progress: 30,
    priority: 'medium',
    budget: 25000,
    startDate: new Date('2024-02-01'),
    dueDate: new Date('2024-05-01'),
    milestones: [
      { title: 'Requirements Gathering', completed: true, date: new Date('2024-02-15') },
      { title: 'Wireframing', completed: true, date: new Date('2024-02-28') },
      { title: 'Development', completed: false, date: new Date('2024-04-01') },
      { title: 'Testing & Launch', completed: false, date: new Date('2024-05-01') }
    ],
    requiredFiles: [
      { name: 'App Requirements', uploaded: true, url: 'https://example.com/requirements.pdf' },
      { name: 'Design Mockups', uploaded: false, url: '' }
    ],
    tags: ['mobile', 'ios', 'android']
  }
];

const sampleInvoices = [
  {
    invoiceNumber: 'INV-001',
    status: 'sent',
    items: [
      { description: 'Website Design Phase 1', quantity: 1, unitPrice: 5000, amount: 5000 },
      { description: 'Development Setup', quantity: 1, unitPrice: 2000, amount: 2000 }
    ],
    subtotal: 7000,
    taxRate: 8.5,
    taxAmount: 595,
    total: 7595,
    dueDate: new Date('2024-03-01'),
    notes: 'Payment due within 30 days',
    terms: 'Net 30'
  },
  {
    invoiceNumber: 'INV-002',
    status: 'unpaid',
    items: [
      { description: 'Mobile App Development', quantity: 1, unitPrice: 15000, amount: 15000 },
      { description: 'UI/UX Design', quantity: 1, unitPrice: 5000, amount: 5000 }
    ],
    subtotal: 20000,
    taxRate: 8.5,
    taxAmount: 1700,
    total: 21700,
    dueDate: new Date('2024-04-01'),
    notes: '50% upfront payment required',
    terms: '50% upfront, 50% on completion'
  }
];

const sampleFiles = [
  {
    filename: 'brand-guidelines.pdf',
    originalName: 'Brand Guidelines.pdf',
    mimeType: 'application/pdf',
    size: 2048576,
    url: 'https://res.cloudinary.com/example/raw/upload/v123/brand-guidelines.pdf',
    cloudinaryId: 'brand-guidelines',
    category: 'design',
    description: 'Company brand guidelines and style guide',
    tags: ['brand', 'design', 'guidelines'],
    isPublic: true
  },
  {
    filename: 'requirements-doc.docx',
    originalName: 'App Requirements.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: 1048576,
    url: 'https://res.cloudinary.com/example/raw/upload/v123/requirements-doc.docx',
    cloudinaryId: 'requirements-doc',
    category: 'documentation',
    description: 'Mobile app requirements and specifications',
    tags: ['requirements', 'specifications', 'mobile'],
    isPublic: false
  }
];

async function seedDatabase() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Clear existing data
    await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      Invoice.deleteMany({}),
      File.deleteMany({}),
      Activity.deleteMany({})
    ]);
    console.log('Cleared existing data');

    // Create users
    const createdUsers = [];
    for (const userData of sampleUsers) {
      const hashedPassword = await bcrypt.hash(userData.password, 12);
      const user = new User({
        ...userData,
        password: hashedPassword
      });
      const savedUser = await user.save();
      createdUsers.push(savedUser);
      console.log(`Created user: ${savedUser.name} (${savedUser.email})`);
    }

    // Get admin and client users
    const adminUser = createdUsers.find(u => u.role === 'admin');
    const clientUsers = createdUsers.filter(u => u.role === 'client');

    // Create projects
    const createdProjects = [];
    for (let i = 0; i < sampleProjects.length; i++) {
      const projectData = sampleProjects[i];
      const project = new Project({
        ...projectData,
        clientId: clientUsers[i % clientUsers.length]._id
      });
      const savedProject = await project.save();
      createdProjects.push(savedProject);
      console.log(`Created project: ${savedProject.name}`);
    }

    // Create invoices
    const createdInvoices = [];
    for (let i = 0; i < sampleInvoices.length; i++) {
      const invoiceData = sampleInvoices[i];
      const invoice = new Invoice({
        ...invoiceData,
        clientId: clientUsers[i % clientUsers.length]._id,
        projectId: createdProjects[i % createdProjects.length]._id,
        sentBy: adminUser._id
      });
      const savedInvoice = await invoice.save();
      createdInvoices.push(savedInvoice);
      console.log(`Created invoice: ${savedInvoice.invoiceNumber}`);
    }

    // Create files
    const createdFiles = [];
    for (let i = 0; i < sampleFiles.length; i++) {
      const fileData = sampleFiles[i];
      const file = new File({
        ...fileData,
        projectId: createdProjects[i % createdProjects.length]._id,
        uploadedBy: adminUser._id
      });
      const savedFile = await file.save();
      createdFiles.push(savedFile);
      console.log(`Created file: ${savedFile.filename}`);
    }

    // Create sample activities
    const activities = [
      {
        user: adminUser._id,
        action: 'user_created',
        entityType: 'User',
        entityId: adminUser._id,
        description: 'Admin user account created',
        details: { role: 'admin' }
      },
      {
        user: clientUsers[0]._id,
        action: 'user_registered',
        entityType: 'User',
        entityId: clientUsers[0]._id,
        description: 'Client user registered',
        details: { role: 'client' }
      },
      {
        user: adminUser._id,
        action: 'project_created',
        entityType: 'Project',
        entityId: createdProjects[0]._id,
        description: `Project "${createdProjects[0].name}" created`,
        details: { projectName: createdProjects[0].name }
      },
      {
        user: adminUser._id,
        action: 'invoice_created',
        entityType: 'Invoice',
        entityId: createdInvoices[0]._id,
        description: `Invoice ${createdInvoices[0].invoiceNumber} created`,
        details: { invoiceNumber: createdInvoices[0].invoiceNumber }
      }
    ];

    for (const activityData of activities) {
      const activity = new Activity(activityData);
      await activity.save();
    }
    console.log('Created sample activities');

    console.log('\n✅ Database seeded successfully!');
    console.log('\nDefault accounts:');
    console.log('Admin: admin@evotech.com / admin123');
    console.log('Client: john@client.com / client123');
    console.log('Client: sarah@client.com / client123');

  } catch (error) {
    console.error('Error seeding database:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

// Run seeder if called directly
if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;
