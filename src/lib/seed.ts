import { prisma } from "./prisma";
import { DEFAULT_CATEGORIES, DEFAULT_TAGS } from "./constants";

export async function seedDefaultCategories(userId: string) {
  for (const parent of DEFAULT_CATEGORIES) {
    const created = await prisma.category.create({
      data: {
        userId,
        name: parent.name,
        icon: parent.icon,
        type: parent.type,
        isSystem: true,
        sortOrder: DEFAULT_CATEGORIES.indexOf(parent),
      },
    });

    for (let i = 0; i < parent.children.length; i++) {
      const child = parent.children[i];
      await prisma.category.create({
        data: {
          userId,
          parentId: created.id,
          name: child.name,
          icon: child.icon,
          type: child.type,
          isSystem: true,
          sortOrder: i,
        },
      });
    }
  }
}

export async function seedDefaultTags(userId: string) {
  for (const tag of DEFAULT_TAGS) {
    await prisma.tag.create({
      data: { userId, ...tag },
    });
  }
}
