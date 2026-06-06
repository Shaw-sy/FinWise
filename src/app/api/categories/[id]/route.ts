import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const json = await req.json();

  const existing = await prisma.category.findFirst({
    where: { id, userId: user.id, isDeleted: false },
  });
  if (!existing) {
    return NextResponse.json({ error: "分类不存在" }, { status: 404 });
  }

  const category = await prisma.category.update({
    where: { id },
    data: {
      name: json.name ?? undefined,
      icon: json.icon ?? undefined,
      sortOrder: json.sortOrder ?? undefined,
    },
  });

  return NextResponse.json(category);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const existing = await prisma.category.findFirst({
    where: { id, userId: user.id, isDeleted: false },
  });
  if (!existing) {
    return NextResponse.json({ error: "分类不存在" }, { status: 404 });
  }

  await prisma.category.update({
    where: { id },
    data: { isDeleted: true },
  });

  // Also soft-delete children
  await prisma.category.updateMany({
    where: { parentId: id, userId: user.id },
    data: { isDeleted: true },
  });

  return NextResponse.json({ success: true });
}
