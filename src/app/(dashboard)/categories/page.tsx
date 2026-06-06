"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Tags } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

interface Category {
  id: string;
  name: string;
  icon: string;
  type: "INCOME" | "EXPENSE";
  parentId: string | null;
  isSystem: boolean;
  children: Category[];
}

const icons = ["🍜", "🍔", "🚗", "🏠", "🛒", "🎮", "🏥", "✈️", "📚", "💇", "🎁", "📦", "💰", "💼", "📈", "🪙", "💻", "🎵", "💊", "🏋️"];

export default function CategoriesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("EXPENSE");
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [addType, setAddType] = useState("EXPENSE");
  const [addParentId, setAddParentId] = useState("");
  const createFormRef = useRef<HTMLFormElement>(null);
  const editFormRef = useRef<HTMLFormElement>(null);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories");
      if (res.status === 401) { router.push("/login"); return; }
      setCategories(await res.json());
    } catch {
      console.error("Failed to fetch categories");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  async function handleCreate(formData: FormData) {
    if (!formData.get("name")) { toast.error("请输入分类名称"); return; }
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        type: addType,
        icon: (formData.get("customIcon") as string)?.trim() || formData.get("icon") || "📁",
        parentId: addParentId || null,
      }),
    });
    if (res.ok) {
      setAddOpen(false);
      fetchCategories();
    } else {
      const err = await res.json();
      toast.error(err.error || "创建失败");
    }
  }

  async function handleEdit(formData: FormData) {
    if (!editing) return;
    const res = await fetch(`/api/categories/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        icon: (formData.get("customIcon") as string)?.trim() || formData.get("icon"),
      }),
    });
    if (res.ok) {
      setEditOpen(false);
      setEditing(null);
      fetchCategories();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    const res = await fetch(`/api/categories/${deleting.id}`, { method: "DELETE" });
    if (res.ok) {
      setDeleteOpen(false);
      setDeleting(null);
      fetchCategories();
    }
  }

  const filtered = categories.filter((c) => !c.parentId && c.type === tab);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground">加载中...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">分类</h1>
          <p className="text-sm text-muted-foreground">管理收支分类</p>
        </div>
        <Button onClick={() => { setAddType("EXPENSE"); setAddParentId(""); setAddOpen(true); }}>
            <Plus className="mr-1 h-4 w-4" />
            新建分类
          </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="EXPENSE">支出</TabsTrigger>
          <TabsTrigger value="INCOME">收入</TabsTrigger>
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Tags className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-lg font-medium">暂无分类</p>
          <p className="mt-1 text-sm text-muted-foreground">新建一个分类来开始分类管理</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((parent) => (
            <Card key={parent.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{parent.icon}</span>
                    <CardTitle className="text-sm font-medium">{parent.name}</CardTitle>
                    {parent.isSystem && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">预设</span>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(parent); setEditOpen(true); }}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {!parent.isSystem && (
                      <Button variant="ghost" size="icon-sm" onClick={() => { setDeleting(parent); setDeleteOpen(true); }}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  {parent.type === "EXPENSE" ? "支出分类" : "收入分类"}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建分类</DialogTitle>
            <DialogDescription>添加一个新的收支分类</DialogDescription>
          </DialogHeader>
          <form ref={createFormRef}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="add-name">名称</Label>
                <Input id="add-name" name="name" placeholder="分类名称" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="add-type">类型</Label>
                <Select value={addType} onValueChange={(v) => v && setAddType(v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择类型" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EXPENSE">支出</SelectItem>
                    <SelectItem value="INCOME">收入</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>图标</Label>
                <div className="flex flex-wrap gap-2">
                  {icons.map((ic) => (
                    <label key={ic} className="cursor-pointer">
                      <input type="radio" name="icon" value={ic} defaultChecked={ic === "📁"} className="sr-only peer" />
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border text-lg peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary">
                        {ic}
                      </span>
                    </label>
                  ))}
                </div>
                <Input name="customIcon" placeholder="或输入自定义emoji" className="max-w-[200px] text-lg" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => createFormRef.current && handleCreate(new FormData(createFormRef.current))}>创建</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑分类</DialogTitle>
            <DialogDescription>修改分类名称和图标</DialogDescription>
          </DialogHeader>
          {editing && (
            <form ref={editFormRef}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">名称</Label>
                  <Input id="edit-name" name="name" defaultValue={editing.name} required />
                </div>
                <div className="space-y-2">
                  <Label>图标</Label>
                  <div className="flex flex-wrap gap-2">
                    {icons.map((ic) => (
                      <label key={ic} className="cursor-pointer">
                        <input type="radio" name="icon" value={ic} defaultChecked={editing.icon === ic} className="sr-only peer" />
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border text-lg peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary">
                          {ic}
                        </span>
                      </label>
                    ))}
                  </div>
                  <Input name="customIcon" placeholder="或输入自定义emoji" className="max-w-[200px] text-lg" />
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
            <AlertDialogTitle>删除分类</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除「{deleting?.name}」吗？删除后其子分类也将被隐藏，已有交易记录不受影响。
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
