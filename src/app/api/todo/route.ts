import { createTodoController, getTodosController } from "@/controllers/todo.controller"

// get all todos with optional filtering and searching
export const GET = getTodosController
// create a new todo
export const POST = createTodoController

