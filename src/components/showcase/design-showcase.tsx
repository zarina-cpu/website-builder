"use client";

import { Globe, LayoutTemplate, MessageSquare, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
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
  { key: "generate", icon: Sparkles },
  { key: "chat", icon: MessageSquare },
  { key: "languages", icon: Globe },
] as const;

/**
 * Временная витрина дизайн-системы (шаги 0.3–0.4).
 * Будет удалена, когда появятся лендинг и дашборд.
 */
export function DesignShowcase() {
  const t = useTranslations("Showcase");

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-6 py-16">
      <FadeIn className="flex flex-col items-center gap-5 text-center">
        <Badge variant="secondary">{t("badge")}</Badge>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          {t("titleStart")}{" "}
          <span className="from-primary bg-gradient-to-r to-fuchsia-500 bg-clip-text text-transparent">
            {t("titleAccent")}
          </span>
        </h1>
        <p className="text-muted-foreground max-w-xl text-lg">{t("subtitle")}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => toast.success(t("toastSuccess"))}>
            <Sparkles /> {t("showToast")}
          </Button>
          <DemoDialog />
        </div>
      </FadeIn>

      <Stagger className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map(({ key, icon: Icon }) => (
          <StaggerItem key={key}>
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="bg-primary/10 text-primary mb-2 flex size-10 items-center justify-center rounded-lg">
                  <Icon className="size-5" />
                </div>
                <CardTitle>{t(`features.${key}.title`)}</CardTitle>
                <CardDescription>{t(`features.${key}.text`)}</CardDescription>
              </CardHeader>
            </Card>
          </StaggerItem>
        ))}
      </Stagger>

      <Separator />

      <section className="grid gap-8 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("form.title")}</CardTitle>
            <CardDescription>{t("form.description")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">{t("form.projectName")}</Label>
              <Input id="name" placeholder={t("form.projectNamePlaceholder")} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="idea">{t("form.idea")}</Label>
              <Textarea id="idea" rows={4} placeholder={t("form.ideaPlaceholder")} />
            </div>
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button variant="ghost">{t("form.cancel")}</Button>
            <Button>
              <LayoutTemplate /> {t("form.generate")}
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("components.title")}</CardTitle>
            <CardDescription>{t("components.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="buttons">
              <TabsList>
                <TabsTrigger value="buttons">{t("components.tabButtons")}</TabsTrigger>
                <TabsTrigger value="badges">{t("components.tabBadges")}</TabsTrigger>
                <TabsTrigger value="loading">{t("components.tabLoading")}</TabsTrigger>
              </TabsList>
              <TabsContent value="buttons" className="flex flex-wrap gap-2 pt-4">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="destructive">{t("components.delete")}</Button>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost">{t("components.hover")}</Button>
                  </TooltipTrigger>
                  <TooltipContent>{t("components.tooltip")}</TooltipContent>
                </Tooltip>
              </TabsContent>
              <TabsContent value="badges" className="flex flex-wrap gap-2 pt-4">
                <Badge>Pro</Badge>
                <Badge variant="secondary">{t("components.badgeFree")}</Badge>
                <Badge variant="outline">{t("components.badgeDraft")}</Badge>
                <Badge variant="destructive">{t("components.badgeError")}</Badge>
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
  const t = useTranslations("Showcase");

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="lg" variant="outline">
          {t("openDialog")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("dialog.title")}</DialogTitle>
          <DialogDescription>{t("dialog.description")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => toast.info(t("dialog.toastInfo"))}>{t("dialog.confirm")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
