"use client";

import { motion } from "motion/react";

import { EASE_OUT } from "@/components/motion/fade-in";

/** Плавное появление содержимого при переходе между разделами дашборда. */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      className="flex flex-1 flex-col gap-8"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}
