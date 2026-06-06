import fs from "fs";

const f = "/Users/ssyyy/hw1_fintech/finwise/src/app/api/health-score/route.ts";
let content = fs.readFileSync(f, "utf-8");

// Fix daily allowance: use monthly budget (or totalBalance) as base
const dailyOld = `  // 3. Daily Allowance Status (20%)
  const daysInMonth = monthEnd.getDate();
  const currentDay = now.getDate();
  const daysLeft = daysInMonth - currentDay + 1;
  const budgetPerDay = daysInMonth > 0 ? totalBalance / daysInMonth : 0;
  const remainingPerDay = daysLeft > 0 ? Math.max(0, totalBalance - monthlyExpense) / daysLeft : 0;
  let allowanceScore = 50;
  if (budgetPerDay > 0) {
    allowanceScore = Math.round(Math.min(100, (remainingPerDay / budgetPerDay) * 100));
  }`;

const dailyNew = `  // 3. Daily Allowance Status (20%)
  const daysInMonth = monthEnd.getDate();
  const currentDay = now.getDate();
  const daysLeft = daysInMonth - currentDay + 1;
  const budgetBase = totalBudget > 0 ? totalBudget : totalBalance;
  const budgetPerDay = daysInMonth > 0 ? budgetBase / daysInMonth : 0;
  const remainingPerDay = daysLeft > 0 ? Math.max(0, budgetBase - monthlyExpense) / daysLeft : 0;
  let allowanceScore = 50;
  if (budgetPerDay > 0) {
    allowanceScore = Math.round(Math.min(100, (remainingPerDay / budgetPerDay) * 100));
  }`;

content = content.replace(dailyOld, dailyNew);

// Fix metric display to show budgetPerDay
content = content.replace(
  "dailyAllowance: `¥${Math.round(remainingPerDay)}/天`",
  "dailyAllowance: budgetBase > 0 ? `¥${Math.round(budgetPerDay)}/天` : \"—\""
);

fs.writeFileSync(f, content);
console.log("Done");
