import { auth } from "@/auth"
import { parseFeedbackInput } from "@/lib/lectureFeedback"
import { prisma } from "@/lib/prisma"
import { NextRequest, NextResponse } from "next/server"

const HOURLY_LIMIT = 10

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Please sign in to send feedback." }, { status: 401 })
  }
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } })
  if (!user) return NextResponse.json({ error: "Please sign in to send feedback." }, { status: 401 })

  const parsed = parseFeedbackInput(await req.json().catch(() => null))
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const lecture = await prisma.lecture.findUnique({ where: { id: parsed.data.lectureId }, select: { id: true } })
  if (!lecture) return NextResponse.json({ error: "Lecture not found." }, { status: 404 })

  const recent = await prisma.lectureFeedback.count({
    where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  })
  if (recent >= HOURLY_LIMIT) {
    return NextResponse.json({ error: "Thank you! You've sent a lot of feedback recently — please try again later." }, { status: 429 })
  }

  const feedback = await prisma.lectureFeedback.create({
    data: { ...parsed.data, userId: user.id },
    select: { id: true },
  })
  return NextResponse.json(feedback, { status: 201 })
}
