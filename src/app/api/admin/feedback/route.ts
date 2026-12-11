import { requireAdmin } from "@/lib/adminAuth"
import { prisma } from "@/lib/prisma"
import { NextRequest, NextResponse } from "next/server"

export async function PATCH(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const { id, status } = (await req.json().catch(() => ({}))) as { id?: unknown; status?: unknown }
  if (typeof id !== "string" || !id) return NextResponse.json({ error: "Missing id" }, { status: 400 })
  if (status !== "OPEN" && status !== "RESOLVED") return NextResponse.json({ error: "Invalid status" }, { status: 400 })

  const { count } = await prisma.lectureFeedback.updateMany({
    where: { id },
    data: { status, resolvedAt: status === "RESOLVED" ? new Date() : null },
  })
  if (count === 0) return NextResponse.json({ error: "Feedback not found" }, { status: 404 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const id = req.nextUrl.searchParams.get("id")
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })
  const { count } = await prisma.lectureFeedback.deleteMany({ where: { id } })
  if (count === 0) return NextResponse.json({ error: "Feedback not found" }, { status: 404 })
  return NextResponse.json({ ok: true })
}
