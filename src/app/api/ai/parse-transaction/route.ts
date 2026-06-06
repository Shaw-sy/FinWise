import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { text } = await req.json();
  if (!text || text.trim().length < 2) {
    return NextResponse.json({ error: "请输入记账内容" }, { status: 400 });
  }

  // Fetch user's categories and accounts for matching
  const [categories, accounts] = await Promise.all([
    prisma.category.findMany({
      where: { userId: user.id, isDeleted: false },
      select: { id: true, name: true, type: true, icon: true, parentId: true },
    }),
    prisma.account.findMany({
      where: { userId: user.id, isDeleted: false },
      select: { id: true, name: true, icon: true },
    }),
  ]);

  const catList = categories.map((c) => `${c.id}::${c.name}::${c.type}${c.parentId ? "" : "|大类"}`).join("\n");
  const acctList = accounts.map((a) => `${a.id}::${a.name}`).join("\n");

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 200,
      temperature: 0,
      system: "你是一个记账解析器。从用户输入中提取交易信息。只输出JSON，不要其他文字。如果无法确定账户，把accountId设为空。日期默认今天。",
      messages: [{
        role: "user",
        content: `解析以下记账文字为JSON，只输出JSON：\n\n"${text}"\n\n可用的分类(id::name::type)：\n${catList}\n\n可用的账户(id::name)：\n${acctList}\n\n规则：\n- 根据语义匹配最合适的分类和账户\n- type只能是EXPENSE、INCOME或TRANSFER\n- 金额只输出数字，不要货币符号\n- 日期格式YYYY-MM-DD，未提及则用今天\n- categoryId填匹配的分类id，categoryName填分类名称\n- accountId填匹配的账户id，accountName填账户名称\n\n输出格式：{"type":"EXPENSE|INCOME|TRANSFER","amount":数字,"categoryId":"分类id","categoryName":"分类名称","accountId":"账户id或空","accountName":"账户名称或空","note":"备注","date":"YYYY-MM-DD"}`,
      }],
    });

    const content = response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("")
      .trim();

    // Extract JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "无法解析，请换种说法试试" }, { status: 400 });
    }

    const parsed = JSON.parse(jsonMatch[0]);

    if (!parsed.amount || parsed.amount <= 0) {
      return NextResponse.json({ error: "没有识别到金额" }, { status: 400 });
    }

    // Match category by ID first, then by name as fallback
    let matchedCategory = categories.find((c) => c.id === parsed.categoryId);
    if (!matchedCategory && parsed.categoryName) {
      matchedCategory = categories.find((c) => c.name === parsed.categoryName || c.name.includes(parsed.categoryName));
    }

    // Match account by ID first, then by name
    let matchedAccount = parsed.accountId ? accounts.find((a) => a.id === parsed.accountId) : null;
    if (!matchedAccount && parsed.accountName) {
      matchedAccount = accounts.find((a) => a.name === parsed.accountName || a.name.includes(parsed.accountName));
    }

    // Default to first account if no match
    const defaultAccount = accounts[0] || null;

    return NextResponse.json({
      type: parsed.type || "EXPENSE",
      amount: parsed.amount,
      categoryId: matchedCategory?.id || "",
      categoryName: matchedCategory?.name || parsed.categoryName || "未识别",
      categoryIcon: matchedCategory?.icon || "",
      accountId: matchedAccount?.id || defaultAccount?.id || "",
      accountName: matchedAccount?.name || defaultAccount?.name || parsed.accountName || "未识别",
      accountIcon: matchedAccount?.icon || defaultAccount?.icon || "",
      note: parsed.note || "",
      date: parsed.date || new Date().toISOString().slice(0, 10),
      confidence: matchedCategory ? "high" : "low",
    });
  } catch (err) {
    console.error("NL parse failed:", err);
    return NextResponse.json({ error: "解析失败，请稍后重试" }, { status: 500 });
  }
}
