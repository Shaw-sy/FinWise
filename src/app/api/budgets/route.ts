import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const year = parseInt(searchParams.get("year") || String(new Date().getFullYear()));
  const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1));
  const budgets = await prisma.budget.findMany({
    where: {
      userId: user.id,
      year,
      OR: [
        { period: "YEARLY" },
        { period: "MONTHLY", month },
        { period: "CUSTOM" },
      ],
    },
    include: {
      category: {
        select: { id: true, name: true, icon: true, parentId: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Get all budget category IDs including children
  const categoryIds = budgets.map((b) => b.categoryId);
  const childCategories = await prisma.category.findMany({
    where: { parentId: { in: categoryIds }, isDeleted: false },
    select: { id: true, parentId: true },
  });

  // Map parent -> all child IDs for transaction lookup
  const childMap = new Map<string, string[]>();
  for (const child of childCategories) {
    const list = childMap.get(child.parentId!) || [];
    list.push(child.id);
    childMap.set(child.parentId!, list);
  }

  // Calculate spent amount for each budget
  const budgetsWithSpent = await Promise.all(
    budgets.map(async (budget) => {
      let startDate: Date;
      let endDate: Date;

      switch (budget.period) {
        case "YEARLY":
          startDate = new Date(year, 0, 1);
          endDate = new Date(year, 11, 31);
          break;
        case "MONTHLY":
          startDate = new Date(year, month - 1, 1);
          endDate = new Date(year, month, 0);
          break;
        case "CUSTOM":
          startDate = budget.startDate || new Date(year, month - 1, 1);
          endDate = budget.endDate || new Date(year, month, 0);
          break;
      }

      // Include children category IDs
      const ids = [budget.categoryId, ...(childMap.get(budget.categoryId) || [])];

      const [expenseResult, refundResult] = await Promise.all([
        prisma.transaction.aggregate({
          where: {
            userId: user.id,
            categoryId: { in: ids },
            type: "EXPENSE",
            date: { gte: startDate, lte: endDate },
          },
          _sum: { amount: true },
        }),
        prisma.transaction.aggregate({
          where: {
            userId: user.id,
            categoryId: { in: ids },
            type: "REFUND",
            date: { gte: startDate, lte: endDate },
          },
          _sum: { amount: true },
        }),
      ]);

      const amount = Number(budget.amount);
      const spent = Number(expenseResult._sum.amount || 0) - Number(refundResult._sum.amount || 0);

      return {
        ...budget,
        amount,
        spent,
        progress: amount > 0 ? Math.min(spent / amount, 1) : 0,
      };
    }),
  );

  return NextResponse.json(budgetsWithSpent);
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const json = await req.json();
    const { categoryId, period, amount, month, year } = json;

    if (!categoryId || !period || !amount || !year) {
      return NextResponse.json({ error: "缺少必填字段" }, { status: 400 });
    }

    const budget = await prisma.budget.create({
      data: {
        userId: user.id,
        categoryId,
        period,
        amount: parseFloat(amount),
        month: period === "MONTHLY" ? (month || new Date().getMonth() + 1) : null,
        year: parseInt(year),
      },
    });

    return NextResponse.json(budget, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}
