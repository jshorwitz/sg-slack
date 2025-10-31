#!/usr/bin/env node
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function listTasks() {
  const script = `
    ObjC.import('stdlib');
    const app = Application('Things3');
    app.includeStandardAdditions = true;
    
    const allTodos = app.toDos();
    const results = [];
    
    for (let i = 0; i < allTodos.length && results.length < 10; i++) {
      const todo = allTodos[i];
      const status = todo.status();
      
      if (status === 'open') {
        results.push({
          id: todo.id(),
          name: todo.name(),
          tags: todo.tagNames(),
          notes: todo.notes().substring(0, 100)
        });
      }
    }
    
    JSON.stringify(results);
  `;
  
  try {
    const { stdout } = await execAsync(`osascript -l JavaScript -e '${script.replace(/'/g, "'\\''")}'`);
    const tasks = JSON.parse(stdout.trim() || '[]');
    
    console.log('Sample tasks from Things:\n');
    for (const task of tasks) {
      console.log(`📝 ${task.name}`);
      console.log(`   Tags: ${Array.isArray(task.tags) ? task.tags.join(', ') : task.tags || 'none'}`);
      console.log(`   Notes: ${task.notes ? task.notes.substring(0, 60) : 'none'}...`);
      console.log('');
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

listTasks();
