-- AlterTable
ALTER TABLE "daily_entries" ADD COLUMN     "cleared_habits" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "habits" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "unit" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "habits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "habit_values" (
    "entry_id" TEXT NOT NULL,
    "habit_id" TEXT NOT NULL,
    "value" DECIMAL(9,2) NOT NULL,

    CONSTRAINT "habit_values_pkey" PRIMARY KEY ("entry_id","habit_id")
);

-- CreateTable
CREATE TABLE "habit_selections" (
    "user_id" TEXT NOT NULL,
    "from_date" DATE NOT NULL,
    "habits" TEXT[],

    CONSTRAINT "habit_selections_pkey" PRIMARY KEY ("user_id","from_date")
);

-- CreateIndex
CREATE INDEX "habits_user_id_idx" ON "habits"("user_id");

-- CreateIndex
CREATE INDEX "habit_values_habit_id_idx" ON "habit_values"("habit_id");

-- AddForeignKey
ALTER TABLE "habits" ADD CONSTRAINT "habits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habit_values" ADD CONSTRAINT "habit_values_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "daily_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habit_values" ADD CONSTRAINT "habit_values_habit_id_fkey" FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habit_selections" ADD CONSTRAINT "habit_selections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

