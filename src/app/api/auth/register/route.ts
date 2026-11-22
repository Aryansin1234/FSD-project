import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { sendEmail, registrationPendingEmail } from '@/lib/email'

export async function POST(request: Request) {
  try {
    const { firstName, lastName, email, password, role, department, managerId } = await request.json()

    if (!firstName || !lastName || !email || !password) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 })
    }

    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 })
    }

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
    if (existing) {
      return NextResponse.json({ error: 'Email already registered' }, { status: 409 })
    }

    // Find or create department
    let deptId: string | undefined
    if (department) {
      const dept = await prisma.department.findFirst({ where: { name: department } })
      deptId = dept?.id
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const dbRole = (role?.toLowerCase() || 'employee') as 'employee' | 'manager' | 'admin' | 'executive'

    const user = await prisma.user.create({
      data: {
        firstName,
        lastName,
        email: email.toLowerCase(),
        passwordHash,
        role: dbRole,
        departmentId: deptId,
        managerId: managerId || null,
        isActive: false,
      },
    })

    // Notify manager by email
    if (managerId) {
      const manager = await prisma.user.findUnique({ where: { id: managerId } })
      if (manager) {
        await sendEmail(registrationPendingEmail(
          manager.email,
          manager.firstName,
          `${firstName} ${lastName}`,
        ))
      }
    }

    return NextResponse.json({ pending: true, userId: user.id }, { status: 201 })
  } catch (err) {
    console.error('[register]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
