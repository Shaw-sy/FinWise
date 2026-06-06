import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const accountId = searchParams.get("accountId");
  const categoryId = searchParams.get("categoryId");
  const page = parseInt(searchParams.get("page") || "1");
  const pageSize = parseInt(searchParams.get("pageSize") || "50");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  const where: Record<string, unknown> = { userId: user.id };

  if (type && type !== "ALL") where.type = type;
  if (accountId) where.accountId = accountId;
  if (categoryId) where.categoryId = categoryId;

  if (startDate || endDate) {
    where.date = {} as Record<string, Date>;
    if (startDate) (where.date as Record<string, Date>).gte = new Date(startDate);
    if (endDate) (where.date as Record<string, Date>).lte = new Date(endDate);
  }

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where: where as never,
      orderBy: { date: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        account: { select: { id: true, name: true, icon: true } },
        toAccount: { select: { id: true, name: true, icon: true } },
        category: { select: { id: true, name: true, icon: true, type: true } },
        tags: { include: { tag: { select: { id: true, name: true, color: true } } } },
      },
    }),
    prisma.transaction.count({ where: where as never }),
  ]);

  return NextResponse.json({ transactions, total, page, pageSize });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json();
  const { type, amount, accountId, categoryId, date, note, toAccountId } = json;

  if (!type || !amount || !accountId || !categoryId || !date) {
    return NextResponse.json({ error: "缺少必填字段" }, { status: 400 });
  }

  const parsedAmount = parseFloat(amount);
  if (isNaN(parsedAmount) || parsedAmount <= 0) {
    return NextResponse.json({ error: "金额必须大于 0" }, { status: 400 });
  }

  return await prisma.$transaction(async (tx) => {
    const account = await tx.account.findFirst({
      where: { id: accountId, userId: user.id, isDeleted: false },
    });
    if (!account) {
      throw new Error("账户不存在");
    }

    const category = await tx.category.findFirst({
      where: { id: categoryId, userId: user.id },
    });
    if (!category) {
      throw new Error("分类不存在");
    }

    // Create the transaction
    const transaction = await tx.transaction.create({
      data: {
        userId: user.id,
        type,
        amount: parsedAmount,
        accountId,
        toAccountId: toAccountId || null,
        categoryId,
        date: new Date(date),
        note: note || null,
      },
    });

    // Update account balance
    let balanceDelta = 0;
    switch (type) {
      case "INCOME":
      case "REFUND":
        balanceDelta = parsedAmount;
        break;
      case "EXPENSE":
        balanceDelta = -parsedAmount;
        break;
      case "TRANSFER":
        balanceDelta = -parsedAmount;
        if (toAccountId) {
          await tx.account.update({
            where: { id: toAccountId },
            data: { balance: { increment: parsedAmount } },
          });
        }
        break;
    }

    await tx.account.update({
      where: { id: accountId },
      data: { balance: { increment: balanceDelta } },
    });

    // Anomaly detection: check if this expense is unusual for this category
    let anomaly: { message: string; severity: "low" | "medium" | "high" } | null = null;

    if (type === "EXPENSE") {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const recentExpenses = await tx.transaction.aggregate({
        where: {
          userId: user.id,
          categoryId,
          type: "EXPENSE",
          date: { gte: thirtyDaysAgo },
          id: { not: transaction.id },
        },
        _avg: { amount: true },
        _count: true,
      });

      const avgAmount = Number(recentExpenses._avg.amount || 0);
      const txCount = recentExpenses._count;

      if (txCount >= 3 && avgAmount > 0 && parsedAmount > avgAmount * 2) {
        anomaly = {
          message: `这笔支出 (¥${parsedAmount}) 比该分类近30天平均 (¥${avgAmount.toFixed(0)}) 高出 ${Math.round((parsedAmount / avgAmount - 1) * 100)}%，请注意检查`,
          severity: parsedAmount > avgAmount * 3 ? "high" : "medium",
        };
      }
    }

    return NextResponse.json({ transaction, anomaly }, { status: 201 });
  });
}
