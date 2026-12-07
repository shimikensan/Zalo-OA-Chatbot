import { GoogleGenAI, ThinkingLevel } from '@google/genai';

interface VercelRequest {
  method?: string;
  body?: {
    prompt?: string;
    salonContext?: unknown;
  };
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return res.status(503).json({
      error: 'Chưa cấu hình GEMINI_API_KEY trong Environment Variables trên Vercel.',
    });
  }

  const { prompt, salonContext } = req.body ?? {};
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Vui lòng nhập yêu cầu phân tích.' });
  }

  try {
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        'Dữ liệu LUNA Nail & Hair Studio (JSON):',
        contextString,
        '',
        `Yêu cầu: ${prompt.trim()}`,
      ].join('\n'),
      config: {
        systemInstruction:
          'Bạn là Trợ lý AI Quản trị của LUNA Nail & Hair Studio tại Việt Nam. Hãy phân tích dữ liệu chính xác, ngắn gọn, định dạng tiền tệ VNĐ và đưa ra đề xuất thực tế bằng tiếng Việt.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      return res.status(502).json({ error: 'Không nhận được phản hồi từ Gemini AI.' });
    }

    return res.status(200).json({ answer });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi kết nối Gemini AI.';
    return res.status(500).json({ error: message });
  }
}
