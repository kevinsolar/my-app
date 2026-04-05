"use client";

import { useState, useEffect } from "react";
import { format, addDays, subDays, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Circle,
  Repeat,
  AlertCircle
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Task {
  id: string;
  title: string;
  completed: boolean;
  isOverdue: boolean;
  date: string;
  recurringTemplateId?: string | null;
}

export default function ToDoPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [repeatDaily, setRepeatDaily] = useState(false);
  const [missedTasks, setMissedTasks] = useState<Task[]>([]);
  const [showMissedModal, setShowMissedModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch tasks for current date
  const fetchTasks = async (date: Date) => {
    setLoading(true);
    try {
      const dateIso = format(date, "yyyy-MM-dd");
      const res = await fetch(`/api/tasks?date=${dateIso}`);
      const data = await res.json();
      setTasks(data);
    } catch (err) {
      console.error("Error fetching tasks:", err);
    } finally {
      setLoading(false);
    }
  };

  // Check for missed tasks
  const checkMissedTasks = async () => {
    try {
      const todayIso = format(new Date(), "yyyy-MM-dd");
      const res = await fetch(`/api/tasks/missed?date=${todayIso}`);
      const data = await res.json();
      if (data && data.length > 0) {
        setMissedTasks(data);
        setShowMissedModal(true);
      }
    } catch (err) {
      console.error("Error checking missed tasks:", err);
    }
  };

  useEffect(() => {
    fetchTasks(currentDate);
    // Only check missed tasks if it's "today"
    if (isSameDay(currentDate, new Date())) {
      checkMissedTasks();
    }
  }, [currentDate]);

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTaskTitle,
          date: format(currentDate, "yyyy-MM-dd"),
          repeatDaily,
        }),
      });

      if (res.ok) {
        setNewTaskTitle("");
        setRepeatDaily(false);
        setError(null);
        fetchTasks(currentDate);
      } else {
        const errorData = await res.json();
        setError(errorData.error || "Ocorreu um erro ao adicionar a tarefa.");
        setTimeout(() => setError(null), 3000);
      }
    } catch (err) {
      console.error("Error adding task:", err);
      setError("Erro de conexão com o servidor.");
    }
  };

  const toggleTask = async (id: string, completed: boolean) => {
    try {
      setTasks(tasks.map(t => t.id === id ? { ...t, completed: !completed } : t));
      await fetch(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: !completed }),
      });
    } catch (err) {
      console.error("Error toggling task:", err);
      // Rollback on error
      fetchTasks(currentDate);
    }
  };

  const deleteTask = async (id: string, isRecurring: boolean) => {
    let deleteTemplate = false;
    if (isRecurring) {
      deleteTemplate = confirm("Deseja parar de repetir esta tarefa para todos os dias?");
    }

    try {
      const res = await fetch(`/api/tasks/${id}${deleteTemplate ? "?deleteTemplate=true" : ""}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchTasks(currentDate);
      }
    } catch (err) {
      console.error("Error deleting task:", err);
    }
  };

  const moveMissedToToday = async () => {
    try {
      const taskIds = missedTasks.map(t => t.id);
      const res = await fetch("/api/tasks/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskIds,
          targetDate: format(new Date(), "yyyy-MM-dd"),
        }),
      });
      if (res.ok) {
        setShowMissedModal(false);
        fetchTasks(currentDate);
      }
    } catch (err) {
      console.error("Error moving tasks:", err);
    }
  };

  return (
    <main className="max-w-xl mx-auto px-4 py-12 min-h-screen">
      {/* Header / Date Navigation */}
      <header className="flex items-center justify-between mb-8 glass-panel">
        <button 
          onClick={() => setCurrentDate(subDays(currentDate, 1))}
          className="p-2 hover:bg-black/5 rounded-full transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        
        <div className="text-center">
          <h1 className="text-3xl font-black uppercase tracking-tighter flex items-center gap-2 justify-center">
            <Calendar className="w-8 h-8 icon-lime" />
            {format(currentDate, "EEEE", { locale: ptBR })}
          </h1>
          <p className="font-medium text-black/60">
            {format(currentDate, "dd 'de' MMMM", { locale: ptBR })}
          </p>
        </div>

        <button 
          onClick={() => setCurrentDate(addDays(currentDate, 1))}
          className="p-2 hover:bg-black/5 rounded-full transition-colors"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </header>

      {/* Add Task Form */}
      <section className="mb-8">
        <form onSubmit={addTask} className="glass-panel space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="O que vamos fazer hoje?"
              className="flex-1 bg-transparent border-b-2 border-black/10 focus:border-lime-500 outline-none px-2 py-1 text-lg font-medium transition-all"
            />
            <button 
              type="submit"
              className="bg-lime-500 hover:bg-lime-600 p-2 rounded-xl text-black transition-all transform hover:scale-110"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>
          
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-600 text-xs font-bold p-2 rounded-lg animate-pulse">
              ⚠️ {error}
            </div>
          )}

          <label className="flex items-center gap-2 cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={repeatDaily}
              onChange={(e) => setRepeatDaily(e.target.checked)}
              className="hidden"
            />
            <div className={cn(
              "w-5 h-5 rounded border-2 flex items-center justify-center transition-all",
              repeatDaily ? "border-lime-500 bg-lime-500" : "border-black/20"
            )}>
              {repeatDaily && <CheckCircle2 className="w-4 h-4 text-black" />}
            </div>
            <span className="text-sm font-bold text-black/60 flex items-center gap-1">
              <Repeat className="w-4 h-4" /> REPETIR TODOS OS DIAS
            </span>
          </label>
        </form>
      </section>

      {/* Task List */}
      <section className="space-y-4">
        {loading ? (
          <div className="text-center py-10 opacity-50 font-bold">CARREGANDO SUAS TAREFAS...</div>
        ) : tasks.length === 0 ? (
          <div className="text-center py-10 glass-panel opacity-50 italic">
            Nenhuma tarefa para este dia. Aproveite o descanso!
          </div>
        ) : (
          tasks.map((task) => (
            <div 
              key={task.id} 
              className={cn(
                "glass-panel flex items-center gap-4 transition-all duration-300",
                task.completed && "opacity-60 grayscale-[0.5]"
              )}
            >
              <button 
                onClick={() => toggleTask(task.id, task.completed)}
                className="flex-shrink-0"
              >
                {task.completed ? (
                  <CheckCircle2 className="w-8 h-8 text-lime-600" />
                ) : (
                  <Circle className="w-8 h-8 text-black/20 hover:text-lime-500 transition-colors" />
                )}
              </button>
              
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "text-lg font-bold block",
                    task.completed && "line-through"
                  )}>
                    {task.title}
                  </span>
                  {task.isOverdue && !task.completed && (
                    <span className="bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded font-black animate-bounce shadow-lg shadow-red-500/20">
                      EMERGÊNCIA
                    </span>
                  )}
                </div>
                {task.recurringTemplateId && (
                  <span className="text-xs font-black text-lime-600/70 flex items-center gap-1 uppercase">
                    <Repeat className="w-3 h-3" /> Diário
                  </span>
                )}
              </div>

              <button 
                onClick={() => deleteTask(task.id, !!task.recurringTemplateId)}
                className="p-2 text-black/20 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          ))
        )}
      </section>

      {/* Missed Tasks Modal */}
      {showMissedModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel max-w-md w-full !bg-white space-y-6 animate-in fade-in zoom-in duration-300">
            <div className="text-center">
              <AlertCircle className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
              <h2 className="text-2xl font-black uppercase text-black">Relatório de Pendências</h2>
              <p className="text-black/60 mt-2">
                Você deixou passar <span className="font-bold text-black">{missedTasks.length}</span> tarefas de dias anteriores.
              </p>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-2 py-2">
              {missedTasks.map(t => (
                <div key={t.id} className="bg-black/5 p-3 rounded-lg flex items-center gap-3">
                  <Circle className="w-4 h-4 text-black/20" />
                  <span className="font-bold text-sm">{t.title}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2">
              <button 
                onClick={moveMissedToToday}
                className="bg-lime-500 hover:bg-lime-600 text-black font-black py-4 rounded-xl transition-all uppercase tracking-wider shadow-lg shadow-lime-500/20"
              >
                Jogar tudo para hoje
              </button>
              <button 
                onClick={() => setShowMissedModal(false)}
                className="bg-black/5 hover:bg-black/10 text-black/60 font-bold py-3 rounded-xl transition-all"
              >
                Ignorar por enquanto
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
