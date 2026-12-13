"use client";

import { motion, type HTMLMotionProps } from "motion/react";

/** Общие параметры анимаций — используем везде, чтобы движение было единообразным. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

type FadeInProps = HTMLMotionProps<"div"> & {
  /** Задержка в секундах. */
  delay?: number;
  /** Смещение по Y в пикселях при появлении. */
  y?: number;
};

/** Плавное появление блока (прозрачность + лёгкий сдвиг снизу). */
export function FadeIn({ delay = 0, y = 12, children, ...props }: FadeInProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE_OUT, delay }}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/** Контейнер, по очереди показывающий дочерние <StaggerItem>. */
export function Stagger({ children, ...props }: HTMLMotionProps<"div">) {
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, ...props }: HTMLMotionProps<"div">) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT } },
      }}
      {...props}
    >
      {children}
    </motion.div>
  );
}
