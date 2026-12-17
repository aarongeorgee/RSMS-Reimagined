import s6Data from '../data/s6.json';
import {serveS6} from '../lib/s6-service.mjs';
export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
}

type JwtUser = {
  sub?: number;
  email: string;
  role: string;
  rollNumber: string;
  iat?: number;
  exp?: number;
};

type UserRow={id:number;email:string;password_hash:string;role:string;student_roll_number:string};
type StudentRow={roll_number:string;name:string;email:string;program:string;branch:string;semester:number;section:string;phone:string;bio:string};
type RequestRow={id:string;type:string;details:string;status:string;remarks:string;created_at:string;updated_at:string};
type ResetRow={token_hash:string;email:string;expires_at:string;used_at:string|null};
const requestTypeLabels: Record<string, string> = {
  hostelRefund: "Hostel fee refund",
  messRefund: "Mess fee refund",
  activityPoints: "Activity points request",
  facility: "Facility maintenance request",
  grievance: "Grievance",
  suggestion: "Suggestion",
};

const requestStatusLabels: Record<string, string> = {
  resolved: "Resolved",
  inReview: "Under review",
  submitted: "Submitted",
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...corsHeaders,
    },
  });
}

function empty(status = 204) {
  return new Response(null, { status, headers: corsHeaders });
}

function nowIso(){return new Date().toISOString();}
function base64urlEncode(input: string | ArrayBuffer) {
  const bytes =
    typeof input === "string"
      ? new TextEncoder().encode(input)
      : new Uint8Array(input);

  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64urlDecode(value: string) {
  let normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  while (normalized.length % 4 !== 0) normalized += "=";
  return atob(normalized);
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );

  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function signToken(user: {
  id: number;
  email: string;
  role: string;
  student_roll_number: string;
}, secret: string) {
  const header = base64urlEncode(
    JSON.stringify({ alg: "HS256", typ: "JWT" })
  );

  const now = Math.floor(Date.now() / 1000);
  const payload = base64urlEncode(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: user.role,
      rollNumber: user.student_roll_number,
      iat: now,
      exp: now + 60 * 60 * 4,
    })
  );

  const data = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(data)
  );

  return `${data}.${base64urlEncode(signature)}`;
}

async function verifyToken(token: string, secret: string): Promise<JwtUser | null> {
  try {
    const [header, payload, signature] = token.split(".");
    if (!header || !payload || !signature) return null;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const signatureBinary = base64urlDecode(signature);
    const signatureBytes = Uint8Array.from(
      signatureBinary,
      (c) => c.charCodeAt(0)
    );

    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes,
      new TextEncoder().encode(`${header}.${payload}`)
    );
    if (!ok) return null;

    const decoded = JSON.parse(base64urlDecode(payload)) as JwtUser;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;

    return decoded;
  } catch {
    return null;
  }
}

async function authenticate(request: Request, env: Env) {
  const header = request.headers.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token || !env.JWT_SECRET) return null;
  return verifyToken(token, env.JWT_SECRET);
}

function normalizeRequest(row: RequestRow) {
  return {
    id: row.id,
    type: requestTypeLabels[row.type] || row.type,
    details: row.details,
    status: requestStatusLabels[row.status] || row.status,
    remarks: row.remarks || "",
    date: new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(row.created_at)),
    updatedAt: row.updated_at,
  };
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") return empty();

    try {
      if (path === "/api/health" && request.method === "GET") {
        return json({
          ok: true,
          service: "RSMS Cloudflare API",
          database: "D1",
          features: [
            "JWT",
            "REST",
            "D1",
            "attendance",
            "live-timetable",
            "calendar-overrides",
          ],
        });
      }

      if (path === "/api/auth/login" && request.method === "POST") {
        const body = await request.json<{
          email?: string;
          password?: string;
        }>();

        const email = body.email?.trim().toLowerCase();
        const password = body.password;

        if (!email || !password) {
          return json({ error: "Email and password are required" }, 400);
        }

        const user = await env.DB.prepare(`
          SELECT id,email,password_hash,role,student_roll_number
          FROM users
          WHERE email = ?
        `).bind(email).first<UserRow>();

        const passwordHash = await sha256(password);

        if (!user || passwordHash !== user.password_hash) {
          return json({ error: "Invalid email or password" }, 401);
        }

        const student = await env.DB.prepare(`
          SELECT * FROM students WHERE roll_number = ?
        `).bind(user.student_roll_number).first<StudentRow>();

        return json({
          token: await signToken(user, env.JWT_SECRET),
          user: {
            email: user.email,
            role: user.role,
            rollNumber: user.student_roll_number,
            student: student ? {...student,semester:6} : null,
          },
        });
      }

      if (path === "/api/auth/forgot-password" && request.method === "POST") {
        const body = await request.json<{ email?: string }>();
        const email = body.email?.trim().toLowerCase();
        if (!email) return json({ error: "Email is required" }, 400);
        await env.DB.prepare(`CREATE TABLE IF NOT EXISTS password_reset_tokens (token_hash TEXT PRIMARY KEY,email TEXT NOT NULL,expires_at TEXT NOT NULL,used_at TEXT,created_at TEXT NOT NULL)`).run();
        const user = await env.DB.prepare(`SELECT email FROM users WHERE email=?`).bind(email).first<UserRow>();
        const response: {ok:boolean;message:string;demoCode?:string} = { ok: true, message: "If the account exists, a reset code has been generated." };
        if (!user) return json(response);
        const code = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
        const tokenHash = await sha256(code);
        const createdAt = new Date().toISOString();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        await env.DB.prepare(`DELETE FROM password_reset_tokens WHERE email=? OR expires_at<?`).bind(email, createdAt).run();
        await env.DB.prepare(`INSERT INTO password_reset_tokens (token_hash,email,expires_at,used_at,created_at) VALUES (?,?,?,?,?)`).bind(tokenHash,email,expiresAt,null,createdAt).run();
        if (email.endsWith(".local")) response.demoCode = code;
        return json(response);
      }

      if (path === "/api/auth/reset-password" && request.method === "POST") {
        const body = await request.json<{ email?: string; code?: string; password?: string }>();
        const email = body.email?.trim().toLowerCase();
        const code = body.code?.trim().toUpperCase();
        const password = body.password || "";
        if (!email || !code || password.length < 8) return json({ error: "Email, reset code and a password of at least 8 characters are required" }, 400);
        await env.DB.prepare(`CREATE TABLE IF NOT EXISTS password_reset_tokens (token_hash TEXT PRIMARY KEY,email TEXT NOT NULL,expires_at TEXT NOT NULL,used_at TEXT,created_at TEXT NOT NULL)`).run();
        const tokenHash = await sha256(code);
        const token = await env.DB.prepare(`SELECT * FROM password_reset_tokens WHERE token_hash=? AND email=? AND used_at IS NULL`).bind(tokenHash,email).first<ResetRow>();
        if (!token || token.expires_at < new Date().toISOString()) return json({ error: "Invalid or expired reset code" }, 400);
        const passwordHash = await sha256(password);
        const result = await env.DB.prepare(`UPDATE users SET password_hash=? WHERE email=?`).bind(passwordHash,email).run();
        if (!result.meta.changes) return json({ error: "Invalid or expired reset code" }, 400);
        await env.DB.prepare(`UPDATE password_reset_tokens SET used_at=? WHERE token_hash=?`).bind(new Date().toISOString(),tokenHash).run();
        return json({ ok: true, message: "Password updated successfully" });
      }

      const currentUser = await authenticate(request, env);

      if (!currentUser) {
        return json({ error: "Invalid or expired token" }, 401);
      }

      const s6Response=await serveS6(request,env.DB,currentUser.rollNumber,s6Data);
      if(s6Response)return s6Response;
      if (path === "/api/session" && request.method === "GET") {
        return json({
          email: currentUser.email,
          role: currentUser.role,
          rollNumber: currentUser.rollNumber,
        });
      }

      if (path === "/api/profile" && request.method === "GET") {
        const row = await env.DB.prepare(`
          SELECT * FROM students WHERE roll_number = ?
        `).bind(currentUser.rollNumber).first<StudentRow>();

        if (!row) return json({ error: "Student not found" }, 404);

        return json({
          rollNumber: row!.roll_number,
          name: row!.name,
          email: row!.email,
          program: row!.program,
          branch: row!.branch,
          semester: 6,
          section: row!.section,
          phone: row!.phone,
          bio: row!.bio,
        });
      }

      if (path === "/api/profile" && request.method === "PUT") {
        const body = await request.json<Record<string,unknown>>();
        const { name, email, phone = "", bio = "" } = body || {};

        if (!name || !email) {
          return json({ error: "Name and email are required" }, 400);
        }

        await env.DB.prepare(`
          UPDATE students
          SET name=?, email=?, phone=?, bio=?
          WHERE roll_number=?
        `).bind(
          String(name),
          String(email),
          String(phone),
          String(bio),
          currentUser.rollNumber
        ).run();

        const row = await env.DB.prepare(`
          SELECT * FROM students WHERE roll_number = ?
        `).bind(currentUser.rollNumber).first<StudentRow>();

        return json({
          rollNumber: row!.roll_number,
          name: row!.name,
          email: row!.email,
          program: row!.program,
          branch: row!.branch,
          semester: 6,
          section: row!.section,
          phone: row!.phone,
          bio: row!.bio,
        });
      }

      if (path === "/api/requests" && request.method === "GET") {
        const result = await env.DB.prepare(`
          SELECT * FROM requests
          WHERE roll_number = ?
          ORDER BY created_at DESC
        `).bind(currentUser.rollNumber).all<RequestRow>();

        return json(result.results.map(normalizeRequest));
      }

      if (path === "/api/requests" && request.method === "POST") {
        const body = await request.json<Record<string,unknown>>();
        const { type, details } = body || {};

        if (
          !type ||
          !details ||
          String(details).trim().length < 15
        ) {
          return json(
            {
              error:
                "Request type and at least 15 characters of details are required",
            },
            400
          );
        }

        const now = nowIso();
        const id = `REQ-${crypto.randomUUID()
          .slice(0, 8)
          .toUpperCase()}`;

        await env.DB.prepare(`
          INSERT INTO requests
            (id,roll_number,type,details,status,remarks,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?)
        `).bind(
          id,
          currentUser.rollNumber,
          String(type),
          String(details).trim(),
          "Submitted",
          "",
          now,
          now
        ).run();

        const row = await env.DB.prepare(`
          SELECT * FROM requests WHERE id = ?
        `).bind(id).first<RequestRow>();

        return json(normalizeRequest(row!), 201);
      }

      const requestMatch = path.match(/^\/api\/requests\/([^/]+)$/);

      if (requestMatch && request.method === "PUT") {
        const id = requestMatch[1];

        const existing = await env.DB.prepare(`
          SELECT * FROM requests
          WHERE id=? AND roll_number=?
        `).bind(id, currentUser.rollNumber).first<RequestRow>();

        if (!existing) return json({ error: "Request not found" }, 404);

        const body = await request.json<Record<string,unknown>>();
        const type = body?.type ?? existing.type;
        const details = body?.details ?? existing.details;

        if (String(details).trim().length < 15) {
          return json(
            { error: "Details must contain at least 15 characters" },
            400
          );
        }

        await env.DB.prepare(`
          UPDATE requests
          SET type=?, details=?, updated_at=?
          WHERE id=? AND roll_number=?
        `).bind(
          String(type),
          String(details).trim(),
          nowIso(),
          id,
          currentUser.rollNumber
        ).run();

        const row = await env.DB.prepare(`
          SELECT * FROM requests WHERE id=?
        `).bind(id).first<RequestRow>();

        return json(normalizeRequest(row!));
      }

      if (requestMatch && request.method === "DELETE") {
        const result = await env.DB.prepare(`
          DELETE FROM requests
          WHERE id=? AND roll_number=?
        `).bind(requestMatch[1], currentUser.rollNumber).run();

        if (!result.meta.changes) {
          return json({ error: "Request not found" }, 404);
        }

        return empty();
      }

      return json({ error: "Route not found" }, 404);
    } catch (error) {
      console.error(error);

      return json(
        {
          error: "Internal server error",
          message:
            error instanceof Error ? error.message : "Unknown error",
        },
        500
      );
    }
  },
};

export default worker;
