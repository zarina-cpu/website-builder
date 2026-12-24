ALTER TYPE "public"."credit_reason" ADD VALUE 'chat_edit';
--> statement-breakpoint
-- Единые кредиты: прежняя 1 генерация = 10 кредитов. Остатки и журнал переводятся вместе,
-- чтобы баланс и история не расходились (и возврат за начатую генерацию был полным).
UPDATE "profiles" SET "plan_credits" = "plan_credits" * 10, "bonus_credits" = "bonus_credits" * 10;--> statement-breakpoint
UPDATE "credit_transactions" SET "delta" = "delta" * 10;
