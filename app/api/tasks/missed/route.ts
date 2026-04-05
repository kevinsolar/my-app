import { prisma } from "@/lib/prisma";
import { startOfDay, parseISO } from "date-fns";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const dateStr = searchParams.get("date");

  if (!dateStr) {
    return NextResponse.json({ error: "Date is required" }, { status: 400 });
  }

  const targetDate = startOfDay(parseISO(dateStr));

  const missedTasks = await prisma.task.findMany({
    where: {
      completed: false,
      date: {
        lt: targetDate,
      },
    },
    orderBy: {
      date: "asc",
    },
  });

  return NextResponse.json(missedTasks);
}
