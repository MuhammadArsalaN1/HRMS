import React, { createContext, useContext, useState, ReactNode } from 'react';
import type { Task } from '@/types';

interface TaskDetailsContextType {
  selectedTask: Task | null;
  isOpen: boolean;
  openTaskDetails: (task: Task) => void;
  closeTaskDetails: () => void;
}

const TaskDetailsContext = createContext<TaskDetailsContextType | undefined>(undefined);

export const TaskDetailsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openTaskDetails = (task: Task) => {
    setSelectedTask(task);
    setIsOpen(true);
  };

  const closeTaskDetails = () => {
    setIsOpen(false);
    // Keep the task data briefly for closing animation
    setTimeout(() => setSelectedTask(null), 300);
  };

  return (
    <TaskDetailsContext.Provider value={{ selectedTask, isOpen, openTaskDetails, closeTaskDetails }}>
      {children}
    </TaskDetailsContext.Provider>
  );
};

export const useTaskDetails = () => {
  const context = useContext(TaskDetailsContext);
  if (!context) {
    throw new Error('useTaskDetails must be used within TaskDetailsProvider');
  }
  return context;
};
