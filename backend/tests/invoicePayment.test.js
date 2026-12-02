const assert = require('node:assert/strict');
const { test } = require('node:test');
const Invoice = require('../models/Invoice');

test('M-Pesa is accepted and saved when an invoice is marked paid', () => {
  const invoice = new Invoice();

  invoice.markAsPaid('mpesa');

  assert.equal(invoice.status, 'paid');
  assert.equal(invoice.paymentMethod, 'mpesa');
  assert.ok(invoice.datePaid instanceof Date);
  assert.equal(invoice.validateSync()?.errors.paymentMethod, undefined);
});
