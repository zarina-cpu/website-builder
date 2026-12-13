"use client";

import { Globe, LayoutTemplate, MessageSquare, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { FadeIn, Stagger, StaggerItem } from "@/components/motion/fade-in";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const FEATURES = [
  {
    icon: Sparkles,
    title: "Генерация по описанию",
    text: "4 AI-агента продумывают структуру, дизайн и тексты.",
  },
  {
    icon: MessageSquare,
    title: "Правки через чат",
    text: "Меняйте сайт обычными словами — точечно и безопасно.",
  },
  {
    icon: Globe,
    title: "3 языка",
    text: "English, русский, oʻzbekcha (латиница и кириллица).",
  },
];

/**
 * Временная витрина дизайн-системы (шаг 0.3).
 * Будет удалена, когда появятся лендинг и дашборд.
 */
export function DesignShowcase() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-6 py-16">
      <FadeIn className="flex flex-col items-center gap-5 text-center">
        <Badge variant="secondary">Шаг 0.3 · дизайн-система</Badge>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Сайт для вашего бизнеса —{" "}
          <span className="from-primary bg-gradient-to-r to-fuchsia-500 bg-clip-text text-transparent">
            за пару минут
          </span>
        </h1>
        <p className="text-muted-foreground max-w-xl text-lg">
          Опишите идею простыми словами, а AI соберёт готовый лендинг, бизнес-сайт или портфолио.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => toast.success("Уведомления работают!")}>
            <Sparkles /> Показать уведомление
          </Button>
          <DemoDialog />
        </div>
      </FadeIn>

      <Stagger className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <StaggerItem key={title}>
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="bg-primary/10 text-primary mb-2 flex size-10 items-center justify-center rounded-lg">
                  <Icon className="size-5" />
                </div>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{text}</CardDescription>
              </CardHeader>
            </Card>
          </StaggerItem>
        ))}
      </Stagger>

      <Separator />

      <section className="grid gap-8 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Новый сайт</CardTitle>
            <CardDescription>Пример формы: поля ввода, подписи, кнопки.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">Название проекта</Label>
              <Input id="name" placeholder="Кофейня «Утро»" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="idea">Опишите идею</Label>
              <Textarea id="idea" rows={4} placeholder="Кофейня в Ташкенте с доставкой…" />
            </div>
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button variant="ghost">Отмена</Button>
            <Button>
              <LayoutTemplate /> Сгенерировать
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Компоненты</CardTitle>
            <CardDescription>Вкладки, кнопки, бейджи, подсказки, загрузка.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="buttons">
              <TabsList>
                <TabsTrigger value="buttons">Кнопки</TabsTrigger>
                <TabsTrigger value="badges">Бейджи</TabsTrigger>
                <TabsTrigger value="loading">Загрузка</TabsTrigger>
              </TabsList>
              <TabsContent value="buttons" className="flex flex-wrap gap-2 pt-4">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="destructive">Удалить</Button>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost">Наведи</Button>
                  </TooltipTrigger>
                  <TooltipContent>Подсказка работает</TooltipContent>
                </Tooltip>
              </TabsContent>
              <TabsContent value="badges" className="flex flex-wrap gap-2 pt-4">
                <Badge>Pro</Badge>
                <Badge variant="secondary">Free</Badge>
                <Badge variant="outline">Черновик</Badge>
                <Badge variant="destructive">Ошибка</Badge>
              </TabsContent>
              <TabsContent value="loading" className="flex flex-col gap-3 pt-4">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-24 w-full" />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function DemoDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="lg" variant="outline">
          Открыть диалог
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Выгрузить в GitHub?</DialogTitle>
          <DialogDescription>
            Пример модального окна подтверждения с плавной анимацией.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => toast.info("Это только демо")}>Подтвердить</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
