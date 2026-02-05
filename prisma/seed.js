"use strict";
// prisma/seed.ts
// Run:  npx ts-node prisma/seed.ts
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    // ── Upsert 3 test users ─────────────────────────
    const alice = await prisma.user.upsert({
        where: { username: 'alice' },
        update: {},
        create: { id: 1, username: 'alice', avatar: null, password: 'hashed_pw' },
    });
    const bob = await prisma.user.upsert({
        where: { username: 'bob' },
        update: {},
        create: { id: 2, username: 'bob', avatar: null, password: 'hashed_pw' },
    });
    const charlie = await prisma.user.upsert({
        where: { username: 'charlie' },
        update: {},
        create: { id: 3, username: 'charlie', avatar: null, password: 'hashed_pw' },
    });
    // ── Create a PUBLIC channel owned by alice ──────
    const general = await prisma.channel.create({
        data: {
            name: 'general',
            type: 'PUBLIC',
            ownerId: alice.id,
        },
    });
    // ── Add all 3 users as members ──────────────────
    await prisma.channelMember.createMany({
        data: [
            { userId: alice.id, channelId: general.id, role: 'OWNER' },
            { userId: bob.id, channelId: general.id, role: 'MEMBER' },
            { userId: charlie.id, channelId: general.id, role: 'MEMBER' },
        ],
    });
    console.log('Seed complete:');
    console.log('  Users   →  alice (1), bob (2), charlie (3)');
    console.log('  Channel →  #general (id depends on DB, check output):', general.id);
}
main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
