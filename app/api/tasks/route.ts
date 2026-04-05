import { prisma } from "@/lib/prisma";
import { startOfDay, endOfDay, parseISO } from "date-fns";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const dateStr = searchParams.get("date");
  
  if (!dateStr) {
    return NextResponse.json({ error: "Date is required" }, { status: 400 });
  }

  const targetDate = startOfDay(parseISO(dateStr));
  const dayStart = startOfDay(targetDate);
  const dayEnd = endOfDay(targetDate);

  // 1. Get existing tasks for this day
  let tasks = await prisma.task.findMany({
    where: {
      date: {
        gte: dayStart,
        lte: dayEnd,
      },
    },
    include: {
      recurringTemplate: true,
    },
  });

  // 2. Get active recurring templates
  const templates = await prisma.recurringTemplate.findMany({
    where: { active: true },
  });

  // 3. For each template, if no task exists for this day, create it
  const existingTemplateIds = new Set(tasks.map((t) => t.recurringTemplateId).filter(Boolean));
  
  const tasksToCreate = templates.filter((tpl) => !existingTemplateIds.has(tpl.id));

  if (tasksToCreate.length > 0) {
    await prisma.task.createMany({
      data: tasksToCreate.map((tpl) => ({
        title: tpl.title,
        date: targetDate,
        recurringTemplateId: tpl.id,
      })),
    });

    // Fetch again to include the newly created ones
    tasks = await prisma.task.findMany({
      where: {
        date: {
          gte: dayStart,
          lte: dayEnd,
        },
      },
      include: {
        recurringTemplate: true,
      },
    });
  }

  return NextResponse.json(tasks);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { title, date, repeatDaily } = body;

  if (!title || !date) {
    return NextResponse.json({ error: "Title and date are required" }, { status: 400 });
  }

  const targetDate = startOfDay(parseISO(date));

  if (repeatDaily) {
    // Check if a template with this name already exists
    const existingTemplate = await prisma.recurringTemplate.findFirst({
      where: { title, active: true }
    });

    if (existingTemplate) {
      return NextResponse.json({ error: "Já existe uma tarefa recorrente com este nome." }, { status: 400 });
    }

    const template = await prisma.recurringTemplate.create({
      data: {
        title,
      },
    });

    const task = await prisma.task.create({
      data: {
        title,
        date: targetDate,
        recurringTemplateId: template.id,
      },
    });

    return NextResponse.json(task);
  } else {
    const task = await prisma.task.create({
      data: {
        title,
        date: targetDate,
      },
    });

    return NextResponse.json(task);
  }
}
