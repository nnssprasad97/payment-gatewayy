const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'whsec_test_abc123';

app.post('/webhook', (req, res) => {
  const signature = req.headers['x-webhook-signature'];
  const payload = JSON.stringify(req.body);

  // Verify signature
  const expectedSignature = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');

  if (signature !== expectedSignature) {
    console.log('❌ Invalid signature');
    console.log(`Expected: ${expectedSignature}`);
    console.log(`Received: ${signature}`);
    return res.status(401).send('Invalid signature');
  }

  console.log('✅ Webhook verified:', req.body.event);
  console.log('Payment ID:', req.body.data?.payment?.id || req.body.data?.refund?.id);

  res.status(200).send('OK');
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Test merchant webhook running on port ${PORT}`);
  console.log(`Using webhook secret: ${WEBHOOK_SECRET}`);
});
