const assert = require('node:assert/strict');
const { test } = require('node:test');
const mongoose = require('mongoose');
const Project = require('../models/Project');
const Activity = require('../models/Activity');
const EmailService = require('../services/emailService');
const projectsRouter = require('../routes/projects');

const getRouteHandler = (method, path) => {
  const layer = projectsRouter.stack.find(
    item => item.route && item.route.path === path && item.route.methods[method]
  );
  assert.ok(layer, `Expected ${method.toUpperCase()} ${path} route`);
  return layer.route.stack[layer.route.stack.length - 1].handle;
};

const createResponse = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

const createRequest = (overrides = {}) => ({
  body: {},
  params: { id: new mongoose.Types.ObjectId().toString() },
  user: { _id: new mongoose.Types.ObjectId(), role: 'admin' },
  ip: '127.0.0.1',
  get: () => 'test',
  ...overrides
});

test('project creation persists the selected status', async () => {
  const originalSave = Project.prototype.save;
  const originalPopulate = Project.prototype.populate;
  const originalActivityLog = Activity.log;
  const clientId = new mongoose.Types.ObjectId();

  try {
    Project.prototype.save = async function () { return this; };
    Project.prototype.populate = async function () {
      Object.defineProperty(this, 'clientId', {
        configurable: true,
        value: { _id: clientId, name: 'Test Client' }
      });
      return this;
    };
    Activity.log = async () => {};

    const handler = getRouteHandler('post', '/');
    const response = createResponse();
    await handler(createRequest({
      body: {
        name: 'Test Project',
        clientId: clientId.toString(),
        status: 'in-progress',
        dueDate: new Date().toISOString()
      }
    }), response);

    assert.equal(response.statusCode, 201);
    assert.equal(response.body.project.status, 'in-progress');
  } finally {
    Project.prototype.save = originalSave;
    Project.prototype.populate = originalPopulate;
    Activity.log = originalActivityLog;
  }
});

test('explicit project status is not overwritten by 100 percent progress', async () => {
  const originalFindByIdAndUpdate = Project.findByIdAndUpdate;
  const originalActivityLog = Activity.log;
  const originalSendProjectUpdateEmail = EmailService.sendProjectUpdateEmail;
  let savedFields;

  try {
    Project.findByIdAndUpdate = (id, fields) => {
      savedFields = fields;
      return {
        populate() { return this; },
        then(resolve, reject) {
          return Promise.resolve({ name: 'Test Project', clientId: {} }).then(resolve, reject);
        }
      };
    };
    Activity.log = async () => {};
    EmailService.sendProjectUpdateEmail = async () => {};

    const handler = getRouteHandler('put', '/:id');
    const response = createResponse();
    await handler(createRequest({
      body: { status: 'in-progress', progress: 100 },
      project: { name: 'Test Project', status: 'completed', completedDate: null }
    }), response);

    assert.equal(response.statusCode, 200);
    assert.equal(savedFields.status, 'in-progress');
    assert.equal(savedFields.progress, 100);
    assert.equal(savedFields.completedDate, null);
  } finally {
    Project.findByIdAndUpdate = originalFindByIdAndUpdate;
    Activity.log = originalActivityLog;
    EmailService.sendProjectUpdateEmail = originalSendProjectUpdateEmail;
  }
});

test('project comments support replies and a toggleable like', async () => {
  const originalSave = Project.prototype.save;
  const originalPopulate = Project.prototype.populate;
  const originalActivityLog = Activity.log;
  const userId = new mongoose.Types.ObjectId();
  const project = new Project({
    name: 'Test Project',
    clientId: new mongoose.Types.ObjectId(),
    dueDate: new Date()
  });
  project.comments.push({ user: new mongoose.Types.ObjectId(), content: 'Initial comment' });
  const commentId = project.comments[0]._id.toString();

  try {
    Project.prototype.save = async function () { return this; };
    Project.prototype.populate = async function () { return this; };
    Activity.log = async () => {};

    const replyHandler = getRouteHandler('post', '/:id/comments/:commentId/replies');
    const replyResponse = createResponse();
    await replyHandler(createRequest({
      body: { content: 'A helpful reply' },
      params: { id: project._id.toString(), commentId },
      project,
      user: { _id: userId, role: 'admin' }
    }), replyResponse);

    assert.equal(replyResponse.statusCode, 200);
    assert.equal(project.comments[0].replies.length, 1);
    assert.equal(project.comments[0].replies[0].content, 'A helpful reply');

    const reactionHandler = getRouteHandler('post', '/:id/comments/:commentId/reactions');
    const reactionRequest = createRequest({
      params: { id: project._id.toString(), commentId },
      project,
      user: { _id: userId, role: 'admin' }
    });
    await reactionHandler(reactionRequest, createResponse());
    assert.equal(project.comments[0].reactions.length, 1);

    await reactionHandler(reactionRequest, createResponse());
    assert.equal(project.comments[0].reactions.length, 0);
  } finally {
    Project.prototype.save = originalSave;
    Project.prototype.populate = originalPopulate;
    Activity.log = originalActivityLog;
  }
});
