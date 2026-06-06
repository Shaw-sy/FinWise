import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-helpers";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const tags = await prisma.tag.findMany({
    where: { userId: user.id },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(tags);
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await req.json();
  const { name, color } = json;

  if (!name) {
    return NextResponse.json({ error: "标签名不能为空" }, { status: 400 });
  }

  const tag = await prisma.tag.create({
    data: { userId: user.id, name, color: color || "#6366f1" },
  });

  return NextResponse.json(tag, { status: 201 });
}
