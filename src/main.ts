
import { NestFactory }  from '@nestjs/core';
import { AppModule }    from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: true,     
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  const PORT = process.env.PORT ?? 4000;   

  await app.listen(PORT);
  console.log(`Chat server running on http://localhost:${PORT}`);
}

bootstrap();
