import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";
import { startOfMonth, endOfMonth, subMonths } from "date-fns";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const lastMonthStart = startOfMonth(subMonths(now, 1));
  const lastMonthEnd = endOfMonth(subMonths(now, 1));

  const [accounts, income, expense, refund, lastIncome, lastExpense, lastRefund, budgets] =
    await Promise.all([
      prisma.account.findMany({
        where: { userId: user.id, isDeleted: false },
        select: { balance: true },
      }),
      prisma.transaction.aggregate({
        where: { userId: user.id, type: "INCOME", date: { gte: monthStart, lte: monthEnd } },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId: user.id, type: "EXPENSE", date: { gte: monthStart, lte: monthEnd } },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId: user.id, type: "REFUND", date: { gte: monthStart, lte: monthEnd } },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId: user.id, type: "INCOME", date: { gte: lastMonthStart, lte: lastMonthEnd } },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId: user.id, type: "EXPENSE", date: { gte: lastMonthStart, lte: lastMonthEnd } },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId: user.id, type: "REFUND", date: { gte: lastMonthStart, lte: lastMonthEnd } },
        _sum: { amount: true },
      }),
      prisma.budget.findMany({
        where: {
          userId: user.id,
          year: now.getFullYear(),
          OR: [{ period: "MONTHLY", month: now.getMonth() + 1 }, { period: "YEARLY" }],
        },
        select: { id: true, amount: true, categoryId: true },
      }),
    ]);

  const totalBalance = accounts.reduce((s, a) => s + Number(a.balance), 0);
  const monthlyIncome = Number(income._sum.amount || 0);
  const monthlyExpense = Number(expense._sum.amount || 0) - Number(refund._sum.amount || 0);
  const lastMonthIncome = Number(lastIncome._sum.amount || 0);
  const lastMonthExpense =
    Number(lastExpense._sum.amount || 0) - Number(lastRefund._sum.amount || 0);

  // 1. Savings Rate (30%) — higher savings = healthier
  let savingsScore = 50;
  if (monthlyIncome > 0) {
    const savingsRate = (monthlyIncome - monthlyExpense) / monthlyIncome;
    savingsScore = Math.round(Math.min(100, Math.max(0, savingsRate * 100 + 50)));
  } else if (totalBalance > 0) {
    // No income but has savings — neutral score
    savingsScore = 60;
  }

  // 2. Budget Adherence (25%) — within budget = good
  let budgetScore = 100;
  if (budgets.length > 0) {
    let underBudget = 0;
    for (const b of budgets) {
      const spent = await prisma.transaction.aggregate({
        where: {
          userId: user.id,
          type: "EXPENSE",
          categoryId: b.categoryId,
          date: { gte: monthStart, lte: monthEnd },
        },
        _sum: { amount: true },
      });
      if (Number(spent._sum.amount || 0) <= Number(b.amount)) underBudget++;
    }
    budgetScore = Math.round((underBudget / budgets.length) * 100);
  }

  // 3. Daily Allowance Status (20%)
  const daysInMonth = monthEnd.getDate();
  const currentDay = now.getDate();
  const daysLeft = daysInMonth - currentDay + 1;
  const totalBudget = budgets.reduce((s, b) => s + Number(b.amount), 0);
  const budgetBase = totalBudget > 0 ? totalBudget : totalBalance;
  const budgetPerDay = daysInMonth > 0 ? budgetBase / daysInMonth : 0;
  const remainingPerDay = daysLeft > 0 ? Math.max(0, budgetBase - monthlyExpense) / daysLeft : 0;
  let allowanceScore = 50;
  if (budgetPerDay > 0) {
    allowanceScore = Math.round(Math.min(100, (remainingPerDay / budgetPerDay) * 100));
  }

  // 4. Expense Stability (15%) — compare to last month
  let stabilityScore = 70;
  if (lastMonthExpense > 0 && monthlyExpense > 0) {
    const change = Math.abs(monthlyExpense - lastMonthExpense) / lastMonthExpense;
    stabilityScore = Math.round(Math.max(0, 100 - change * 100));
  }

  // 5. Emergency Fund (10%) — months of expenses covered
  const monthlyBurn = Math.max(monthlyExpense, 1);
  const monthsCovered = totalBalance / monthlyBurn;
  let emergencyScore = Math.round(Math.min(100, (monthsCovered / 6) * 100));

  // Weighted total
  const total =
    savingsScore * 0.3 + budgetScore * 0.25 + allowanceScore * 0.2 + stabilityScore * 0.15 + emergencyScore * 0.1;

  const finalScore = Math.round(Math.min(100, Math.max(0, total)));

  // Grade interpretation
  let grade: string, label: string, color: string;
  if (finalScore >= 80) {
    grade = "A";
    label = "优秀";
    color = "bg-green-500";
  } else if (finalScore >= 65) {
    grade = "B";
    label = "良好";
    color = "bg-blue-500";
  } else if (finalScore >= 50) {
    grade = "C";
    label = "一般";
    color = "bg-yellow-500";
  } else if (finalScore >= 35) {
    grade = "D";
    label = "需改善";
    color = "bg-orange-500";
  } else {
    grade = "E";
    label = "警惕";
    color = "bg-red-500";
  }

  return NextResponse.json({
    score: finalScore,
    grade,
    label,
    color,
    descriptions: {
    savingsRate: "本月储蓄占收入的比例，存得越多分越高",
    budgetAdherence: "未超预算的分类数占比，设了预算才计分",
    dailyAllowance: "日均可用额度与预算基准的比值",
    expenseStability: "本月支出与上月相比的波动程度",
    emergencyFund: "当前余额能覆盖几个月的基础支出",
  },
  details: {
      savingsRate: { score: savingsScore, weight: "30%" },
      budgetAdherence: { score: budgetScore, weight: "25%" },
      dailyAllowance: { score: allowanceScore, weight: "20%" },
      expenseStability: { score: stabilityScore, weight: "15%" },
      emergencyFund: { score: emergencyScore, weight: "10%" },
    },
    metrics: {
      savingsRate: monthlyIncome > 0 ? `${Math.round(((monthlyIncome - monthlyExpense) / monthlyIncome) * 100)}%` : "—",
      budgetAdherence: budgets.length > 0 ? `${budgetScore}%` : "未设预算",
      dailyAllowance: budgetBase > 0 ? `¥${Math.round(budgetPerDay)}/天` : "—",
      expenseStability: lastMonthExpense > 0 ? `${Math.abs(monthlyExpense - lastMonthExpense) > 0 ? (monthlyExpense > lastMonthExpense ? "↑" : "↓") : "—"}` : "—",
      emergencyFund: `${monthsCovered.toFixed(1)} 月`,
    },
  });
}
