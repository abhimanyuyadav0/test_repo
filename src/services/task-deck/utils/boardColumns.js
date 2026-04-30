import Project from '../models/project.model.js';
import { ENUMS } from '../../common/data/enums.js';

const DEFAULT_COLUMNS = (ENUMS['task-deck']?.boardColumns ?? []).map((c) => ({
  id: c.id,
  label: c.label,
}));

/**
 * Compute sub-task progress based on board column positions.
 * Progress increases/decreases as sub-tasks move through columns.
 * @param {Array<{status: string}>} subTasks
 * @param {Array<{id: string, label: string}>} boardColumns
 * @returns {{ done: number, total: number, percent: number } | null}
 */
export function computeSubTaskProgress(subTasks, boardColumns) {
  if (!subTasks?.length || !boardColumns?.length) return null;
  const lastColId = boardColumns[boardColumns.length - 1]?.id;
  const colIndexByStatus = Object.fromEntries(boardColumns.map((c, i) => [c.id, i]));
  let sum = 0;
  let done = 0;
  for (const st of subTasks) {
    const idx = colIndexByStatus[st.status] ?? 0;
    const steps = boardColumns.length > 1 ? boardColumns.length - 1 : 1;
    sum += idx / steps;
    if (st.status === lastColId) done++;
  }
  const percent = Math.round((sum / subTasks.length) * 100);
  return { done, total: subTasks.length, percent: Math.min(100, Math.max(0, percent)) };
}

/**
 * Get effective board columns for a project.
 * Returns project.boardColumns if set and non-empty, else default columns.
 */
export async function getEffectiveBoardColumns(projectId) {
  if (!projectId) return DEFAULT_COLUMNS;
  const project = await Project.findById(projectId).select('boardColumns').lean();
  const cols = project?.boardColumns;
  if (Array.isArray(cols) && cols.length > 0) {
    return cols.map((c) => ({ id: String(c.id), label: String(c.label || c.id) }));
  }
  return DEFAULT_COLUMNS;
}
