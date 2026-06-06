import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");

  const where: Record<string, unknown> = { userId: user.id, isDeleted: false, parentId: null };
  if (type) where.type = type;

  const categories = await prisma.category.findMany({
    where: where as never,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      children: {
        where: { isDeleted: false },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      },
    },
  });

  return NextResponse.json(categories);
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json();
  const { name, type, icon, parentId } = json;

  if (!name || !type) {
    return NextResponse.json({ error: "名称和类型不能为空" }, { status: 400 });
  }

  const category = await prisma.category.create({
    data: {
      userId: user.id,
      name,
      type,
      icon: icon || "📁",
      parentId: parentId || null,
      isSystem: false,
    },
  });

  return NextResponse.json(category, { status: 201 });
}
