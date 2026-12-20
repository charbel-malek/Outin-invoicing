// Daily payment-reminder digest for OUTIN Invoicing.
// Runs on GitHub Actions (free). Reads invoices from Supabase, emails a digest via your mailbox's SMTP.
import nodemailer from 'nodemailer';

const env = k => (process.env[k] || '').trim();
const SUPABASE_URL = env('SUPABASE_URL'), KEY = env('SUPABASE_SERVICE_ROLE_KEY');
if (!SUPABASE_URL || !KEY) { console.error('Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY secrets'); process.exit(1); }

const headers = KEY.startsWith('sb_') ? { apikey: KEY } : { apikey: KEY, Authorization: `Bearer ${KEY}` };
const res = await fetch(`${SUPABASE_URL}/rest/v1/docs?select=id,kind,data`, { headers });
if (!res.ok) { console.error('Supabase error', res.status, await res.text()); process.exit(1); }
const docs = await res.json();
const by = k => docs.filter(d => d.kind === k).map(d => d.data);
const settings = (docs.find(d => d.kind === 'settings') || { data: {} }).data;
const clients = Object.fromEntries(by('client').map(c => [c.id, c]));
const projects = Object.fromEntries(by('project').map(p => [p.id, p]));
const invoices = by('invoice');
const quotes = by('quote');

const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const tz = env('TIMEZONE') || 'America/Toronto';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const days = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000);
const subtotal = i => r2((i.lines || []).reduce((s, l) => s + num(l.amount), 0));
const total = i => r2(subtotal(i) * (1 + num(i.taxRate) / 100));
const paid = i => r2((i.payments || []).reduce((s, p) => s + num(p.amount), 0));
const balance = i => r2(total(i) - paid(i));
const money = (n, c) => { const d = c === 'XOF' ? 0 : 2; return `${c === 'XOF' ? 'FCFA' : c} ${num(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`; };
const fmt = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const warnDays = num(settings.reminderDays) || 5;
const open = invoices.filter(i => i.status === 'sent' && i.dueDate && balance(i) > 0.005);
const overdue = open.filter(i => today > i.dueDate).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
const soon = open.filter(i => today <= i.dueDate && days(today, i.dueDate) <= warnDays).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

const curRev = q => (q.revisions || [])[(q.revisions || []).length - 1] || {};
const qDue = quotes.filter(q => q.status === 'review' && q.followUpDate && q.followUpDate <= today).sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
const isMonday = new Date(today + 'T12:00:00Z').getUTCDay() === 1;
const forceSend = env('FORCE_SEND') === 'true';
if (!overdue.length && !soon.length && !qDue.length && !isMonday && !forceSend) { console.log(`${today}: nothing due or overdue — no email sent.`); process.exit(0); }

const totals = list => { const t = {}; list.forEach(i => t[i.currency] = (t[i.currency] || 0) + balance(i)); return Object.entries(t).map(([c, v]) => money(v, c)).join(' · ') || '—'; };
const row = (i, label, color) => { const c = clients[i.clientId] || {}, p = projects[i.projectId] || {};
  return `<tr><td style="padding:8px;border-bottom:1px solid #e3e8ef"><b>${esc(i.number)}</b></td><td style="padding:8px;border-bottom:1px solid #e3e8ef">${esc(c.name)}<br><span style="color:#6b7a8c;font-size:12px">${esc(p.name)}</span><br><span style="color:#6b7a8c;font-size:12px">${esc(c.email || '')}</span></td><td style="padding:8px;border-bottom:1px solid #e3e8ef;text-align:right;white-space:nowrap">${money(balance(i), i.currency)}</td><td style="padding:8px;border-bottom:1px solid #e3e8ef;white-space:nowrap">Due ${fmt(i.dueDate)}<br><b style="color:${color}">${label}</b></td></tr>`; };
const table = (title, list, color, labeler) => list.length ? `<h3 style="color:${color};margin:22px 0 6px">${title} — ${totals(list)}</h3><table style="border-collapse:collapse;width:100%;font-size:14px">${list.map(i => row(i, labeler(i), color)).join('')}</table>` : '';

const appUrl = env('APP_URL');
const html = `<div style="font-family:Segoe UI,Arial,sans-serif;color:#1c2733;max-width:720px">
<h2 style="color:#0d2b45;margin-bottom:2px">OUTIN — payment follow-up</h2><div style="color:#6b7a8c">${fmt(today)}</div>
<p><b>${overdue.length}</b> overdue (${totals(overdue)}) &nbsp;·&nbsp; <b>${soon.length}</b> due within ${warnDays} days (${totals(soon)}) &nbsp;·&nbsp; total receivables ${totals(open)}</p>
${table('Overdue', overdue, '#c53030', i => `${days(i.dueDate, today)} days overdue`)}
${table(`Due within ${warnDays} days`, soon, '#b7791f', i => { const d = days(today, i.dueDate); return d === 0 ? 'Due today' : `Due in ${d} day${d === 1 ? '' : 's'}`; })}
${qDue.length ? `<h3 style="color:#1f6fb2;margin:22px 0 6px">Quotations to follow up — ${qDue.length}</h3><table style="border-collapse:collapse;width:100%;font-size:14px">${qDue.map(q => { const c = clients[q.clientId] || {}, r = curRev(q), late = days(q.followUpDate, today); return `<tr><td style="padding:8px;border-bottom:1px solid #e3e8ef"><b>${esc(q.number)}</b> Rev ${esc(r.rev)}</td><td style="padding:8px;border-bottom:1px solid #e3e8ef">${esc(c.name)}<br><span style="color:#6b7a8c;font-size:12px">${esc(q.projectName)}</span></td><td style="padding:8px;border-bottom:1px solid #e3e8ef;text-align:right;white-space:nowrap">${money(r.amount, q.currency)}</td><td style="padding:8px;border-bottom:1px solid #e3e8ef;white-space:nowrap">Sent ${r.date ? fmt(r.date) : '—'}<br><b style="color:#1f6fb2">${late ? late + ' days past follow-up' : 'Follow up today'}</b></td></tr>`; }).join('')}</table>` : ''}
${!overdue.length && !soon.length && !qDue.length ? '<p>Nothing overdue or due soon. 👍</p>' : ''}
${appUrl ? `<p><a href="${esc(appUrl)}" style="background:#1f6fb2;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;display:inline-block">Open OUTIN Invoicing</a></p>` : ''}
${isMonday ? '<p style="color:#6b7a8c;font-size:12px">Weekly backup of all invoicing data attached (keep it in your company drive).</p>' : ''}</div>`;

if (!env('SMTP_HOST') && env('DRY_RUN') !== 'true') { console.log(`${today}: database checked (keeps it awake). Email not sent — SMTP secrets not set yet.`); process.exit(0); }
const to = env('NOTIFY_TO') || settings.notifyEmails;
if (!to) { console.error('No recipients: set NOTIFY_TO secret or "Send reminder emails to" in app Settings'); process.exit(1); }
const port = num(env('SMTP_PORT')) || 587;
const transporter = env('DRY_RUN') === 'true' ? nodemailer.createTransport({ jsonTransport: true }) : nodemailer.createTransport({ host: env('SMTP_HOST'), port, secure: port === 465, auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS') } });
const qTxt = qDue.length ? ` · ${qDue.length} quote follow-up${qDue.length === 1 ? '' : 's'}` : '';
const subject = (overdue.length ? `⚠ ${overdue.length} overdue invoice${overdue.length === 1 ? '' : 's'}${soon.length ? ` + ${soon.length} due soon` : ''} — OUTIN` : soon.length ? `${soon.length} invoice${soon.length === 1 ? '' : 's'} due within ${warnDays} days — OUTIN` : qDue.length ? `${qDue.length} quotation follow-up${qDue.length === 1 ? '' : 's'} due — OUTIN` : 'OUTIN invoicing — weekly summary & backup') + (overdue.length || soon.length ? qTxt : '');
await transporter.sendMail({
  from: env('MAIL_FROM') || env('SMTP_USER'), to, subject, html,
  attachments: isMonday ? [{ filename: `outin-invoicing-backup-${today}.json`, content: JSON.stringify({ exportedAt: new Date().toISOString(), docs }, null, 1) }] : []
});
console.log(`${today}: sent "${subject}" to ${to}`);
