import { NextRequest, NextResponse } from "next/server"
import {
    ServiceError,
    clearCompletedTodosService,
    createTodoService,
    deleteTodoByIdService,
    getTodosService,
    parseTodoId,
    updateTodoByIdService,
} from "@/services/todo.service"

function handleControllerError(error: unknown, fallbackMessage: string) {
    if (error instanceof ServiceError) {
        return NextResponse.json({ message: error.message }, { status: error.status })
    }

    return NextResponse.json({ message: fallbackMessage }, { status: 500 })
}

export async function getTodosController(request: NextRequest) {
    try {
        const category = request.nextUrl.searchParams.get("category")
        const q = request.nextUrl.searchParams.get("q")?.trim() ?? null
        const response = await getTodosService(category, q)
        return NextResponse.json(response, { status: 200 })
    } catch (error) {
        return handleControllerError(error, "Failed to fetch todos")
    }
}

export async function createTodoController(request: NextRequest) {
    try {
        const body = await request.json()
        const response = await createTodoService(body)
        return NextResponse.json(response, { status: 201 })
    } catch (error) {
        return handleControllerError(error, "Failed to create todo")
    }
}

export async function deleteTodoController(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params
        const todoId = parseTodoId(id)
        const response = await deleteTodoByIdService(todoId)
        return NextResponse.json(response, { status: 200 })
    } catch (error) {
        return handleControllerError(error, "Todo not found")
    }
}

export async function updateTodoController(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params
        const todoId = parseTodoId(id)
        const body = await request.json()
        const response = await updateTodoByIdService(todoId, body)
        return NextResponse.json(response, { status: 200 })
    } catch (error) {
        return handleControllerError(error, "Failed to update todo")
    }
}

export async function clearCompletedController() {
    try {
        const response = await clearCompletedTodosService()
        return NextResponse.json(response, { status: 200 })
    } catch (error) {
        return handleControllerError(error, "Failed to clear completed todos")
    }
}