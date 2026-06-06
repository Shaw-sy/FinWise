import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";
import { startOfDay, endOfMonth, differenceInCalendarDays } from "date-fns";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const period = searchParams.get("period") || "month";

  const today = startOfDay(new Date());

  // Calculate period range
  let daysInPeriod: number;
  let currentDayInPeriod: number;
  let daysRemaining: number;
  let periodStart: Date;
  let periodEnd: Date;

  if (period === "week") {
    const day = today.getDay(); // 0=Sun
    const diffToMon = day === 0 ? 6 : day - 1;
    periodStart = new Date(today);
    periodStart.setDate(today.getDate() - diffToMon);
    periodEnd = new Date(periodStart);
    periodEnd.setDate(periodStart.getDate() + 6);
    daysInPeriod = 7;
    currentDayInPeriod = Math.min(7, diffToMon + 1);
    daysRemaining = 7 - currentDayInPeriod;
  } else {
    periodStart = new Date(today.getFullYear(), today.getMonth(), 1);
    periodEnd = endOfMonth(today);
    daysInPeriod = periodEnd.getDate();
    currentDayInPeriod = today.getDate();
    daysRemaining = differenceInCalendarDays(periodEnd, today) + 1;
  }

  const [accounts, monthlyExpenseResult, monthlyIncomeResult, budgetsResult] = await Promise.all([
    prisma.account.findMany({
      where: { userId: user.id, isDeleted: false },
      select: { balance: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: user.id,
        type: "EXPENSE",
        date: { gte: periodStart, lte: periodEnd },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId: user.id,
        type: "INCOME",
        date: { gte: periodStart, lte: periodEnd },
      },
      _sum: { amount: true },
    }),
    prisma.budget.findMany({
      where: {
        userId: user.id,
        year: today.getFullYear(),
        OR: [
          { period: "MONTHLY", month: today.getMonth() + 1 },
          { period: "YEARLY" },
        ],
      },
      select: { amount: true },
    }),
  ]);

  const totalBalance = accounts.reduce((s, a) => s + Number(a.balance), 0);
  const monthlyExpense = Number(monthlyExpenseResult._sum.amount || 0);
  const monthlyIncome = Number(monthlyIncomeResult._sum.amount || 0);
  const totalBudgeted = budgetsResult.reduce((s, b) => s + Number(b.amount), 0);

  // Calculate daily allowance
  // If user set budgets: use remaining budget as living money.
  // In week mode, monthly budget is divided by 4 for a weekly portion.
  // Otherwise: use current total balance.
  const hasBudget = totalBudgeted > 0;
  const budgetForPeriod = hasBudget && period === "week"
    ? totalBudgeted / 4
    : totalBudgeted;
  const livingMoney = hasBudget
    ? budgetForPeriod - monthlyExpense
    : Math.max(0, totalBalance);

  const remainingPerDay = daysRemaining > 0
    ? livingMoney / daysRemaining
    : 0;

  const budgetPerDay = daysInPeriod > 0
    ? (hasBudget ? budgetForPeriod : totalBalance) / daysInPeriod
    : 0;

  const usedPercentage = budgetPerDay > 0 && currentDayInPeriod > 0 && hasBudget
    ? Math.min(100, Math.max(0, (1 - (remainingPerDay * daysRemaining) / (budgetPerDay * currentDayInPeriod)) * 100))
    : Math.min(100, (currentDayInPeriod / daysInPeriod) * 100);

  let state: "overdrawn" | "empty" | "low" | "caution" | "good";
  if (livingMoney < 0) state = "overdrawn";
  else if (remainingPerDay <= 0) state = "empty";
  else if (remainingPerDay < budgetPerDay * 0.5) state = "low";
  else if (remainingPerDay < budgetPerDay * 0.8) state = "caution";
  else state = "good";

  return NextResponse.json({
    remainingPerDay: Math.round(remainingPerDay),
    daysRemaining,
    currentDay: currentDayInPeriod,
    daysInPeriod,
    period,
    livingMoney,
    periodExpense: monthlyExpense,
    periodIncome: monthlyIncome,
    totalBalance,
    usedPercentage,
    budgetPerDay: Math.round(budgetPerDay),
    state,
  });
}
