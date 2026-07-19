import React from 'react';
import { useTaskDetails } from '@/context/TaskDetailsContext';
import TaskDetailsModal from '@/components/TaskDetailsModal';
import { useAuth } from '@/context/AuthContext';

/**
 * Global Task Details modal that can be opened from anywhere via useTaskDetails hook.
 * Placed in AppLayout so it's always available across the app.
 */
const GlobalTaskDetailsModal: React.FC = () => {
  const { selectedTask, isOpen, closeTaskDetails } = useTaskDetails();
  const { currentUser } = useAuth();

  if (!selectedTask || !currentUser) return null;

  return (
    <TaskDetailsModal
      open={isOpen}
      onClose={closeTaskDetails}
      task={selectedTask}
      currentUser={currentUser}
      allUsers={[]} // TODO: pass all users for assignee lookups
      onTaskUpdated={() => {
        // TODO: refresh task data if needed
      }}
    />
  );
};

export default GlobalTaskDetailsModal;
