import { db } from '../../src/lib/db';
import { promptFiles, prompts as promptTable } from '../../src/lib/db/schema';
import { eq, getTableColumns } from 'drizzle-orm';
import { Router } from 'express';
import { getProjects, getProjectById, getProjectStats, getPrompts, getSessions } from '../../src/lib/db/queries';

export const projectsRouter = Router();

projectsRouter.get('/', async (req, res) => {
  try {
    const projects = await getProjects();
    const projectsWithStats = await Promise.all(
      projects.map(async (project) => {
        const stats = await getProjectStats(project.id);
        return { ...project, stats };
      }),
    );
    res.json({ projects: projectsWithStats });
  } catch (error) {
    console.error('Failed to fetch projects:', error);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

projectsRouter.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const project = await getProjectById(id);

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const stats = await getProjectStats(id);
    const promptsResult = await getPrompts({ projectIds: [id], pageSize: Number.MAX_SAFE_INTEGER });
    const allSessions = await getSessions();
    const sessions = allSessions.filter(s => s.projectId === id);

    const files = db.select(getTableColumns(promptFiles)).from(promptFiles)
      .innerJoin(promptTable, eq(promptFiles.promptId, promptTable.id))
      .where(eq(promptTable.projectId, id)).all();
    res.json({ project, stats, prompts: promptsResult.prompts, sessions, files });
  } catch (error) {
    console.error('Failed to fetch project:', error);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});
