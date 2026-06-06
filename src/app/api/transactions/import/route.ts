import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";
import Papa from "papaparse";

export async function POST(req: Request) {
  try {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { csvText, accountId, categoryId } = await req.json();

  if (!csvText || !accountId) {
    return NextResponse.json({ error: "缺少必填字段" }, { status: 400 });
  }

  // Verify account belongs to user
  const account = await prisma.account.findFirst({
    where: { id: accountId, userId: user.id, isDeleted: false },
  });
  if (!account) return NextResponse.json({ error: "账户不存在" }, { status: 400 });

  // Strip metadata header (Alipay exports have info lines before the CSV data)
  const dataStart = csvText.split("\n").findIndex((l) => l.startsWith("交易时间"));
  const cleanCsv = dataStart > 0 ? csvText.split("\n").slice(dataStart).join("\n") : csvText;

  // Parse CSV
  const result = Papa.parse(cleanCsv, { header: true, skipEmptyLines: true });
  const rows = result.data as Record<string, string>[];

  if (rows.length === 0) {
    return NextResponse.json({ error: "CSV 文件为空或格式不正确" }, { status: 400 });
  }

  // Detect format from headers
  const headers = Object.keys(rows[0]);
  const isAlipay = headers.some((h) => h.includes("交易分类"));
  const isWechat = headers.some((h) => h.includes("当前状态"));

  if (!isAlipay && !isWechat) {
    return NextResponse.json({ error: "未识别的账单格式，请使用支付宝或微信导出的 CSV" }, { status: 400 });
  }

  // Parse rows into our transaction format
  const transactions: Array<{
    type: "INCOME" | "EXPENSE" | "REFUND";
    amount: number;
    date: Date;
    note: string;
  }> = [];

  for (const row of rows) {
    if (isAlipay) {
      const time = row["交易时间"];
      const direction = row["收/支"];
      const amountStr = row["金额"];
      const note = [row["交易对方"], row["商品说明"]].filter(Boolean).join(" · ");
      const status = row["交易状态"];

      if (!time || !direction || !amountStr || status !== "交易成功") continue;

      const amount = parseFloat(amountStr);
      if (isNaN(amount) || amount <= 0) continue;

      let type: "INCOME" | "EXPENSE" | "REFUND";
      if (direction === "收入") type = "INCOME";
      else type = "EXPENSE";

      transactions.push({
        type,
        amount,
        date: new Date(time.replace(" ", "T")),
        note,
      });
    } else if (isWechat) {
      const time = row["交易时间"];
      const direction = row["收/支"];
      const amountStr = row["金额(元)"];
      const note = [row["交易对方"], row["商品"]].filter(Boolean).join(" · ");
      const status = row["当前状态"];

      if (!time || !direction || !amountStr || status !== "支付成功") continue;

      const amount = parseFloat(amountStr);
      if (isNaN(amount) || amount <= 0) continue;

      let type: "INCOME" | "EXPENSE" | "REFUND";
      if (direction === "收入") type = "INCOME";
      else type = "EXPENSE";

      transactions.push({
        type,
        amount,
        date: new Date(time.replace(" ", "T")),
        note,
      });
    }
  }

  if (transactions.length === 0) {
    return NextResponse.json({ error: "没有找到可导入的交易记录" }, { status: 400 });
  }

  // Return preview first if no confirm flag
  const isConfirm = req.headers.get("x-confirm") === "true";

  if (!isConfirm) {
    return NextResponse.json({
      total: transactions.length,
      preview: transactions.slice(0, 5),
      sample: { first: transactions[0], last: transactions[transactions.length - 1] },
    });
  }

  // Resolve default category
  let resolvedCategoryId = categoryId;
  if (!resolvedCategoryId) {
    const defaultCat = await prisma.category.findFirst({
      where: { userId: user.id, type: "EXPENSE", parentId: null, isDeleted: false },
      orderBy: { createdAt: "asc" },
    });
    if (defaultCat) resolvedCategoryId = defaultCat.id;
  }

  // AI auto-categorize each transaction based on note
  const txWithNotes = transactions.filter((t) => t.note);
  if (txWithNotes.length > 0) {
    try {
      const categories = await prisma.category.findMany({
        where: { userId: user.id, parentId: null, type: "EXPENSE", isDeleted: false },
        select: { id: true, name: true },
      });
      const catNames = categories.map((c) => c.name).join(", ");
      const items = txWithNotes.map((t, i) => `${i + 1}. "${t.note}"`).join("\n");

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY!,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 500,
          system: `Classify each expense into: ${catNames}. Reply one category per line, numbered 1-${txWithNotes.length}. Only the category name.`,
          messages: [{ role: "user", content: `Classify:
${items}` }],
        }),
      });

      const json = await response.json();
      const text = json.content?.filter((b: any) => b.type === "text").map((b: any) => b.text).join("") || "";
      const lines = text.split("\n");

      for (let i = 0; i < txWithNotes.length && i < lines.length; i++) {
        const line = lines[i].replace(/^\d+[\.\s]*/, "").trim();
        const match = categories.find((c) => line.includes(c.name) || c.name.includes(line));
        if (match) {
          const txIndex = transactions.findIndex((t) => t === txWithNotes[i]);
          if (txIndex >= 0) {
            (transactions[txIndex] as any).categoryOverride = match.id;
          }
        }
      }
    } catch (e) {
      console.error("AI categorization failed:", e);
    }
  }

  // Batch create transactions
  let balanceDelta = 0;

  for (const t of transactions) {
    const finalCatId = (t as any).categoryOverride || resolvedCategoryId;
    await prisma.transaction.create({
      data: {
        type: t.type,
        amount: t.amount,
        date: t.date,
        note: t.note || null,
        user: { connect: { id: user.id } },
        account: { connect: { id: accountId } },
        category: { connect: { id: finalCatId } },
      },
    });
    balanceDelta += t.type === "INCOME" ? t.amount : -t.amount;
  }

  await prisma.account.update({
    where: { id: accountId },
    data: { balance: { increment: balanceDelta } },
  });

  const created = transactions.length;

  return NextResponse.json({
    success: true,
    imported: created,
    totalAmount: transactions.reduce((s, t) => s + t.amount, 0),
  });
  } catch (e) {
    console.error("Import failed:", e);
    return NextResponse.json({ error: "导入失败，请检查文件格式" }, { status: 500 });
  }
}
