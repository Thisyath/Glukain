import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
const prisma = new PrismaClient();
const hash = await argon2.hash('TestPass123');
const u = await prisma.user.create({
  data: { name: 'Test Patient', email: 'testpatient@example.com', passwordHash: hash, role: 'PATIENT', emailVerifiedAt: new Date() },
});
console.log('created', u.id, u.email);
await prisma.$disconnect();