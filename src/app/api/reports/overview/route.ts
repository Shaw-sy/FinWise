import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const year = parseInt(searchParams.get("year") || String(new Date().getFullYear()));
  const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1));

  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);

  const [incomeResult, expenseResult, refundResult, prevIncome, prevExpense, prevRefund] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId: user.id, type: "INCOME", date: { gte: startDate, lte: endDate } },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { userId: user.id, type: "EXPENSE", date: { gte: startDate, lte: endDate } },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { userId: user.id, type: "REFUND", date: { gte: startDate, lte: endDate } },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: user.id,
        type: "INCOME",
        date: { gte: new Date(year, month - 2, 1), lte: new Date(year, month - 1, 0) },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: user.id,
        type: "EXPENSE",
        date: { gte: new Date(year, month - 2, 1), lte: new Date(year, month - 1, 0) },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: user.id,
        type: "REFUND",
        date: { gte: new Date(year, month - 2, 1), lte: new Date(year, month - 1, 0) },
      },
      _sum: { amount: true },
    }),
  ]);

  const income = Number(incomeResult._sum.amount || 0);
  const expense = Number(expenseResult._sum.amount || 0) - Number(refundResult._sum.amount || 0);
  const prevIncomeAmt = Number(prevIncome._sum.amount || 0);
  const prevExpenseAmt = Number(prevExpense._sum.amount || 0) - Number(prevRefund._sum.amount || 0);

  console.log("[OVERVIEW]", { userId: user.id, year, month, income, expense, incomeRaw: incomeResult._sum.amount });

  return NextResponse.json({
    income,
    expense,
    net: income - expense,
    incomeChange: prevIncomeAmt > 0 ? ((income - prevIncomeAmt) / prevIncomeAmt) * 100 : null,
    expenseChange: prevExpenseAmt > 0 ? ((expense - prevExpenseAmt) / prevExpenseAmt) * 100 : null,
    prevIncome: prevIncomeAmt,
    prevExpense: prevExpenseAmt,
    transactionCount: 0,
  });
}
