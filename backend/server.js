require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { AccessToken } = require('livekit-server-sdk');

const path = require('path');
const app = express();
const port = process.env.PORT || 3100;
const apiKey = process.env.LIVEKIT_API_KEY;
const apiSecret = process.env.LIVEKIT_API_SECRET;
const livekitUrl = process.env.LIVEKIT_URL;

if (!apiKey || !apiSecret) {
  console.error('Missing LIVEKIT_API_KEY or LIVEKIT_API_SECRET in environment');
  process.exit(1);
}

app.use(cors());
app.use(express.json());

// Serve static files from the Angular app
const distPath = path.join(__dirname, '../dist/livekit-demo/browser');
app.use(express.static(distPath));

app.get('/token', async (req, res) => {
  const room = String(req.query.room || 'Amplify');
  const identity = String(req.query.identity || `user-${Math.floor(Math.random() * 10000)}`);

  const requestHost = req.get('host')?.split(':')[0] || 'localhost';
  const requestProtocol = req.protocol === 'https' ? 'wss' : 'ws';
  const defaultLivekitUrl = `${requestProtocol}://${requestHost}:7880`;
  const tokenUrl = livekitUrl || defaultLivekitUrl;

  try {
    const at = new AccessToken(apiKey, apiSecret, {
      identity,
      name: identity,
    });
    at.addGrant({ room, roomJoin: true });
    const token = await at.toJwt();

    res.json({ token, url: tokenUrl });
  } catch (error) {
    console.error('Failed to create LiveKit access token:', error);
    res.status(500).json({ error: 'Failed to create LiveKit access token' });
  }
});

// Catch-all route to serve the Angular app index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(port, () => {
  console.log(`LiveKit server running on port ${port}`);
});
