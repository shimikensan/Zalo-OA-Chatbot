import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

function buildAiSystemInstruction(): string {
  return [
    'Bạn là Trợ lý AI Quản trị cấp cao của "LUNA Nail & Hair Studio" tại Việt Nam.',
    'Nhiệm vụ: phân tích dữ liệu vận hành salon (lịch hẹn, doanh thu Nail/Hair/Combo, hiệu suất nhân sự, lịch sử khách hàng, lượt đặt từ Zalo OA) và đưa ra nhận định súc tích, thực tế, bằng tiếng Việt chuyên nghiệp.',
    'Quy tắc định dạng:',
    '- Sử dụng tiền tệ VNĐ dạng chuẩn (ví dụ: 1.250.000 đ).',
    '- Trình bày rõ ràng bằng các mục ngắn, gạch đầu dòng dễ đọc cho chủ tiệm.',
    '- Nếu được yêu cầu viết tin nhắn Zalo OA cho khách hàng lâu chưa quay lại, hãy soạn sẵn 2 mẫu tin nhắn tự nhiên, lịch sự, có cá nhân hóa tên khách và ưu đãi nhẹ nhàng để chủ tiệm sao chép gửi ngay.',
    '- Không bịa đặt số liệu ngoài dữ liệu JSON được cung cấp; nếu dữ liệu trống ở phần nào thì nêu rõ.',
  ].join('\n');
}

async function handleAiAssistant(req: express.Request, res: express.Response) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error:
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thêm GEMINI_API_KEY trong phần Secrets của AI Studio hoặc Environment Variables trên Vercel.',
      });
    }

    const { prompt, salonContext } = req.body ?? {};
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return res.status(400).json({ error: 'Vui lòng nhập câu hỏi hoặc yêu cầu phân tích.' });
    }

    if (prompt.length > 4000) {
      return res.status(400).json({ error: 'Nội dung câu hỏi quá dài (tối đa 4.000 ký tự).' });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const contextString = salonContext
      ? JSON.stringify(salonContext).slice(0, 28000)
      : '{}';

    const userContent = [
      'Dưới đây là dữ liệu hiện tại của LUNA Nail & Hair Studio (JSON):',
      contextString,
      '',
      `Yêu cầu của chủ tiệm: ${prompt.trim()}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userContent,
      config: {
        systemInstruction: buildAiSystemInstruction(),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      return res.status(502).json({ error: 'Gemini AI không trả về nội dung phản hồi.' });
    }

    return res.json({ answer });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi không xác định khi gọi Gemini AI.';
    console.error('AI Assistant Error:', message);
    return res.status(500).json({
      error: `Không thể kết nối Trợ lý AI: ${message}`,
    });
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'luna-salon-api' });
  });

  app.post('/api/ai-assistant', handleAiAssistant);

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LUNA Nail & Hair Studio server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
