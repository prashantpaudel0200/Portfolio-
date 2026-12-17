const express = require('express');
const path = require('node:path');
const { appendFile, mkdir } = require('node:fs/promises');
const { randomUUID } = require('node:crypto');

const app = express();
const rootDir = __dirname;
const dataDir = path.join(rootDir, 'data');
const contactLogPath = path.join(dataDir, 'contact-submissions.jsonl');
const projects = require('./data/projects.json');
const port = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

app.get('/', (req, res) => {
  res.sendFile(path.join(rootDir, 'index.html'));
});

app.get('/projects', (req, res) => {
  res.sendFile(path.join(rootDir, 'projects.html'));
});

app.get('/api/projects', (req, res) => {
  res.json({ projects });
});

app.get('/api/projects/:slug', (req, res) => {
  const project = projects.find((item) => item.slug === req.params.slug);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  return res.json({ project });
});

app.post('/api/contact', async (req, res, next) => {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const website = typeof body.website === 'string' ? body.website.trim() : '';

  // Quietly accept bot submissions without adding them to the local inbox.
  if (website) {
    return res.status(202).json({ ok: true, message: 'Thanks — your message has been received.' });
  }

  if (!name || name.length > 100) {
    return res.status(400).json({ error: 'Enter a name with no more than 100 characters.' });
  }
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (message.length < 3 || message.length > 3000) {
    return res.status(400).json({ error: 'Your message must be between 3 and 3000 characters.' });
  }

  try {
    await mkdir(dataDir, { recursive: true });
    const submission = {
      id: randomUUID(),
      receivedAt: new Date().toISOString(),
      name,
      email,
      message,
    };
    await appendFile(contactLogPath, `${JSON.stringify(submission)}\n`, { encoding: 'utf8', mode: 0o600 });
    return res.status(201).json({ ok: true, message: 'Thanks — your message has been received.' });
  } catch (error) {
    return next(error);
  }
});

app.use('/assets', express.static(path.join(rootDir, 'assets'), {
  dotfiles: 'deny',
  index: false,
  maxAge: '7d',
}));

const publicFiles = new Map([
  ['/index.css', 'index.css'],
  ['/script.js', 'script.js'],
  ['/projects-page.js', 'projects-page.js'],
  ['/preview.png', 'preview.png'],
  ['/googleb7092a0a95fd59be.html', 'googleb7092a0a95fd59be.html'],
]);

for (const [route, file] of publicFiles) {
  app.get(route, (req, res) => res.sendFile(path.join(rootDir, file)));
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof SyntaxError && Object.hasOwn(error, 'body')) {
    return res.status(400).json({ error: 'Request body must contain valid JSON.' });
  }
  console.error('Request failed:', error.message);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API route not found.' });
  return res.status(404).type('text/plain').send('Page not found.');
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Portfolio server listening at http://localhost:${port}`);
  });
}

module.exports = app;
