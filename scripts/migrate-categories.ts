import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function migrate() {
  console.log("Finding child categories...");

  const children = await prisma.category.findMany({
    where: { parentId: { not: null }, isDeleted: false },
    include: { parent: { select: { id: true, name: true } } },
  });

  console.log(`Found ${children.length} child categories`);

  if (children.length === 0) {
    console.log("No child categories to migrate.");
    await prisma.$disconnect();
    return;
  }

  for (const c of children) {
    console.log(`  ${c.name} (${c.id}) -> parent: ${c.parent?.name || c.parentId}`);
  }

  const childIds = children.map((c) => c.id);

  // Move transactions to parent categories
  for (const childId of childIds) {
    const child = children.find((c) => c.id === childId);
    const parentId = child?.parentId;
    if (!parentId) continue;

    const affected = await prisma.transaction.updateMany({
      where: { categoryId: childId },
      data: { categoryId: parentId },
    });
    if (affected.count > 0) {
      console.log(`  Moved ${affected.count} transactions from "${child?.name}" to parent`);
    }
  }

  // Also update budgets
  for (const childId of childIds) {
    const child = children.find((c) => c.id === childId);
    const parentId = child?.parentId;
    if (!parentId) continue;

    const affected = await prisma.budget.updateMany({
      where: { categoryId: childId },
      data: { categoryId: parentId },
    });
    if (affected.count > 0) {
      console.log(`  Moved ${affected.count} budgets from "${child?.name}" to parent`);
    }
  }

  // Soft delete child categories
  const deleted = await prisma.category.updateMany({
    where: { id: { in: childIds } },
    data: { isDeleted: true },
  });
  console.log(`Marked ${deleted.count} child categories as deleted`);
  console.log("Done!");
  await prisma.$disconnect();
}

migrate().catch((e) => {
  console.error("Migration failed:", e);
  prisma.$disconnect();
});
