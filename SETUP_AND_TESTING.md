# Chat Module — Setup & Testing Guide

## Final project layout

```
project-root/
├── .env.example          ← copy → .env
├── package.json
├── tsconfig.json
├── prisma/
│   ├── schema.prisma     ← all DB models
│   └── seed.ts           ← creates test users + #general
└── src/
    ├── main.ts           ← bootstrap entry-point
    ├── app.module.ts     ← root module
    ├── prisma/
    │   ├── prisma.module.ts
    │   └── prisma.service.ts
    └── chat/
        ├── chat.module.ts      ← your file
        ├── chat.service.ts     ← your file
        ├── chat.controller.ts  ← your file
        ├── chat.gateway.ts     ← your file
        └── chat.types.ts       ← your file
```

---

## 1. Install dependencies

```bash
npm install
```

---

## 2. Pick a database

### Option A — SQLite (fastest, no server needed)

Open `prisma/schema.prisma` and change the datasource block to:

```prisma
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}
```

Create `.env` at the project root with:

```
DATABASE_URL="file:./dev.db"
```

### Option B — PostgreSQL (closer to production)

Keep `schema.prisma` as-is (provider = `postgresql`).

Copy `.env.example` → `.env` and fill in your connection string:

```
DATABASE_URL="postgresql://user:password@localhost:5432/transcendence_chat"
```

Make sure PostgreSQL is running and the database exists:

```bash
psql -U postgres -c "CREATE DATABASE transcendence_chat;"
```

---

## 3. Generate Prisma Client & migrate

```bash
npx prisma generate        # generates the typed client from schema.prisma
npx prisma migrate dev     # creates tables (writes a migration file)
```

---

## 4. Seed test data

The seed creates three users and one public channel so you have something to connect to immediately:

| id | username |
|----|----------|
| 1  | alice    |
| 2  | bob      |
| 3  | charlie  |

```bash
npm run seed
```

The console will print the channel id that was created (usually `1`).

---

## 5. Start the server

```bash
npm run start:dev          # watch mode — restarts on file changes
```

You should see:

```
Chat server running on http://localhost:4000
```

Leave this terminal open.

---

## 6. Test with example.html (WebSocket flows)

Open `example.html` in a browser directly (no extra server needed — it's a single file).

### 6a — Connect as alice

1. The "Enter your User ID" field defaults to `1` (alice). Click **Connect**.
2. The browser console should show `Authenticated: { success: true }`.
3. The sidebar populates with `#general`.

### 6b — Send a message

1. Click `#general` in the sidebar.
2. Type anything in the input and press **Enter**.
3. The message appears in the chat area.

### 6c — Open a second tab as bob

1. Open `example.html` in a **new browser tab**.
2. Change the User ID to `2`, click **Connect**.
3. Click `#general`.
4. You should see alice's message already in the history.
5. Type a message — it appears in **both** tabs in real time.

### 6d — Typing indicator

1. In bob's tab, start typing (don't press Enter).
2. In alice's tab you should see *"User 2 is typing…"* appear and disappear after 2 seconds of inactivity.

### 6e — Create a new channel

1. In alice's tab click **Create Channel**.
2. Enter a name (e.g. `lobby`), type `PUBLIC`, leave password blank.
3. Click **Join Channel** in bob's tab, enter the channel id that was printed.
4. Both tabs can now chat in `#lobby`.

### 6f — Protected channel

1. Alice clicks **Create Channel**, name `secret`, type `PROTECTED`, password `hello`.
2. Bob clicks **Join Channel**, enters the channel id.
   - If he skips the password prompt or enters the wrong one he gets an error.
   - If he enters `hello` he joins successfully.

### 6g — Direct message

This part needs a small addition to example.html (the DM UI isn't wired up yet). You can test it via curl instead — see section 7d below.

---

## 7. Test with curl (REST endpoints)

These hit the HTTP controller directly. The server must still be running on port 4000.

### 7a — List all public/protected channels

```bash
curl http://localhost:4000/chat/channels
```

### 7b — Create a channel via REST

```bash
curl -X POST http://localhost:4000/chat/channels \
  -H "Content-Type: application/json" \
  -d '{ "name": "rest-channel", "type": "PUBLIC", "ownerId": 1 }'
```

### 7c — Join that channel as bob

Replace `<channel-id>` with the id returned above.

```bash
curl -X POST http://localhost:4000/chat/channels/<channel-id>/join \
  -H "Content-Type: application/json" \
  -d '{ "userId": 2 }'
```

### 7d — Create a DM between alice and charlie

```bash
curl -X POST http://localhost:4000/chat/dm \
  -H "Content-Type: application/json" \
  -d '{ "user1Id": 1, "user2Id": 3 }'
```

Call it again with the same ids — it returns the **same** channel (no duplicate).

### 7e — Send a message via REST

```bash
curl -X POST http://localhost:4000/chat/messages \
  -H "Content-Type: application/json" \
  -d '{ "content": "hello from curl", "channelId": 1, "senderId": 1 }'
```

### 7f — Fetch message history

```bash
curl "http://localhost:4000/chat/channels/1/messages?userId=1&limit=10"
```

### 7g — Block a user

```bash
# alice blocks charlie
curl -X POST http://localhost:4000/chat/block \
  -H "Content-Type: application/json" \
  -d '{ "blockerId": 1, "blockedId": 3 }'
```

After this, alice's message history will automatically hide all of charlie's messages.

### 7h — Unblock

```bash
curl -X POST http://localhost:4000/chat/unblock \
  -H "Content-Type: application/json" \
  -d '{ "blockerId": 1, "blockedId": 3 }'
```

### 7i — Mute a user in a channel (duration in minutes)

```bash
# mute bob in channel 1 for 5 minutes
curl -X POST http://localhost:4000/chat/mute \
  -H "Content-Type: application/json" \
  -d '{ "channelId": 1, "userId": 2, "duration": 5 }'
```

Bob will get a 403 "You are muted in this channel" if he tries to send a message in that channel before the 5 minutes are up.

### 7j — Leave a channel

```bash
# bob leaves channel 1
curl -X POST http://localhost:4000/chat/channels/1/leave \
  -H "Content-Type: application/json" \
  -d '{ "userId": 2 }'
```

Try it again — you get a 404 "Not a member".  
Try it as alice (owner) — you get a 400 "Owner cannot leave".

---

## 8. Quick sanity checklist

| What to verify | How |
|---|---|
| WebSocket connects | Browser console: `Connected to chat server` |
| Authentication works | Console: `Authenticated: { success: true }` |
| Messages are real-time | Send in one tab, see instantly in another |
| Typing indicator works | Type without sending; other tab shows indicator |
| Password-protected join fails | Wrong password → `alert('Error: Invalid password')` |
| Block hides messages | Block via curl, refresh history — blocked user's messages gone |
| Mute blocks sending | Mute via curl, try sending in example.html — error pops up |
| Owner can't leave | curl leave as user 1 → 400 error |
| Duplicate DM is idempotent | POST `/chat/dm` twice with same users → same channel id |
