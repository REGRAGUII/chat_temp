"use strict";
// src/main.ts
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    // ── CORS ────────────────────────────────────────
    // example.html connects from file:// or localhost:3000 → allow all origins in dev
    app.enableCors({
        origin: true, // echo back the requesting origin
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    });
    // ── Port ────────────────────────────────────────
    const PORT = process.env.PORT ?? 4000; // matches example.html's io('http://localhost:4000/chat')
    await app.listen(PORT);
    console.log(`Chat server running on http://localhost:${PORT}`);
}
bootstrap();
