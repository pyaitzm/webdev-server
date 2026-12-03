import model from "./model";
import { v4 as uuidv4 } from "uuid";

type Todo = {
  title: string;
  completed: boolean;
};

export default function TodosDao() {
  const findAllTodos = (completed?: boolean) => {
    if (completed !== undefined) {
      return model.find({ completed });
    }
    return model.find();
  };

  const findTodoById = (todoId: string) => model.findById(todoId);

  const createTodo = (todo: Todo) => model.create({ ...todo, _id: uuidv4() });

  const updateTodo = (todoId: string, todo: Partial<Todo>) =>
    model.updateOne({ _id: todoId }, { $set: todo }, { runValidators: true });

  const deleteTodo = (todoId: string) => model.deleteOne({ _id: todoId });

  return {
    findAllTodos,
    findTodoById,
    createTodo,
    updateTodo,
    deleteTodo,
  };
}
