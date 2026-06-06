import { prisma } from "./prisma";

export async function getMonthlyReport(userId: string, year: number, month: number) {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);

  const [transactions, budgets] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId,
        type: { in: ["INCOME", "EXPENSE", "REFUND"] },
        date: { gte: startDate, lte: endDate },
      },
      include: {
        category: { select: { id: true, name: true, icon: true, parentId: true } },
      },
    }),
    prisma.budget.findMany({
      where: { userId, year, OR: [{ period: "MONTHLY", month }, { period: "YEARLY" }, { period: "CUSTOM" }] },
      include: { category: { select: { id: true, name: true, parentId: true } } },
    }),
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  const expenseByCategory: Record<string, { name: string; icon: string; amount: number }> = {};

  for (const tx of transactions) {
    const amount = Number(tx.amount);
    if (tx.type === "INCOME") {
      totalIncome += amount;
    } else if (tx.type === "REFUND") {
      totalExpense -= amount;
    } else {
      totalExpense += amount;
      const catId = tx.category.parentId || tx.category.id;
      const cat = tx.category;
      if (!expenseByCategory[catId]) {
        const parentName = cat.parentId ? "子分类" : cat.name;
        expenseByCategory[catId] = { name: cat.parentId ? `${cat.name}` : cat.name, icon: cat.icon, amount: 0 };
      }
      expenseByCategory[catId].amount += amount;
    }
  }

  const categoryBreakdown = Object.entries(expenseByCategory)
    .map(([, v]) => ({
      name: v.name,
      icon: v.icon,
      amount: v.amount,
      percentage: totalExpense > 0 ? (v.amount / totalExpense) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const daysInMonth = new Date(year, month, 0).getDate();
  const dailyAvg = totalExpense / daysInMonth;

  const overBudget = [];
  for (const budget of budgets) {
    const spent = transactions
      .filter((t) => t.type === "EXPENSE" && t.categoryId === budget.categoryId)
      .reduce((s, t) => s + Number(t.amount), 0);
    if (spent > Number(budget.amount)) {
      overBudget.push({
        categoryName: budget.category.name,
        budgeted: Number(budget.amount),
        spent,
      });
    }
  }

  return {
    totalIncome,
    totalExpense,
    netAmount: totalIncome - totalExpense,
    dailyAvg,
    categoryBreakdown,
    overBudget,
  };
}

export async function getReportForDateRange(userId: string, startDate: Date, endDate: Date) {
  const year = startDate.getFullYear();

  const [transactions] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId,
        type: { in: ["INCOME", "EXPENSE", "REFUND"] },
        date: { gte: startDate, lte: endDate },
      },
      include: {
        category: { select: { id: true, name: true, icon: true, parentId: true } },
      },
    }),
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  const expenseByCategory: Record<string, { name: string; icon: string; amount: number }> = {};

  for (const tx of transactions) {
    const amount = Number(tx.amount);
    if (tx.type === "INCOME") {
      totalIncome += amount;
    } else if (tx.type === "REFUND") {
      totalExpense -= amount;
    } else {
      totalExpense += amount;
      const catId = tx.category.parentId || tx.category.id;
      if (!expenseByCategory[catId]) {
        expenseByCategory[catId] = { name: tx.category.name, icon: tx.category.icon, amount: 0 };
      }
      expenseByCategory[catId].amount += amount;
    }
  }

  const categoryBreakdown = Object.entries(expenseByCategory)
    .map(([, v]) => ({
      name: v.name,
      icon: v.icon,
      amount: v.amount,
      percentage: totalExpense > 0 ? (v.amount / totalExpense) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const daysInRange = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const dailyAvg = daysInRange > 0 ? totalExpense / daysInRange : 0;

  return {
    totalIncome,
    totalExpense,
    netAmount: totalIncome - totalExpense,
    dailyAvg,
    categoryBreakdown,
    overBudget: [],
  };
}
