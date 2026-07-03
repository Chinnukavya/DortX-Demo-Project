const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// Load API key from .env file safely
require('dotenv').config();
const GROQ_API_KEY = process.env.GROQ_API_KEY;

if (!GROQ_API_KEY) {
  console.error('');
  console.error('  ❌ ERROR: GROQ_API_KEY not found!');
  console.error('  Create a .env file and add: GROQ_API_KEY=your_key_here');
  console.error('');
  process.exit(1);
}

const PORT = 3000;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  if (req.method === 'GET' && req.url === '/login.html') {
    try {
      const html = fs.readFileSync(path.join(__dirname, 'login.html'));
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(html);
    } catch(e) { res.writeHead(404); res.end('login.html not found'); }
    return;
  }

  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    try {
      const html = fs.readFileSync(path.join(__dirname, 'index.html'));
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(html);
    } catch(e) { res.writeHead(404); res.end('index.html not found'); }
    return;
  }

  if (req.method === 'POST' && req.url === '/chat') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const groqMessages = [];
        if (payload.system) groqMessages.push({ role: 'system', content: payload.system });
        if (Array.isArray(payload.messages)) groqMessages.push(...payload.messages);

        const groqPayload = JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          max_tokens: payload.max_tokens || 800,
          messages: groqMessages
        });

        const options = {
          hostname: 'api.groq.com',
          path: '/openai/v1/chat/completions',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${GROQ_API_KEY}`,
            'Content-Length': Buffer.byteLength(groqPayload)
          }
        };

        const apiReq = https.request(options, apiRes => {
          let data = '';
          apiRes.on('data', chunk => data += chunk);
          apiRes.on('end', () => {
            try {
              const groqResponse = JSON.parse(data);
              if (groqResponse.error) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: groqResponse.error }));
                return;
              }
              const text = groqResponse.choices?.[0]?.message?.content || 'No response received.';
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ content: [{ type: 'text', text }] }));
            } catch(e) {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: { message: 'Parse error: ' + e.message } }));
            }
          });
        });

        apiReq.on('error', err => {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'Network error: ' + err.message } }));
        });

        apiReq.write(groqPayload);
        apiReq.end();

      } catch(e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Bad request: ' + e.message } }));
      }
    });
    return;
  }

  res.writeHead(404); res.end('Not found');
});

server.listen(PORT, () => {
  console.log('');
  console.log('  ✅ PropertyAI is running on Groq AI!');
  console.log('');
  console.log('  👉 Open Chrome: http://localhost:3000/login.html');
  console.log('');
  console.log('  Press Ctrl+C to stop.');
  console.log('');
});
