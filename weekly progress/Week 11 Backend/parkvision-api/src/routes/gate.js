const express = require('express');
const v = require('../validation');
const { requireGateKey } = require('../middleware');
const { handleGateEvent } = require('../services/gate');

const router = express.Router();

const eventSchema = v.z.object({
  gateId: v.id('Gate'),
  // null / missing means the camera found no plate at all (goes to review).
  plateRead: v.plate.nullish(),
  confidence: v.num('Confidence').min(0, 'Confidence is 0-100').max(100, 'Confidence is 0-100').nullish(),
  snapshotKey: v.text(1, 255, 'Snapshot key'),
});

router.post('/events', requireGateKey, v.body(eventSchema), async (req, res) => {
  const { gateId, plateRead, confidence, snapshotKey } = req.body;
  const result = await handleGateEvent({ gateId, plate: plateRead || null, confidence: confidence ?? null, snapshotKey });
  res.status(201).json(result);
});

module.exports = router;
