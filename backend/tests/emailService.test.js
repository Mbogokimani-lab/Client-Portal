const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const EmailService = require('../services/emailService');

const originalFetch = global.fetch;
const originalEnv = {
  BREVO_API_KEY: process.env.BREVO_API_KEY,
  SENDER_EMAIL: process.env.SENDER_EMAIL,
  BREVO_SENDER_NAME: process.env.BREVO_SENDER_NAME,
  FRONTEND_URL: process.env.FRONTEND_URL,
  NODE_ENV: process.env.NODE_ENV
};

after(() => {
  global.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

test('sends password reset email through Brevo with configured sender and frontend URL', async () => {
  process.env.NODE_ENV = 'production';
  process.env.BREVO_API_KEY = 'test-api-key';
  process.env.SENDER_EMAIL = 'no-reply@example.com';
  process.env.BREVO_SENDER_NAME = 'Client Portal';
  process.env.FRONTEND_URL = 'https://clientportal-evo.vercel.app/';

  let request;
  global.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      status: 201,
      text: async () => JSON.stringify({ messageId: 'test-message-id' })
    };
  };

  const result = await EmailService.sendPasswordResetEmail(
    { email: 'client@example.com', name: 'Test Client' },
    'test.reset.token'
  );
  const payload = JSON.parse(request.options.body);

  assert.equal(request.url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(request.options.headers['api-key'], 'test-api-key');
  assert.deepEqual(payload.sender, { name: 'Client Portal', email: 'no-reply@example.com' });
  assert.deepEqual(payload.to, [{ email: 'client@example.com', name: 'Test Client' }]);
  assert.match(payload.htmlContent, /https:\/\/clientportal-evo\.vercel\.app\/reset-password\?token=test\.reset\.token/);
  assert.match(payload.textContent, /test\.reset\.token/);
  assert.deepEqual(result, { messageId: 'test-message-id' });
});

test('uses the production frontend for reset links when production FRONTEND_URL is localhost', async () => {
  process.env.NODE_ENV = 'production';
  process.env.BREVO_API_KEY = 'test-api-key';
  process.env.SENDER_EMAIL = 'no-reply@example.com';
  process.env.FRONTEND_URL = 'http://localhost:3000';

  let request;
  global.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      status: 201,
      text: async () => JSON.stringify({ messageId: 'test-message-id' })
    };
  };

  await EmailService.sendPasswordResetEmail(
    { email: 'client@example.com', name: 'Test Client' },
    'test.reset.token'
  );
  const payload = JSON.parse(request.options.body);

  assert.match(payload.htmlContent, /https:\/\/clientportal-evo\.vercel\.app\/reset-password\?token=test\.reset\.token/);
  assert.doesNotMatch(payload.htmlContent, /http:\/\/localhost:3000/);
});

test('fails explicitly when Brevo credentials are missing', async () => {
  delete process.env.BREVO_API_KEY;
  const currentFetch = global.fetch;
  global.fetch = async () => {
    throw new Error('Brevo should not be called without credentials');
  };

  try {
    await assert.rejects(
      EmailService.sendEmail(
        { email: 'client@example.com', name: 'Test Client' },
        'Test subject',
        '<p>test</p>',
        'test'
      ),
      /Brevo email configuration is incomplete/
    );
  } finally {
    global.fetch = currentFetch;
  }
});

test('surfaces Brevo delivery errors', async () => {
  process.env.BREVO_API_KEY = 'test-api-key';
  process.env.SENDER_EMAIL = 'no-reply@example.com';
  global.fetch = async () => ({
    ok: false,
    status: 401,
    text: async () => 'Unauthorized'
  });

  await assert.rejects(
    EmailService.sendEmail(
      { email: 'client@example.com', name: 'Test Client' },
      'Test subject',
      '<p>test</p>',
      'test'
    ),
    /Brevo email request failed \(401\)/
  );
});
