import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export async function POST(req: Request) {
  try {
    const { image, mimeType } = await req.json();
    if (!image || !mimeType) {
      return NextResponse.json({ error: "缺少图片数据" }, { status: 400 });
    }

    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 500,
      system: "你是一个购物/餐饮小票识别助手。从图片中提取关键信息，只返回 JSON 格式，不要有其他文字。",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `从这张小票/收据图片中提取以下信息，返回 JSON 格式：
{
  "amount": 总金额（数字，不含货币符号）,
  "merchant": "商家名称",
  "date": "交易日期（YYYY-MM-DD 格式）",
  "items": ["商品1", "商品2"],
  "category": "建议的分类（餐饮/交通/购物/娱乐/医疗/教育/居住/旅行/个人/人情/其他之一）",
  "note": "备注说明"
}

如果无法清晰识别某些字段，amount 设为 0，其他字段设为 null。`,
            },
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mimeType as "image/jpeg" | "image/png" | "image/webp",
                data: image,
              },
            },
          ],
        },
      ],
    });

    const text = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n");

    // Extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "AI 无法识别此图片" }, { status: 400 });
    }

    const parsed = JSON.parse(jsonMatch[0]);

    return NextResponse.json({
      amount: parsed.amount || 0,
      merchant: parsed.merchant || null,
      date: parsed.date || null,
      items: parsed.items || [],
      category: parsed.category || "其他",
      note: parsed.note || null,
    });
  } catch (err) {
    console.error("Receipt parsing failed:", err);
    return NextResponse.json(
      { error: "识别失败，请重试或手动输入" },
      { status: 500 },
    );
  }
}
