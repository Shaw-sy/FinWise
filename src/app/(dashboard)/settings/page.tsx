"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  User,
  Tags,
  Wallet,
  BarChart3,
  PiggyBank,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";

interface Tag {
  id: string;
  name: string;
  color: string;
}

const tagColors = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#a855f7", "#14b8a6"];

const navLinks = [
  { href: "/accounts", label: "账户管理", icon: Wallet, desc: "管理资金账户" },
  { href: "/categories", label: "分类管理", icon: Tags, desc: "管理收支分类" },
  { href: "/budgets", label: "预算管理", icon: PiggyBank, desc: "设定消费预算" },
  { href: "/reports", label: "报表分析", icon: BarChart3, desc: "查看统计图表" },
];

export default function SettingsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editing, setEditing] = useState<Tag | null>(null);
  const [deleting, setDeleting] = useState<Tag | null>(null);
  const createFormRef = useRef<HTMLFormElement>(null);
  const editFormRef = useRef<HTMLFormElement>(null);

  const fetchTags = useCallback(async () => {
    try {
      const res = await fetch("/api/tags");
      if (res.status === 401) { router.push("/login"); return; }
      setTags(await res.json());
    } catch {
      console.error("Failed to fetch tags");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { fetchTags(); }, [fetchTags]);

  async function handleCreate(formData: FormData) {
    const res = await fetch("/api/tags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        color: formData.get("color") || "#6366f1",
      }),
    });
    if (res.ok) {
      setAddOpen(false);
      fetchTags();
    }
  }

  async function handleEdit(formData: FormData) {
    if (!editing) return;
    const res = await fetch(`/api/tags/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        color: formData.get("color"),
      }),
    });
    if (res.ok) {
      setEditOpen(false);
      setEditing(null);
      fetchTags();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    const res = await fetch(`/api/tags/${deleting.id}`, { method: "DELETE" });
    if (res.ok) {
      setDeleteOpen(false);
      setDeleting(null);
      fetchTags();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">设置</h1>
        <p className="text-sm text-muted-foreground">管理个人信息和应用设置</p>
      </div>

      {/* User info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <User className="h-4 w-4" />
            账户信息
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">昵称</span>
            <span className="font-medium">{session?.user?.name || "未设置"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">邮箱</span>
            <span className="font-medium">{session?.user?.email}</span>
          </div>
        </CardContent>
      </Card>

      {/* Quick navigation */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">快捷导航</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {navLinks.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-3 px-6 py-3 text-sm transition-colors hover:bg-muted/50"
                >
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="font-medium">{link.label}</p>
                    <p className="text-xs text-muted-foreground">{link.desc}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Tag management */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Tags className="h-4 w-4" />
              标签管理
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                新建标签
              </Button>
          </div>
        </CardHeader>
        <CardContent>
          {tags.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              暂无标签，新建一个标签来标记交易
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <div
                  key={tag.id}
                  className="group flex items-center gap-1.5 rounded-full px-3 py-1 text-sm"
                  style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
                >
                  <span>{tag.name}</span>
                  <button
                    className="ml-0.5 opacity-0 transition-opacity group-hover:opacity-100"
                    onClick={() => { setEditing(tag); setEditOpen(true); }}
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    className="opacity-0 transition-opacity group-hover:opacity-100"
                    onClick={() => { setDeleting(tag); setDeleteOpen(true); }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Tag Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建标签</DialogTitle>
            <DialogDescription>添加一个新的交易标签</DialogDescription>
          </DialogHeader>
          <form ref={createFormRef}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">标签名</Label>
                <Input id="name" name="name" placeholder="如：报销、紧急" required />
              </div>
              <div className="space-y-2">
                <Label>颜色</Label>
                <div className="flex gap-2">
                  {tagColors.map((c) => (
                    <label key={c} className="cursor-pointer">
                      <input type="radio" name="color" value={c} defaultChecked={c === "#6366f1"} className="sr-only peer" />
                      <span className="flex h-7 w-7 rounded-full peer-checked:ring-2 peer-checked:ring-offset-2 peer-checked:ring-primary" style={{ backgroundColor: c }} />
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => createFormRef.current && handleCreate(new FormData(createFormRef.current))}>创建</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Tag Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑标签</DialogTitle>
            <DialogDescription>修改标签名称和颜色</DialogDescription>
          </DialogHeader>
          {editing && (
            <form ref={editFormRef}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">标签名</Label>
                  <Input id="edit-name" name="name" defaultValue={editing.name} required />
                </div>
                <div className="space-y-2">
                  <Label>颜色</Label>
                  <div className="flex gap-2">
                    {tagColors.map((c) => (
                      <label key={c} className="cursor-pointer">
                        <input type="radio" name="color" value={c} defaultChecked={editing.color === c} className="sr-only peer" />
                        <span className="flex h-7 w-7 rounded-full peer-checked:ring-2 peer-checked:ring-offset-2 peer-checked:ring-primary" style={{ backgroundColor: c }} />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" onClick={() => editFormRef.current && handleEdit(new FormData(editFormRef.current))}>保存</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除标签</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除标签「{deleting?.name}」吗？该标签将从所有交易中移除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
