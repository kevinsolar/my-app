import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { completed, title } = body;

  const task = await prisma.task.update({
    where: { id },
    data: {
      completed: typeof completed === "boolean" ? completed : undefined,
      title: title || undefined,
    },
  });

  return NextResponse.json(task);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const deleteTemplate = searchParams.get("deleteTemplate") === "true";

  const task = await prisma.task.findUnique({
    where: { id },
    include: { recurringTemplate: true },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  if (deleteTemplate && task.recurringTemplateId) {
    // Delete the template (this will SetNull on other tasks)
    // Or we can deactivate it
    await prisma.recurringTemplate.update({
      where: { id: task.recurringTemplateId },
      data: { active: false },
    });
  }

  await prisma.task.delete({
    where: { id },
  });

  return NextResponse.json({ success: true });
}
