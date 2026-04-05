import { prisma } from "@/lib/prisma";
import { startOfDay, endOfDay, parseISO } from "date-fns";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { taskIds, targetDate } = body;

  if (!taskIds || !Array.isArray(taskIds) || !targetDate) {
    return NextResponse.json({ error: "taskIds and targetDate are required" }, { status: 400 });
  }

  const date = startOfDay(parseISO(targetDate));

  // 1. Buscamos as tarefas que serão movidas para saber quais são recorrentes
  const tasksToMove = await prisma.task.findMany({
    where: { id: { in: taskIds } },
    select: { id: true, recurringTemplateId: true }
  });

  const templateIds = tasksToMove
    .map(t => t.recurringTemplateId)
    .filter(Boolean) as string[];

  // 2. Se houver tarefas recorrentes, excluímos a versão "limpa" (sem tag) que já existe no dia de hoje
  if (templateIds.length > 0) {
    await prisma.task.deleteMany({
      where: {
        date: {
          gte: date,
          lte: endOfDay(date),
        },
        recurringTemplateId: { in: templateIds },
        isOverdue: false // Remove apenas a que foi auto-gerada sem atraso
      }
    });
  }

  // 3. Movemos as tarefas originais para hoje com a tag de emergência
  await prisma.task.updateMany({
    where: {
      id: { in: taskIds },
    },
    data: {
      date: date,
      isOverdue: true,
    },
  });

  return NextResponse.json({ success: true });
}
