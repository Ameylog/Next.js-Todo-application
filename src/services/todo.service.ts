import { prisma } from "@/lib/db"

export class ServiceError extends Error {
    status: number

    constructor(message: string, status: number) {
        super(message)
        this.status = status
        this.name = "ServiceError"
    }
}

function parseDateInput(value: unknown): Date | null | undefined {
    if (value === undefined) return undefined
    if (value === null) return null
    if (typeof value !== "string") throw new ServiceError("Invalid due date format", 400)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ServiceError("Invalid due date format", 400)

    const parsed = new Date(`${value}T00:00:00.000Z`)
    if (Number.isNaN(parsed.getTime())) throw new ServiceError("Invalid due date format", 400)

    return parsed
}

export async function getTodosService(category: string | null, q: string | null) {
    if (category && category !== "completed" && category !== "active") {
        throw new ServiceError("Invalid category. Use completed or active.", 400)
    }

    const where: {
        completed?: boolean
        title?: { contains: string }
    } = {}

    if (category === "completed") where.completed = true
    if (category === "active") where.completed = false
    if (q) where.title = { contains: q }

    const todos = await prisma.todo.findMany({
        where,
        orderBy: { id: "desc" },
    })

    const totalCount = await prisma.todo.count()
    const completedCount = await prisma.todo.count({ where: { completed: true } })
    const activeCount = totalCount - completedCount

    return {
        message: "Todos fetched successfully",
        data: todos,
        total: totalCount,
        completed: completedCount,
        active: activeCount,
    }
}

export async function createTodoService(body: unknown) {
    const payload = body as { title?: unknown; dueDate?: unknown }
    const title = typeof payload?.title === "string" ? payload.title.trim() : ""
    const dueDate = parseDateInput(payload?.dueDate)

    if (!title) {
        throw new ServiceError("Title is required", 400)
    }

    const existingTodo = await prisma.todo.findFirst({ where: { title } })
    if (existingTodo) {
        throw new ServiceError("Todo with this title already exists", 409)
    }

    const newTodo = await prisma.todo.create({ data: { title, dueDate: dueDate ?? null } })

    return {
        message: "Todo created successfully",
        data: newTodo,
    }
}

export async function deleteTodoByIdService(id: number) {
    await prisma.todo.delete({ where: { id } })
    return { message: "Todo deleted successfully" }
}

export async function updateTodoByIdService(id: number, body: unknown) {
    const payload = body as { title?: unknown; completed?: unknown; dueDate?: unknown }
    const title = typeof payload?.title === "string" ? payload.title.trim() : undefined
    const completed = typeof payload?.completed === "boolean" ? payload.completed : undefined
    const dueDate = parseDateInput(payload?.dueDate)

    const existingTodo = await prisma.todo.findUnique({ where: { id } })
    if (!existingTodo) {
        throw new ServiceError("Todo not found", 404)
    }

    const updatedTodo = await prisma.todo.update({
        where: { id },
        data: {
            title: title && title.length > 0 ? title : existingTodo.title,
            completed: completed ?? existingTodo.completed,
            dueDate: dueDate !== undefined ? dueDate : existingTodo.dueDate,
        },
    })

    return {
        message: "Todo updated successfully",
        data: updatedTodo,
    }
}

export async function clearCompletedTodosService() {
    const deleted = await prisma.todo.deleteMany({ where: { completed: true } })
    return { message: `Deleted ${deleted.count} completed todos` }
}

export function parseTodoId(id: string): number {
    const parsed = Number(id)
    if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new ServiceError("Invalid id", 400)
    }
    return parsed
}