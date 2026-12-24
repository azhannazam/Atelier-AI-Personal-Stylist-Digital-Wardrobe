import type { Prisma } from "@prisma/client";
import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { runChat } from "@/lib/services/chat";
import { chatSchema } from "@/lib/validation";

export const GET = route(async () => {
  const user = await requireApiUser();
  // The newest 100 messages, shown oldest first.
  const rows = (await db.chatMessage.findMany({ where: { userId: user.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 })).reverse();
  return { messages: rows.map((m) => ({ id: m.id, role: m.role, content: m.content, data: m.data, createdAt: m.createdAt.toISOString() })) };
});

export const POST = route(async (req) => {
  const user = await requireApiUser();
  if (!rateLimit(`chat:${user.id}`, 60, 60 * 60_000)) throw new ApiError(429, "You've sent a lot of messages — please take a short break.");
  const { message } = chatSchema.parse(await readJson(req));
  const sentAt = new Date();
  const reply = await runChat(user.id, message);
  // Distinct timestamps keep the question before its answer however the rows are sorted.
  const answeredAt = new Date(Math.max(Date.now(), sentAt.getTime() + 1));
  const [, saved] = await db.$transaction([
    db.chatMessage.create({ data: { userId: user.id, role: "user", content: message, createdAt: sentAt } }),
    db.chatMessage.create({
      data: { userId: user.id, role: "assistant", content: reply.content, createdAt: answeredAt, data: { outfits: reply.outfits, aiAvailable: reply.aiAvailable } as unknown as Prisma.InputJsonValue },
    }),
  ]);
  return { message: { id: saved.id, role: "assistant", content: reply.content, data: saved.data, createdAt: saved.createdAt.toISOString() } };
});

export const DELETE = route(async () => {
  const user = await requireApiUser();
  await db.chatMessage.deleteMany({ where: { userId: user.id } });
  return { ok: true };
});
