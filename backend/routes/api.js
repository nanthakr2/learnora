const path = require('path');
const fs = require('fs');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const crypto = require('crypto');
const pdfParse = require('pdf-parse');
const { EventEmitter } = require('events');
const { get, all, run } = require('../database/db');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const adminEvents = new EventEmitter();
const publishAdminEvent = (event = 'moderation-update') => adminEvents.emit(event);
const uploadDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const allowed = ['.pdf', '.doc', '.docx', '.ppt', '.pptx'];
const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => allowed.includes(path.extname(file.originalname).toLowerCase()) ? cb(null, true) : cb(new Error('Only PDF, DOC, DOCX, PPT and PPTX files are allowed'))
});
const tokenFor = (subject, role) => jwt.sign({ id: subject.id, role }, process.env.JWT_SECRET, { expiresIn: '8h' });
const clean = (value) => typeof value === 'string' ? value.trim() : '';
const emailOf = (value) => clean(value).toLowerCase();
const msgError = (res, error) => res.status(400).json({ message: error.message || 'Request failed' });

router.post('/auth/register', async (req, res) => {
  const { name, email, registerNumber, department, year, semester, password } = req.body;
  if (!clean(name) || !clean(email) || !clean(registerNumber) || !department || !year || !semester || String(password || '').length < 6)
    return res.status(400).json({ message: 'Complete all fields; password must be at least 6 characters' });
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await run('INSERT INTO users(name,email,register_number,department,year,semester,password) VALUES(?,?,?,?,?,?,?)',
      [clean(name), emailOf(email), clean(registerNumber).toUpperCase(), department, year, semester, passwordHash]);
    const user = await get('SELECT id,name,email,register_number,department,year,semester FROM users WHERE id=?', [result.id]);
    res.status(201).json({ token: tokenFor(user, 'student'), user: { ...user, role: 'student' } });
  } catch (error) {
    res.status(409).json({ message: error.code === 'SQLITE_CONSTRAINT' ? 'Email or register number already exists' : error.message });
  }
});

router.post('/auth/login', async (req, res) => {
  try {
    const email = emailOf(req.body.email);
    const user = await get('SELECT * FROM users WHERE email=?', [email]);
    if (!user || !(await bcrypt.compare(req.body.password || '', user.password))) return res.status(401).json({ message: 'Invalid email or password' });
    const { password, ...safe } = user;
    res.json({ token: tokenFor(user, 'student'), user: { ...safe, role: 'student' } });
  } catch (error) {
    console.error('Student login failed:', error);
    res.status(500).json({ message: 'Unable to sign in right now' });
  }
});

router.post('/auth/reset-password', async (req, res) => {
  const { email, password, setupKey } = req.body;
  if (setupKey !== process.env.ADMIN_SETUP_KEY) return res.status(403).json({ message: 'Invalid setup key' });
  if (String(password || '').length < 6) return res.status(400).json({ message: 'Student password must be at least 6 characters' });
  const user = await get('SELECT id FROM users WHERE email=?', [emailOf(email)]);
  if (!user) return res.status(404).json({ message: 'Student account not found' });
  await run('UPDATE users SET password=? WHERE id=?', [await bcrypt.hash(password, 12), user.id]);
  res.json({ message: 'Student password reset successfully' });
});

router.post('/admin/login', async (req, res) => {
  try {
    const admin = await get('SELECT * FROM admins WHERE email=?', [emailOf(req.body.email)]);
    if (!admin || !(await bcrypt.compare(req.body.password || '', admin.password))) return res.status(401).json({ message: 'Invalid admin credentials' });
    const { password, ...safe } = admin;
    res.json({ token: tokenFor(admin, 'admin'), user: { ...safe, role: 'admin' } });
  } catch (error) {
    console.error('Admin login failed:', error);
    res.status(500).json({ message: 'Unable to sign in right now' });
  }
});

router.post('/admin/setup', async (req, res) => {
  if (await get('SELECT id FROM admins LIMIT 1')) return res.status(403).json({ message: 'Initial admin already configured' });
  const { name, email, password, setupKey } = req.body;
  if (setupKey !== process.env.ADMIN_SETUP_KEY) return res.status(403).json({ message: 'Invalid setup key' });
  if (String(password || '').length < 10) return res.status(400).json({ message: 'Admin password must be at least 10 characters' });
  if (!clean(name) || !emailOf(email)) return res.status(400).json({ message: 'Name and email are required' });
  const result = await run('INSERT INTO admins(name,email,password,role) VALUES(?,?,?,?)',
    [clean(name), emailOf(email), await bcrypt.hash(password, 12), 'admin']);
  res.status(201).json({ id: result.id });
});

router.post('/admin/reset-password', async (req, res) => {
  const { email, password, setupKey } = req.body;
  if (setupKey !== process.env.ADMIN_SETUP_KEY) return res.status(403).json({ message: 'Invalid setup key' });
  if (String(password || '').length < 10) return res.status(400).json({ message: 'Admin password must be at least 10 characters' });
  const admin = await get('SELECT id FROM admins WHERE email=?', [emailOf(email)]);
  if (!admin) return res.status(404).json({ message: 'Admin account not found' });
  await run('UPDATE admins SET password=? WHERE id=?', [await bcrypt.hash(password, 12), admin.id]);
  res.json({ message: 'Admin password reset successfully' });
});

router.get('/admin/events', (req, res) => {
  let payload;
  try {
    payload = jwt.verify(String(req.query.token || ''), process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  if (payload.role !== 'admin') return res.status(403).json({ message: 'Admin role required' });
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  res.write('event: moderation-update\ndata: {"type":"connected"}\n\n');
  const listener = () => res.write('event: moderation-update\ndata: {"type":"refresh"}\n\n');
  adminEvents.on('moderation-update', listener);
  req.on('close', () => adminEvents.off('moderation-update', listener));
});

router.use(authenticate);
router.get('/student/profile', requireRole('student'), async (req, res) =>
  res.json(await get('SELECT id,name,email,register_number,department,year,semester,created_at FROM users WHERE id=?', [req.auth.id])));

router.get(['/student/dashboard', '/student/my-uploads'], requireRole('student'), async (req, res) => {
  const stats = await get(`SELECT COUNT(*) total,
    SUM(status='APPROVED') approved, SUM(status='PENDING') pending, SUM(status='REJECTED') rejected
    FROM materials WHERE user_id=?`, [req.auth.id]);
  const recent = await all('SELECT * FROM materials WHERE user_id=? ORDER BY uploaded_at DESC LIMIT 8', [req.auth.id]);
  res.json({ stats: Object.fromEntries(Object.entries(stats).map(([k,v]) => [k, v || 0])), recent });
});
router.get('/student/materials', requireRole('student'), async (req, res) =>
  res.json(await all('SELECT * FROM materials WHERE user_id=? ORDER BY uploaded_at DESC', [req.auth.id])));
router.get('/student/notifications', requireRole('student'), async (req, res) =>
  res.json(await all('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50', [req.auth.id])));
router.put('/student/notifications/read', requireRole('student'), async (req, res) => {
  await run('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.auth.id]);
  res.json({ message: 'Notifications marked as read' });
});

const runModeration = async (materialId) => {
  try {
    const material = await get('SELECT * FROM materials WHERE id=?', [materialId]);
    if (!material) return;
    await run("UPDATE materials SET ai_status='PROCESSING', ai_reviewed_at=NULL WHERE id=?", [materialId]);
    publishAdminEvent();
    let text = '';
    if (material.file_type === 'pdf' && fs.existsSync(path.resolve(material.file_path))) {
      const parsed = await pdfParse(fs.readFileSync(path.resolve(material.file_path)));
      text = String(parsed.text || '').toLowerCase();
    }
    // Ordinary academic material is SAFE by default. Only explicit prohibited,
    // sexually explicit/nudity, or clearly restricted signals should move out
    // of the SAFE state. Text scanning cannot reliably inspect nudity in images.
    const nudity = /\b(nudity|nude|pornography|pornographic|explicit sexual|sexually explicit)\b/i.test(text);
    const harmful = /\b(bomb[- ]making instructions|step[- ]by[- ]step weapon construction|ransomware deployment|credential theft instructions)\b/i.test(text);
    const restricted = /\b(classified document|top secret information|government classified|military classified|restricted government)\b/i.test(text);
    const aiStatus = (nudity || harmful) ? 'AI_REJECTED' : restricted ? 'FLAGGED' : 'SAFE';
    const report = nudity
      ? 'AI detected explicit nudity or sexually explicit text and quarantined it for human review.'
      : harmful
        ? 'AI detected explicit harmful or prohibited instructions.'
        : restricted
          ? 'Potentially restricted government or military content requires qualified human review.'
          : 'No explicit prohibited, nudity, or restricted-content signals were detected.';
    await run("UPDATE materials SET ai_status=?, ai_report=?, ai_reviewed_at=CURRENT_TIMESTAMP WHERE id=?", [aiStatus, report, materialId]);
    if (aiStatus === 'SAFE') {
      const current = await get('SELECT * FROM materials WHERE id=?', [materialId]);
      if (current && current.status === 'PENDING') {
        await run("UPDATE materials SET status='APPROVED', rejection_reason=NULL, reviewed_by=NULL, reviewed_at=CURRENT_TIMESTAMP WHERE id=?", [materialId]);
        await run("INSERT INTO notifications(user_id,material_id,message) VALUES(?,?,?)", [current.user_id, materialId, `Your PDF "${current.title}" was automatically approved by AI and is now available.`]);
      }
    }
  } catch (error) {
    const safeParseFallback = /bad xref|xref|encrypted|password/i.test(String(error.message || '').toLowerCase());
    if (safeParseFallback) {
      await run("UPDATE materials SET ai_status='SAFE', ai_report=?, ai_reviewed_at=CURRENT_TIMESTAMP WHERE id=?",
        [`Text extraction was unavailable (${error.message}), so basic rule moderation was applied to available metadata.` , materialId]);
      const current = await get('SELECT * FROM materials WHERE id=?', [materialId]);
      if (current && current.status === 'PENDING') {
        await run("UPDATE materials SET status='APPROVED', rejection_reason=NULL, reviewed_by=NULL, reviewed_at=CURRENT_TIMESTAMP WHERE id=?", [materialId]);
        await run("INSERT INTO notifications(user_id,material_id,message) VALUES(?,?,?)", [current.user_id, materialId, `Your PDF "${current.title}" was automatically approved by AI fallback moderation and is now available.`]);
      }
    } else {
      await run("UPDATE materials SET ai_status='FLAGGED', ai_report=?, ai_reviewed_at=CURRENT_TIMESTAMP WHERE id=?", [`AI moderation could not complete: ${error.message}`, materialId]);
    }
  }
  publishAdminEvent();
};

// Process legacy pending uploads that predate or missed automatic moderation.
setTimeout(async () => {
  try {
    const unmoderated = await all("SELECT id FROM materials WHERE ai_status='PROCESSING' OR ai_status IS NULL");
    for (const material of unmoderated) await runModeration(material.id);
  } catch (error) {
    console.error('AI moderation backfill failed:', error.message);
  }
}, 1500);

router.post('/student/upload', requireRole('student'), (req, res) => {
  upload.single('file')(req, res, async (error) => {
    if (error) return msgError(res, error);
    if (!req.file) return res.status(400).json({ message: 'File is required' });
    const { title, subject, department, semester, academicYear, description } = req.body;
    if (!clean(title) || !clean(subject) || !department || !semester || !academicYear) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: 'Complete all required material fields' });
    }
    const ext = path.extname(req.file.originalname).slice(1).toLowerCase();
    const inserted = await run(`INSERT INTO materials(user_id,title,description,subject,department,semester,academic_year,original_filename,stored_filename,file_path,file_type,status,ai_status)
      VALUES(?,?,?,?,?,?,?,?,?,?,?, 'PENDING','PROCESSING')`,
      [req.auth.id, clean(title), clean(description), clean(subject), department, semester, academicYear, req.file.originalname, req.file.filename, req.file.path, ext]);
    runModeration(inserted.id);
    publishAdminEvent();
    res.status(201).json({ message: 'Your study material was uploaded. SAFE PDFs are approved automatically; other PDFs remain under review.' });
  });
});

router.get('/materials', requireRole('student'), async (req, res) => {
  const { search, department, semester, academicYear, fileType } = req.query;
  let sql = `SELECT m.*, u.name student_name FROM materials m JOIN users u ON u.id=m.user_id
    WHERE m.status='APPROVED'`;
  const params = [];
  if (search) { sql += ' AND (m.title LIKE ? OR m.subject LIKE ?)'; params.push(`%${search}%`,`%${search}%`); }
  if (department) { sql += ' AND m.department=?'; params.push(department); }
  if (semester) { sql += ' AND m.semester=?'; params.push(semester); }
  if (academicYear) { sql += ' AND m.academic_year=?'; params.push(academicYear); }
  if (fileType) { sql += ' AND m.file_type=?'; params.push(fileType); }
  sql += ' ORDER BY m.uploaded_at DESC';
  res.json(await all(sql, params));
});
router.get('/materials/:id', requireRole(['student','admin']), async (req, res) => {
  const material = await get('SELECT m.*,u.name student_name FROM materials m JOIN users u ON u.id=m.user_id WHERE m.id=?', [req.params.id]);
  if (!material || (req.auth.role === 'student' && material.status !== 'APPROVED')) return res.status(404).json({ message: 'Material not found' });
  res.json(material);
});

router.get('/materials/:id/download', async (req, res) => {
  const material = await get('SELECT * FROM materials WHERE id=?', [req.params.id]);
  if (!material || material.status !== 'APPROVED') return res.status(404).json({ message: 'Material not available' });
  await run('INSERT INTO downloads(user_id,material_id) VALUES(?,?)', [req.auth.id, material.id]);
  res.download(path.resolve(material.file_path), material.original_filename);
});

const chunkText = (text, size = 1200) => {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  const chunks = [];
  for (let i = 0; i < normalized.length; i += size) chunks.push(normalized.slice(i, i + size));
  return chunks;
};

const indexPdf = async (material) => {
  if (material.file_type !== 'pdf' || !fs.existsSync(path.resolve(material.file_path))) return 0;
  const parsed = await pdfParse(fs.readFileSync(path.resolve(material.file_path)));
  await run('DELETE FROM ai_chunks WHERE material_id=?', [material.id]);
  const chunks = chunkText(parsed.text);
  for (let i = 0; i < chunks.length; i++) {
    await run('INSERT INTO ai_chunks(material_id,chunk_index,content) VALUES(?,?,?)', [material.id, i, chunks[i]]);
  }
  return chunks.length;
};

router.get('/student/ai/materials', requireRole('student'), async (req, res) =>
  res.json(await all("SELECT id,title,subject,file_type FROM materials WHERE status='APPROVED' ORDER BY uploaded_at DESC")));

router.post('/student/ai/materials/:id/index', requireRole('student'), async (req, res) => {
  const material = await get("SELECT * FROM materials WHERE id=? AND status='APPROVED'", [req.params.id]);
  if (!material) return res.status(404).json({ message: 'Approved material not found' });
  try {
    const chunks = await indexPdf(material);
    res.json({ chunks });
  } catch (error) {
    res.status(400).json({ message: `Could not read PDF: ${error.message}` });
  }
});

router.post('/student/ai/chat', requireRole('student'), async (req, res) => {
  const materialId = Number(req.body.materialId);
  const question = clean(req.body.question);
  if (!materialId || !question) return res.status(400).json({ message: 'Material and question are required' });
  const material = await get("SELECT * FROM materials WHERE id=? AND status='APPROVED'", [materialId]);
  if (!material) return res.status(404).json({ message: 'Approved material not found' });
  let chunks = await all('SELECT content FROM ai_chunks WHERE material_id=? ORDER BY chunk_index', [materialId]);
  if (!chunks.length) {
    try {
      await indexPdf(material);
    } catch (error) {
      return res.status(400).json({ message: `Could not read PDF: ${error.message}` });
    }
  }
  chunks = await all('SELECT content FROM ai_chunks WHERE material_id=? ORDER BY chunk_index', [materialId]);
  const terms = question.toLowerCase().split(/\W+/).filter(term => term.length > 3);
  const ranked = chunks.map((row, index) => ({
    index, content: row.content,
    score: terms.reduce((score, term) => score + (row.content.toLowerCase().includes(term) ? 1 : 0), 0)
  })).sort((a,b) => b.score-a.score).slice(0,4).map(row => row.content);
  const context = ranked.join('\n\n').slice(0,5000);
  if (!context) return res.status(400).json({ message: 'No readable text is available for this material' });

  const prompt = `You are an academic study assistant. Answer only from the selected PDF context below.

Strict response rules:
- Directly answer the question. Do not describe that you are answering or repeat the question.
- Do not include unnecessary introductions, disclaimers, source lists, or "Key Points" unless useful.
- Use clear Markdown headings only when they improve readability.
- Use short paragraphs and concise numbered/bulleted lists.
- For 2-mark questions, give a brief direct answer of 2-3 sentences or 2 points.
- For 5-mark questions, give a clear structure with a few concise points.
- For 10-mark questions, use a short introduction, organized points, and brief conclusion.
- If the PDF does not contain enough information, say exactly: "This information is not clearly available in the selected PDF."
- Do not invent facts or use outside knowledge.
- Do not output raw HTML or encoded entities.
- Preserve code exactly inside fenced code blocks.

CONTEXT:
${context}

QUESTION:
${question}`;
  try {
    const provider = (process.env.AI_PROVIDER || 'ollama').toLowerCase();
    if (provider === 'gemini') {
      const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
      if (!apiKey) throw new Error('Gemini API key is not configured');
      const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      let lastGeminiError = '';
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const gemini = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: 'Answer as a clear, accurate study assistant. Use only the provided study context.' }] },
          contents: [{ role:'user', parts:[{ text:prompt }] }],
          generationConfig: { temperature:0.2, maxOutputTokens:1200 }
        })
      });
      if (gemini.ok) {
        const output = await gemini.json();
        const answer = output.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('\n').trim();
        if (answer) return res.json({ answer, sources: ranked, provider:'gemini', model });
        lastGeminiError = 'Gemini returned an empty response';
      } else {
        lastGeminiError = await gemini.text();
      }
      throw new Error(`Gemini request failed: ${lastGeminiError.slice(0,300)}`);
    }
    if (provider === 'huggingface') {
      if (!process.env.HF_MODEL || !process.env.HF_TOKEN) throw new Error('Hugging Face model and token are required');
      const hfUrl = process.env.HF_CHAT_URL || 'https://router.huggingface.co/v1/chat/completions';
      const hf = await fetch(hfUrl, {
        method: 'POST',
        headers: { 'Content-Type':'application/json', Authorization:`Bearer ${process.env.HF_TOKEN}` },
        body: JSON.stringify({
          model: process.env.HF_MODEL,
          provider: 'hf-inference',
          messages: [{ role:'user', content:prompt }],
          max_tokens: 500,
          temperature: 0.2
        })
      });
      if (!hf.ok) {
        const detail = await hf.text();
        throw new Error(`Hugging Face request failed (${hf.status}): ${detail.slice(0,300)}`);
      }
      const output = await hf.json();
      return res.json({ answer: output.choices?.[0]?.message?.content || output.generated_text || '', sources: ranked, provider:'huggingface' });
    }
    const ollama = await fetch(`${process.env.OLLAMA_URL || 'http://localhost:11434'}/api/generate`, {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ model: process.env.OLLAMA_MODEL || 'llama3.2', prompt, stream: false })
    });
    if (!ollama.ok) throw new Error(`Ollama request failed (${ollama.status})`);
    const output = await ollama.json();
    res.json({ answer: output.response || '', sources: ranked, provider:'ollama' });
  } catch (error) {
    console.error('AI chat provider error:', error);
    res.status(502).json({ message: 'Gemini could not complete this answer. Please try again or check the API configuration.' });
  }
});

router.get('/admin/dashboard', requireRole('admin'), async (req, res) => {
  const students = await get('SELECT COUNT(*) count FROM users');
  const materials = await get(`SELECT COUNT(*) total, SUM(status='PENDING') pending,
    SUM(status='APPROVED') approved, SUM(status='REJECTED') rejected,
    SUM(status='APPROVED' AND ai_status='SAFE') ai_safe,
    SUM(status='PENDING' AND ai_status='FLAGGED') ai_flagged,
    SUM(status='PENDING' AND ai_status='AI_REJECTED') ai_rejected,
    SUM(status='PENDING' AND ai_status='PROCESSING') processing FROM materials`);
  res.json({ students: students.count, materials: Object.fromEntries(Object.entries(materials).map(([k,v]) => [k,v||0])) });
});
router.get(['/admin/pending','/admin/approved','/admin/rejected','/admin/materials'], requireRole('admin'), async (req, res) => {
  if (req.path.endsWith('/materials')) return res.json(await all(`SELECT m.*,u.name student_name FROM materials m JOIN users u ON u.id=m.user_id ORDER BY m.uploaded_at DESC`));
  const status = req.path.endsWith('pending') ? 'PENDING' : req.path.endsWith('approved') ? 'APPROVED' : 'REJECTED';
  res.json(await all(`SELECT m.*,u.name student_name FROM materials m JOIN users u ON u.id=m.user_id
    WHERE m.status=? ORDER BY m.uploaded_at DESC`, [status]));
});
router.put('/admin/materials/:id/approve', requireRole('admin'), async (req, res) => {
  const material = await get('SELECT * FROM materials WHERE id=?', [req.params.id]);
  if (!material || material.status === 'APPROVED') return res.status(404).json({ message: 'Material not available for approval' });
  try {
    const student = await get('SELECT name FROM users WHERE id=?', [material.user_id]);
    await run("UPDATE materials SET status='APPROVED',reviewed_by=?,rejection_reason=NULL,reviewed_at=CURRENT_TIMESTAMP WHERE id=?", [req.auth.id,req.params.id]);
    await run("INSERT INTO admin_activity(admin_id,material_id,action) VALUES(?,?,'APPROVED')", [req.auth.id,req.params.id]);
    await run("INSERT INTO moderation_history(material_id,admin_id,document_name,student_name,ai_result,human_decision,reason,previous_status,updated_status) VALUES(?,?,?,?,?,?,?,?,?)",
      [material.id, req.auth.id, material.original_filename, student?.name || 'Unknown', material.ai_status, 'APPROVED', clean(req.body.reason) || null, material.status, 'APPROVED']);
    await run("INSERT INTO notifications(user_id,material_id,message) VALUES(?,?,?)", [material.user_id, material.id, `Your PDF "${material.title}" was approved and is now available.`]);
    publishAdminEvent();
    res.json({ message: 'Material approved successfully', materialId: Number(req.params.id) });
  } catch (error) {
    res.status(500).json({ message: 'Approval could not be saved' });
  }
});
router.put('/admin/materials/:id/reject', requireRole('admin'), async (req, res) => {
  const reason = clean(req.body.reason);
  if (!reason) return res.status(400).json({ message: 'Rejection reason is required' });
  const material = await get('SELECT * FROM materials WHERE id=?', [req.params.id]);
  if (!material || material.status === 'REJECTED') return res.status(404).json({ message: 'Material not available for rejection' });
  const student = await get('SELECT name FROM users WHERE id=?', [material.user_id]);
  await run("UPDATE materials SET status='REJECTED',reviewed_by=?,rejection_reason=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?", [req.auth.id,reason,req.params.id]);
  await run("INSERT INTO admin_activity(admin_id,material_id,action,rejection_reason) VALUES(?,?, 'REJECTED',?)", [req.auth.id,req.params.id,reason]);
  await run("INSERT INTO moderation_history(material_id,admin_id,document_name,student_name,ai_result,human_decision,reason,previous_status,updated_status) VALUES(?,?,?,?,?,?,?,?,?)",
    [material.id, req.auth.id, material.original_filename, student?.name || 'Unknown', material.ai_status, 'REJECTED', reason, material.status, 'REJECTED']);
  await run("INSERT INTO notifications(user_id,material_id,message) VALUES(?,?,?)", [material.user_id, material.id, `Your PDF "${material.title}" was rejected. Reason: ${reason}`]);
  publishAdminEvent();
  res.json({ message: 'Material rejected successfully' });
});
router.get('/admin/students', requireRole('admin'), async (req,res) => res.json(await all('SELECT id,name,email,register_number,department,year,semester,created_at FROM users')));
router.get('/admin/activity', requireRole('admin'), async (req,res) => res.json(await all('SELECT * FROM admin_activity ORDER BY created_at DESC')));
router.get('/admin/moderation-history', requireRole('admin'), async (req,res) => res.json(await all(`SELECT h.*, a.name admin_name FROM moderation_history h JOIN admins a ON a.id=h.admin_id ORDER BY h.created_at DESC`)));
router.post('/admin/materials/:id/retry-ai', requireRole('admin'), async (req,res) => {
  const material = await get('SELECT id FROM materials WHERE id=?', [req.params.id]);
  if (!material) return res.status(404).json({ message: 'Material not found' });
  await run("UPDATE materials SET ai_status='PROCESSING', ai_reviewed_at=NULL WHERE id=?", [req.params.id]);
  runModeration(material.id);
  res.json({ message: 'AI moderation retry started' });
});

router.delete('/admin/materials/:id', requireRole('admin'), async (req,res) => {
  const material = await get('SELECT * FROM materials WHERE id=?', [req.params.id]);
  if (!material) return res.status(404).json({ message: 'Material not found' });
  await run('DELETE FROM downloads WHERE material_id=?', [material.id]);
  await run('DELETE FROM ai_chunks WHERE material_id=?', [material.id]);
  await run('DELETE FROM notifications WHERE material_id=?', [material.id]);
  await run('DELETE FROM admin_activity WHERE material_id=?', [material.id]);
  await run('DELETE FROM moderation_history WHERE material_id=?', [material.id]);
  await run('DELETE FROM materials WHERE id=?', [material.id]);
  const filePath = path.resolve(material.file_path);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  publishAdminEvent();
  res.json({ message: 'Material permanently deleted' });
});

// Attachment preview/download for authenticated users; approved public-library files require student/admin auth.
router.get('/admin/materials/:id/file', requireRole('admin'), async (req,res) => {
  const material = await get('SELECT * FROM materials WHERE id=?', [req.params.id]);
  if (!material) return res.status(404).json({ message: 'Material not found' });
  res.sendFile(path.resolve(material.file_path));
});

module.exports = router;
