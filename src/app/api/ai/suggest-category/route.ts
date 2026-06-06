import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { text } = await req.json();
  if (!text) return NextResponse.json({ error: "缺少文本" }, { status: 400 });

  // Get user's expense categories for suggestion
  const categories = await prisma.category.findMany({
    where: { userId: user.id, parentId: null, type: "EXPENSE", isDeleted: false },
    select: { id: true, name: true, icon: true },
  });

  if (categories.length === 0) {
    return NextResponse.json({ error: "没有可用分类" }, { status: 400 });
  }

  const categoryList = categories.map((c) => `${c.icon} ${c.name}`).join("\n");

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 100,
      system: "你是一个记账分类助手。根据用户的消费描述，从提供的分类列表中选出最匹配的一个。只返回分类名称，不要其他文字。",
      messages: [
        {
          role: "user",
          content: `消费描述：${text}\n\n可选分类：\n${categoryList}`,
        },
      ],
    });

    const text2 = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();

    // Match returned name to category
    const matched = categories.find(
      (c) => c.name === text2 || text2.includes(c.name) || c.name.includes(text2)
    );

    if (matched) {
      return NextResponse.json({ categoryId: matched.id, name: matched.name, icon: matched.icon });
    }

    // Fuzzy match
    const fuzzy = categories.find((c) =>
      text2.includes(c.name) || c.name.includes(text2)
    );
    if (fuzzy) {
      return NextResponse.json({ categoryId: fuzzy.id, name: fuzzy.name, icon: fuzzy.icon });
    }

    return NextResponse.json({ categoryId: null, name: null });
  } catch {
    return NextResponse.json({ error: "识别失败" }, { status: 500 });
  }
}
