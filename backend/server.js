import express from 'express'
import {readFileSync} from 'node:fs'
import {serveS6} from '../lib/s6-service.mjs'
import {sqliteAdapter} from './sqlite-adapter.mjs'
const s6Data=JSON.parse(readFileSync(new URL('../data/s6.json',import.meta.url),'utf8'))
import { createHash, randomUUID } from 'node:crypto'
import { db } from './db.js'
import { requireAuth, signToken } from './auth.js'

export const app = express()
const port = Number(process.env.API_PORT || 5001)
const requestTypeLabels = {
  hostelRefund: 'Hostel fee refund', messRefund: 'Mess fee refund', activityPoints: 'Activity points request',
  facility: 'Facility maintenance request', grievance: 'Grievance', suggestion: 'Suggestion',
}
const requestStatusLabels = { resolved: 'Resolved', inReview: 'Under review', submitted: 'Submitted' }
const normalizeRequest = (row) => ({
  id: row.id,
  type: requestTypeLabels[row.type] || row.type,
  details: row.details,
  status: requestStatusLabels[row.status] || row.status,
  remarks: row.remarks || '',
  date: new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(row.created_at)),
  updatedAt: row.updated_at,
})

app.use((req,res,next)=>{
  const origin = req.headers.origin
  const configuredOrigin = process.env.CLIENT_ORIGIN
  const isLocalDevOrigin = typeof origin === 'string' && /^https?:\/\/(localhost|127\.0\.0\.1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|[a-zA-Z0-9.-]+\.local)(?::\d+)?$/.test(origin)
  if (origin && (origin === configuredOrigin || isLocalDevOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
  if(req.method==='OPTIONS') return res.sendStatus(204)
  next()
})
app.use(express.json({ limit: '150kb' }))
app.disable('x-powered-by')
app.use((req,res,next)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
  next()
})


const nowIso = () => new Date().toISOString()
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'RSMS Express API', features: ['JWT','REST','SQLite','attendance','live-timetable','calendar-overrides'] }))

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {}
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' })
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase())
  const passwordHash = createHash('sha256').update(String(password)).digest('hex')
  if (!user || passwordHash !== user.password_hash) return res.status(401).json({ error: 'Invalid email or password' })
  const student = db.prepare('SELECT * FROM students WHERE roll_number = ?').get(user.student_roll_number)
  return res.json({ token: signToken(user), user: { email: user.email, role: user.role, student } })
})

app.post('/api/auth/forgot-password', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  if (!email) return res.status(400).json({ error: 'Email is required' })
  const user = db.prepare('SELECT email FROM users WHERE email=?').get(email)
  const response = { ok:true, message:'If the account exists, a reset code has been generated.' }
  if (!user) return res.json(response)
  const code = randomUUID().replaceAll('-','').slice(0,8).toUpperCase()
  const tokenHash = createHash('sha256').update(code).digest('hex')
  const createdAt = nowIso()
  const expiresAt = new Date(Date.now()+15*60*1000).toISOString()
  db.prepare('DELETE FROM password_reset_tokens WHERE email=? OR expires_at<?').run(email, createdAt)
  db.prepare('INSERT INTO password_reset_tokens (token_hash,email,expires_at,used_at,created_at) VALUES (?,?,?,?,?)').run(tokenHash,email,expiresAt,null,createdAt)
  if (email.endsWith('.local')) response.demoCode = code
  res.json(response)
})

app.post('/api/auth/reset-password', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const code = String(req.body?.code || '').trim().toUpperCase()
  const password = String(req.body?.password || '')
  if (!email || !code || password.length < 8) return res.status(400).json({ error:'Email, reset code and a password of at least 8 characters are required' })
  const tokenHash = createHash('sha256').update(code).digest('hex')
  const token = db.prepare('SELECT * FROM password_reset_tokens WHERE token_hash=? AND email=? AND used_at IS NULL').get(tokenHash,email)
  if (!token || token.expires_at < nowIso()) return res.status(400).json({ error:'Invalid or expired reset code' })
  const passwordHash = createHash('sha256').update(password).digest('hex')
  const changed = db.prepare('UPDATE users SET password_hash=? WHERE email=?').run(passwordHash,email)
  if (!changed.changes) return res.status(400).json({ error:'Invalid or expired reset code' })
  db.prepare('UPDATE password_reset_tokens SET used_at=? WHERE token_hash=?').run(nowIso(),tokenHash)
  res.json({ ok:true, message:'Password updated successfully' })
})

app.use('/api', requireAuth)

// S6 is independent from the S5 ledger; identity is always taken from the JWT.
app.use('/api',async(req,res,next)=>{
 try{
  const request=new Request('http://localhost'+req.originalUrl,{method:req.method,headers:{'Content-Type':'application/json'},...(req.method==='GET'||req.method==='HEAD'?{}:{body:JSON.stringify(req.body||{})})});
  const response=await serveS6(request,sqliteAdapter(db),req.user.rollNumber,s6Data);
  if(!response)return next();res.status(response.status);response.headers.forEach((v,k)=>res.setHeader(k,v));res.send(await response.text());
 }catch(error){next(error)}
})
app.get('/api/session', (req,res) => res.json({ email:req.user.email, role:req.user.role, rollNumber:req.user.rollNumber }))

app.get('/api/profile', (req, res) => {
  const row = db.prepare('SELECT * FROM students WHERE roll_number = ?').get(req.user.rollNumber)
  if (!row) return res.status(404).json({ error: 'Student not found' })
  res.json({ rollNumber: row.roll_number, name: row.name, email: row.email, program: row.program, branch: row.branch, semester: 6, section: row.section, phone: row.phone, bio: row.bio })
})

app.put('/api/profile', (req, res) => {
  const { name, email, phone = '', bio = '' } = req.body || {}
  if (!name || !email) return res.status(400).json({ error: 'Name and email are required' })
  db.prepare(`UPDATE students SET name=?, email=?, phone=?, bio=? WHERE roll_number=?`).run(String(name), String(email), String(phone), String(bio), req.user.rollNumber)
  const row = db.prepare('SELECT * FROM students WHERE roll_number = ?').get(req.user.rollNumber)
  res.json({ rollNumber: row.roll_number, name: row.name, email: row.email, program: row.program, branch: row.branch, semester: 6, section: row.section, phone: row.phone, bio: row.bio })
})

app.get('/api/requests', (req, res) => {
  const rows = db.prepare('SELECT * FROM requests WHERE roll_number = ? ORDER BY created_at DESC').all(req.user.rollNumber)
  res.json(rows.map(normalizeRequest))
})

app.post('/api/requests', (req, res) => {
  const { type, details } = req.body || {}
  if (!type || !details || String(details).trim().length < 15) return res.status(400).json({ error: 'Request type and at least 15 characters of details are required' })
  const now = nowIso()
  const id = `REQ-${randomUUID().slice(0, 8).toUpperCase()}`
  db.prepare(`INSERT INTO requests (id,roll_number,type,details,status,remarks,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)`).run(id, req.user.rollNumber, String(type), String(details).trim(), 'Submitted', '', now, now)
  res.status(201).json(normalizeRequest(db.prepare('SELECT * FROM requests WHERE id = ?').get(id)))
})

app.put('/api/requests/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM requests WHERE id=? AND roll_number=?').get(req.params.id, req.user.rollNumber)
  if (!existing) return res.status(404).json({ error: 'Request not found' })
  const type = req.body?.type ?? existing.type
  const details = req.body?.details ?? existing.details
  if (String(details).trim().length < 15) return res.status(400).json({ error: 'Details must contain at least 15 characters' })
  db.prepare('UPDATE requests SET type=?, details=?, updated_at=? WHERE id=? AND roll_number=?').run(String(type), String(details).trim(), nowIso(), req.params.id, req.user.rollNumber)
  res.json(normalizeRequest(db.prepare('SELECT * FROM requests WHERE id=?').get(req.params.id)))
})

app.delete('/api/requests/:id', (req, res) => {
  const result = db.prepare('DELETE FROM requests WHERE id=? AND roll_number=?').run(req.params.id, req.user.rollNumber)
  if (!result.changes) return res.status(404).json({ error: 'Request not found' })
  res.status(204).end()
})

// Express requires four arguments to identify an error middleware.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
})

if(process.env.NODE_ENV!=='test')app.listen(port, '0.0.0.0', () => console.log(`RSMS Express API running on http://localhost:${port} (LAN enabled)`))
