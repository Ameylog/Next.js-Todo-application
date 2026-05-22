"use client"
import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import api from "@/lib/axios"

type Todo = {
    id: number
    title: string
    completed: boolean
    dueDate: string | null
}

type Filter = "all" | "active" | "completed"

type TodoForm = {
    title: string
    dueDate: string
}

function Todo() {
    const [form, setForm] = useState<TodoForm>({ title: "", dueDate: "" })
    const [filter, setFilter] = useState<Filter>("all")
    const [todos, setTodos] = useState<Todo[]>([])
    const [count, setCount] = useState({ total: 0, completed: 0, active: 0 })
    const [pendingIds, setPendingIds] = useState<Set<number>>(new Set())
    const [isEditMode, setIsEditMode] = useState(false)
    const [editId, setEditId] = useState<number | null>(null)
    const [isDateOpen, setIsDateOpen] = useState(false)
    const today = new Date().toISOString().slice(0, 10)
    const isOverdue = (todo: Todo) => !todo.completed && !!todo.dueDate && todo.dueDate < today
    const resetForm = () => setForm({ title: "", dueDate: "" })

    const fetchTodos = async () => {
        try {
            const response = await api.get("/todo")
            const { data, total, completed, active } = response?.data
            if (response.status !== 200) {
                throw new Error(response.data?.message || "Failed to fetch todos")
            }
            setTodos(data)
            setCount({ total, completed, active })
        } catch (error) {
            console.log("Failed to fetch todos:", error);
            toast.error(error instanceof Error ? error.message : "Failed to fetch todos");
        }
    }

    useEffect(() => {
        fetchTodos();
    }, [])

    const addTodo = async () => {
        const text = form.title.trim()
        if (!text) return
        try {
            const response = await api.post("/todo", { title: text, dueDate: form.dueDate || null })
            const data = response.data || {};
            if (response.status !== 201) {
                throw new Error(data?.message || "Failed to add todo")
            }
            toast.success(data?.message || "Todo added")
            resetForm()
            fetchTodos()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to add todo")
        }
    }

    const editTodo = async () => {
        const newTitle = form.title.trim()
        if (!newTitle || editId === null) return

        try {
            const response = await api.patch(`/todo/${editId}`, {
                title: newTitle, dueDate: form.dueDate || null,
            })
            const data = response.data || {}
            if (response.status !== 200) {
                throw new Error(data?.message || "Failed to edit todo")
            }
            toast.success(data?.message || "Todo updated")
            setIsEditMode(false)
            setEditId(null)
            resetForm()
            fetchTodos()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to edit todo")
        }
    }

    const handleCancelEdit = () => {
        setIsEditMode(false)
        setEditId(null)
        resetForm()
    }

    const startEdit = (todo: Todo) => {
        setIsEditMode(true)
        setEditId(todo.id)
        setForm({
            title: todo.title,
            dueDate: todo.dueDate ? new Date(todo.dueDate).toISOString().slice(0, 10) : "",
        })
    }

    const toggleTodo = async (id: number, checked: boolean) => {
        const previousTodos = todos
        // show toggled state immediately
        setTodos((prev) => prev?.map((t) => (t.id === id ? { ...t, completed: checked } : t)))
        // show loading for this checkbox
        setPendingIds((prev) => {
            const next = new Set(prev)
            next.add(id)
            return next
        })

        try {
            await api.patch(`/todo/${id}`, { completed: checked })

            // keep counts in sync with backend
            await fetchTodos()
        } catch (error) {
            // rollback if API fails
            setTodos(previousTodos)
            console.log("Failed to update todo:", error)
            toast.error(error instanceof Error ? error.message : "Failed to update todo");
        } finally {
            setPendingIds((prev) => {
                const next = new Set(prev)
                next.delete(id)
                return next
            })
        }
    }

    const deleteTodo = async (id: number) => {
        try {
            await api.delete(`/todo/${id}`)
            toast.success("Todo deleted");
            fetchTodos();
        } catch (error) {
            console.log("Failed to delete todo:", error);
            toast.error(error instanceof Error ? error.message : "Failed to delete todo");
        };
    }

    const clearCompleted = async () => {
        if (count?.completed === 0) return
        try {
            const response = await api.delete("/todo/clear-completed")
            const { message } = response.data || {}
            toast.success(message);
            fetchTodos();
        } catch (error) {
            console.log("Failed to clear completed todos:", error);
            toast.error(error instanceof Error ? error.message : "Failed to clear completed todos");
        }
    }

    const filteredTodos = async (category: Filter) => {
        try {
            const query = category === "all" ? "" : `?category=${category}`
            const response = await api.get(`/todo${query}`)
            const { data, total, completed, active } = response.data
            setTodos(data)
            setCount({ total, completed, active });
            setFilter(category)
        } catch (error) {
            console.log("Failed to filter todos:", error)
            toast.error(error instanceof Error ? error.message : "Failed to filter todos")
        }
    }

    return (
        <main className="min-h-screen bg-background px-4 py-10 text-foreground md:px-6">
            <div className="mx-auto max-w-2xl">
                <Card>
                    <CardHeader className="space-y-4">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-2xl">Todo Application</CardTitle>
                            <Badge variant="secondary">{count?.active} active</Badge>
                        </div>
                        <div className="grid gap-2 md:grid-cols-[1fr_220px_auto_auto]">
                            <Input
                                value={form.title}
                                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                                placeholder={isEditMode ? "Update task title..." : "Add a new task..."}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter") {
                                        isEditMode ? editTodo() : addTodo()
                                    }
                                }}
                            />

                            <Popover open={isDateOpen} onOpenChange={setIsDateOpen}>
                                <PopoverTrigger asChild>
                                    <Button type="button" variant="outline" className="justify-start font-normal">
                                        {form.dueDate ? new Date(form.dueDate).toLocaleDateString() : "Pick due date"}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                    <Calendar
                                        mode="single"
                                        selected={form.dueDate ? new Date(form.dueDate) : undefined}
                                        onSelect={(date) => {
                                            setForm((p) => ({
                                                ...p,
                                                dueDate: date ? date.toLocaleDateString("en-CA") : "", // YYYY-MM-DD
                                            }))
                                            setIsDateOpen(false) // closes after pick
                                        }}
                                        initialFocus
                                        captionLayout="dropdown"
                                    />
                                </PopoverContent>
                            </Popover>

                            <Button onClick={isEditMode ? editTodo : addTodo} size="sm">
                                {isEditMode ? "Update" : "Add"}
                            </Button>
                            {isEditMode && (
                                <Button variant="outline" onClick={handleCancelEdit} size="sm" className="">
                                    Cancel
                                </Button>
                            )}
                        </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                            <Button variant={filter === "all" ? "default" : "outline"} size="sm"
                                onClick={() => filteredTodos("all")}>
                                All ({count?.total})
                            </Button>
                            <Button
                                variant={filter === "active" ? "default" : "outline"}
                                size="sm"
                                onClick={() => filteredTodos("active")}
                            >
                                Active ({count?.active})
                            </Button>
                            <Button
                                variant={filter === "completed" ? "default" : "outline"}
                                size="sm"
                                onClick={() => filteredTodos("completed")}
                            >
                                Completed ({count?.completed})
                            </Button>
                        </div>

                        <div className="space-y-2 h-90 overflow-y-auto scrollbar-thin">
                            {todos?.length === 0 && (
                                <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">No tasks found.</p>
                            )}

                            {todos?.map((todo) => (
                                <div
                                    key={todo.id}
                                    className="flex items-center justify-between rounded-md border p-3">
                                    <div className="flex min-w-0 flex-1 items-start gap-3">
                                        <Checkbox
                                            checked={todo.completed}
                                            disabled={pendingIds.has(todo.id)}
                                            onCheckedChange={(checked) => toggleTodo(todo.id, Boolean(checked))}
                                            aria-label={`Mark ${todo.title} as complete`}
                                            className="m-auto"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p
                                                className={`min-w-0 break-words whitespace-normal text-sm ${todo.completed ? "text-muted-foreground line-through" : ""}`}
                                            >
                                                {todo.title}
                                            </p>

                                            <p className={`text-xs ${isOverdue(todo) ? "text-red-600 font-medium" : "text-muted-foreground"}`}>
                                                Due: {todo?.dueDate ? new Date(todo.dueDate).toLocaleDateString() : "No due date"} {isOverdue(todo) ? "• Overdue" : ""}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="ml-3 flex items-center gap-2">
                                        <Button variant="outline" size="sm" onClick={() => startEdit(todo)}>
                                            Edit
                                        </Button>
                                        <Button variant="ghost" size="sm" onClick={() => deleteTodo(todo.id)}>
                                            Delete
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex items-center justify-between">
                            <p className="text-sm text-muted-foreground">
                                {count?.total} total, {count?.completed} completed
                            </p>
                            <Button variant="outline" size="sm" onClick={clearCompleted} disabled={count?.completed === 0}>
                                Clear completed
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </main>
    )
}

export default Todo;
