import nodemailer from 'nodemailer'

const configured = !!(process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS)

// Strip spaces from app password (Gmail app passwords are shown with spaces but used without)
const emailPass = (process.env.EMAIL_PASS || '').replace(/\s/g, '')

const transporter = configured
  ? nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: emailPass,
      },
    })
  : null

interface EmailOptions {
  to: string
  subject: string
  html: string
}

export async function sendEmail(opts: EmailOptions): Promise<void> {
  if (!transporter) {
    console.log(`[EMAIL] To: ${opts.to} | Subject: ${opts.subject}`)
    console.log(`[EMAIL] Body: ${opts.html.replace(/<[^>]+>/g, '')}`)
    return
  }
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'SkillForge <noreply@skillforge.io>',
      ...opts,
    })
    console.log(`[EMAIL SENT] To: ${opts.to} | Subject: ${opts.subject}`)
  } catch (err) {
    console.error('[EMAIL ERROR]', err)
    // Don't throw — email failure should not break the main operation
  }
}

export function registrationApprovedEmail(firstName: string, email: string): EmailOptions {
  return {
    to: email,
    subject: 'Your SkillForge account has been approved!',
    html: `<p>Hi ${firstName},</p><p>Your SkillForge account has been approved by your manager. You can now <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/login">log in</a>.</p><p>Password reminder: use the password you set during registration.</p>`,
  }
}

export function taskAssignedEmail(firstName: string, email: string, taskTitle: string): EmailOptions {
  return {
    to: email,
    subject: `New task assigned: ${taskTitle}`,
    html: `<p>Hi ${firstName},</p><p>A new task has been assigned to you: <strong>${taskTitle}</strong>.</p><p>Log in to <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/tasks">view your tasks</a>.</p>`,
  }
}

export function effortApprovedEmail(firstName: string, email: string, hours: number): EmailOptions {
  return {
    to: email,
    subject: 'Your timesheet has been approved',
    html: `<p>Hi ${firstName},</p><p>Your timesheet of <strong>${hours} hours</strong> has been approved by your manager.</p><p>View your <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/effort">effort log</a>.</p>`,
  }
}

export function registrationPendingEmail(managerEmail: string, managerFirstName: string, employeeName: string): EmailOptions {
  return {
    to: managerEmail,
    subject: `New employee registration pending approval: ${employeeName}`,
    html: `<p>Hi ${managerFirstName},</p><p><strong>${employeeName}</strong> has registered on SkillForge and selected you as their manager. Please <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/admin">approve or reject</a> their account.</p>`,
  }
}
