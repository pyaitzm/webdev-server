import type { Express, Request, Response } from "express";
import TodosDao from "./dao";

export default function TodoRoutes(app: Express) {
  const dao = TodosDao();

  const findAllTodos = async (req: Request, res: Response) => {
    const { completed } = req.query;
    if (completed === "true" || completed === "false") {
      const todos = await dao.findAllTodos(completed === "true");
      res.json(todos);
      return;
    }
    const todos = await dao.findAllTodos();
    res.json(todos);
  };

  const findTodoById = async (
    req: Request<{ todoId: string }>,
    res: Response,
  ) => {
    const todo = await dao.findTodoById(req.params.todoId);

    if (!todo) {
      res.sendStatus(404);
      return;
    }

    res.json(todo);
  };

  const createTodo = async (req: Request, res: Response) => {
    const { title, completed } = req.body;
    res.json(await dao.createTodo({ title, completed }));
  };

  const updateTodo = async (
    req: Request<{ todoId: string }>,
    res: Response,
  ) => {
    const { todoId } = req.params;
    const { title, completed } = req.body;

    const result = await dao.updateTodo(todoId, {
      title,
      completed,
    });

    if (result.matchedCount === 0) {
      res.sendStatus(404);
      return;
    }

    res.sendStatus(200);
  };

  const deleteTodo = async (
    req: Request<{ todoId: string }>,
    res: Response,
  ) => {
    const result = await dao.deleteTodo(req.params.todoId);

    if (result.deletedCount === 0) {
      res.sendStatus(404);
      return;
    }

    res.sendStatus(200);
  };

  app.get("/lab6/todos", findAllTodos);
  app.get("/lab6/todos/:todoId", findTodoById);
  app.post("/lab6/todos", createTodo);
  app.put("/lab6/todos/:todoId", updateTodo);
  app.delete("/lab6/todos/:todoId", deleteTodo);
}
