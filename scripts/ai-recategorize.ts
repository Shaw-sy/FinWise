import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import Anthropic from "@anthropic-ai/sdk";

const pool = new Pool({ connectionString: 'postgresql://localhost:5432/finwise?user=ssyyy' });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

async function recategorize() {
  const users = await prisma.user.findMany({ select: { id: true, name: true } });
  console.log(`Found ${users.length} users\n`);

  for (const user of users) {
    const categories = await prisma.category.findMany({
      where: { userId: user.id, parentId: null, type: "EXPENSE", isDeleted: false },
      select: { id: true, name: true, icon: true },
    });

    const txs = await prisma.transaction.findMany({
      where: { userId: user.id, type: "EXPENSE", note: { not: null } },
      select: { id: true, note: true, categoryId: true },
      orderBy: { date: "desc" },
    });

    if (txs.length === 0) {
      console.log(`${user.name || "?"}: no transactions`);
      continue;
    }

    console.log(`${user.name || "?"}: ${txs.length} txs, ${categories.length} cats`);

    const catList = categories.map((c) => `${c.name}`).join(", ");
    let updated = 0;

    // Process in batches of 10
    for (let i = 0; i < txs.length; i += 10) {
      const batch = txs.slice(i, i + 10);
      const items = batch.map((t, j) => `${j + 1}. "${t.note?.replace(/"/g, "'")}"`).join("\n");

      try {
        const response = await anthropic.messages.create({
          model: "claude-sonnet-4-6",
          max_tokens: 500,
          system: `Classify each expense into one of: ${catList}. Reply with one category per line, numbered 1-${batch.length}. Only the category name, no explanation.`,
          messages: [{ role: "user", content: `Classify:\n${items}` }],
        });

        const text = response.content
          .filter((b) => b.type === "text")
          .map((b) => b.text)
          .join("\n");

        const lines = text.split("\n").filter((l) => l.trim());
        for (let j = 0; j < batch.length && j < lines.length; j++) {
          const line = lines[j].replace(/^\d+[\.\s]*/, "").trim();
          const match = categories.find(
            (c) => line.includes(c.name) || c.name.includes(line)
          );
          if (match && match.id !== batch[j].categoryId) {
            await prisma.transaction.update({
              where: { id: batch[j].id },
              data: { categoryId: match.id },
            });
            updated++;
          }
        }
        console.log(`  batch ${i / 10 + 1}/${Math.ceil(txs.length / 10)}: ${batch.length} done`);
      } catch (e) {
        console.error(`  batch failed:`, e instanceof Error ? e.message : e);
      }
    }
    console.log(`  → ${updated} updated\n`);
  }

  console.log("Done!");
  await prisma.$disconnect();
}

recategorize();
