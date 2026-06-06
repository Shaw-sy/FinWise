import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export interface AnalyzeInput {
  year: number;
  month: number;
  totalIncome: number;
  totalExpense: number;
  netAmount: number;
  categoryBreakdown: Array<{
    name: string;
    icon: string;
    amount: number;
    percentage: number;
  }>;
  dailyAvg: number;
  overBudget: Array<{
    categoryName: string;
    budgeted: number;
    spent: number;
  }>;
}

export interface AnalyzeResult {
  analysis: string;
  generatedAt: string;
}

const ANALYSIS_PROMPT = (data: AnalyzeInput) => `
你是一个个人财务分析助手。基于以下用户的本月收支数据，请给出分析。

要求：
1. 语气客观、具体，不笼统，用口语化的中文
2. 指出支出最高的 2-3 个类别，给出具体金额和占比
3. 如果有预算超支的类别，明确指出超支情况
4. 给出 2-3 条可执行的改进建议
5. 全文不超过 300 字
6. **不要输出任何投资建议、理财产品推荐、或金融产品名称**
7. **以「📊 本月财务分析」开头**

本月数据：
- 总收入：¥${data.totalIncome}
- 总支出：¥${data.totalExpense}
- 结余：¥${data.netAmount}
- 日平均支出：¥${data.dailyAvg}
- 分类支出排行（前 5）：
${data.categoryBreakdown.slice(0, 5).map((c, i) => `  ${i + 1}. ${c.icon} ${c.name}：¥${c.amount}（${c.percentage.toFixed(1)}%）`).join("\n")}
${data.overBudget.length > 0
  ? `- 预算超支情况：\n${data.overBudget.map(ob => `  · ${ob.categoryName}：预算 ¥${ob.budgeted}，已花 ¥${ob.spent}，超支 ¥${(ob.spent - ob.budgeted).toFixed(0)}`).join("\n")}`
  : "- 所有预算均在控制范围内"}
`;

export async function analyzeMonthlyReport(data: AnalyzeInput): Promise<AnalyzeResult> {
  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 500,
    temperature: 0.5,
    system: "你是一个个人财务分析助手。你的输出必须基于用户提供的真实数据，不要编造数字。不要提供投资建议或金融产品推荐。",
    messages: [
      {
        role: "user",
        content: ANALYSIS_PROMPT(data),
      },
    ],
  });

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");

  return {
    analysis: text,
    generatedAt: new Date().toISOString(),
  };
}
