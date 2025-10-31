import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface ThingsTodo {
  id: string;
  status: 'open' | 'completed';
}

export async function findTodosByPermalink(permalink: string): Promise<ThingsTodo[]> {
  const escapedPermalink = permalink.replace(/'/g, "'\\''");
  
  const script = `
    ObjC.import('stdlib');
    const app = Application('Things3');
    app.includeStandardAdditions = true;
    
    const allTodos = app.toDos();
    const results = [];
    
    for (let i = 0; i < allTodos.length; i++) {
      const todo = allTodos[i];
      const notes = todo.notes();
      if (notes && notes.includes('${escapedPermalink}')) {
        results.push({
          id: todo.id(),
          status: todo.status()
        });
      }
    }
    
    JSON.stringify(results);
  `;
  
  try {
    const { stdout } = await execAsync(`osascript -l JavaScript -e '${script.replace(/'/g, "'\\''")}'`);
    const parsed = JSON.parse(stdout.trim() || '[]');
    
    return parsed.map((item: any) => ({
      id: item.id,
      status: item.status === 'completed' ? 'completed' : 'open'
    }));
  } catch (error) {
    console.error('Error querying Things:', error);
    return [];
  }
}
