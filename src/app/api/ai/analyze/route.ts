import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-helpers";
import { analyzeMonthlyReport } from "@/lib/ai";
import { getMonthlyReport, getReportForDateRange } from "@/lib/reports";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { year, month, period } = body;

  try {
    let report;
    if (period === "week" && body.weekStart && body.weekEnd) {
      report = await getReportForDateRange(
        user.id,
        new Date(body.weekStart),
        new Date(body.weekEnd),
      );
    } else {
      if (!year || !month || month < 1 || month > 12) {
        return NextResponse.json({ error: "参数错误" }, { status: 400 });
      }
      report = await getMonthlyReport(user.id, year, month);
    }

    if (report.totalExpense === 0 && report.totalIncome === 0) {
      return NextResponse.json({ error: "本期无收支数据，无法分析" }, { status: 400 });
    }

    const result = await analyzeMonthlyReport({
      year: year || new Date().getFullYear(),
      month: month || new Date().getMonth() + 1,
      ...report,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("AI analysis failed:", err);
    return NextResponse.json(
      { error: "分析失败，请检查 API Key 配置或稍后重试" },
      { status: 500 },
    );
  }
}
