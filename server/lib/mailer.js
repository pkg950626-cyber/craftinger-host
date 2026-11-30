import { getSetting } from '../db.js';

export async function sendMail({ to, subject, text, html }) {
  const integrations = getSetting('integrations', {}) || {};
  const smtp = integrations.smtp || {};
  if (!smtp.host || !smtp.user) {
    return { sent: false, reason: 'not_configured', message: 'Email delivery is not configured. Add SMTP details in Owner → Settings → Integrations.' };
  }
  let nodemailer;
  try {
    nodemailer = await import('nodemailer');
  } catch {
    return { sent: false, reason: 'dependency_missing', message: 'The mail transport is unavailable on this deployment.' };
  }
  try {
    const transport = nodemailer.default.createTransport({
      host: smtp.host,
      port: Number(smtp.port || 587),
      secure: Boolean(smtp.secure),
      auth: { user: smtp.user, pass: smtp.pass },
    });
    const info = await transport.sendMail({
      from: smtp.from || smtp.user,
      to,
      subject,
      text,
      html: html || undefined,
    });
    return { sent: true, id: info.messageId };
  } catch (err) {
    return { sent: false, reason: 'smtp_error', message: String(err.message || err) };
  }
}
