import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface CalendarEvent {
  startDate: Date;
  endDate: Date;
}

export interface ScheduleBlockOptions {
  title: string;
  date: string;
  durationMinutes?: number;
  notes: string;
  calendarName?: string;
  offsetIndex?: number;
}

export async function getEventsForDate(calendarName: string, date: string): Promise<CalendarEvent[]> {
  const escapedCalName = calendarName.replace(/'/g, "'").replace(/"/g, '\\"');
  
  const script = `
    const app = Application('Calendar');
    const calendars = app.calendars.whose({ name: '${escapedCalName}' });
    const cal = calendars.length > 0 ? calendars[0] : app.defaultCalendar();
    
    const targetDate = new Date('${date}T00:00:00');
    const startOfDay = new Date(targetDate);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);
    
    const events = cal.events.whose({
      _and: [
        { startDate: { _greaterThan: startOfDay } },
        { startDate: { _lessThan: endOfDay } }
      ]
    });
    
    const results = [];
    for (let i = 0; i < events.length; i++) {
      const evt = events[i];
      results.push({
        startDate: evt.startDate().toISOString(),
        endDate: evt.endDate().toISOString()
      });
    }
    
    JSON.stringify(results);
  `;
  
  try {
    const { stdout } = await execAsync(`osascript -l JavaScript -e '${script.replace(/'/g, "'\\''")}'`);
    const parsed = JSON.parse(stdout.trim() || '[]');
    return parsed.map((evt: any) => ({
      startDate: new Date(evt.startDate),
      endDate: new Date(evt.endDate)
    }));
  } catch (error) {
    console.error('Error querying calendar events:', error);
    return [];
  }
}

export function findFreeSlot(
  existingEvents: CalendarEvent[],
  date: string,
  durationMinutes: number,
  workStartHour: number = 9,
  workEndHour: number = 17
): Date | null {
  const dayStart = new Date(`${date}T${String(workStartHour).padStart(2, '0')}:00:00`);
  const dayEnd = new Date(`${date}T${String(workEndHour).padStart(2, '0')}:00:00`);
  
  const sortedEvents = existingEvents
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  
  let currentTime = dayStart;
  
  for (const event of sortedEvents) {
    const slotEnd = new Date(currentTime.getTime() + durationMinutes * 60 * 1000);
    
    if (slotEnd <= event.startDate && slotEnd <= dayEnd) {
      return currentTime;
    }
    
    if (event.endDate > currentTime) {
      currentTime = event.endDate;
    }
  }
  
  const finalSlotEnd = new Date(currentTime.getTime() + durationMinutes * 60 * 1000);
  if (finalSlotEnd <= dayEnd) {
    return currentTime;
  }
  
  return null;
}

export async function scheduleBlock(opts: ScheduleBlockOptions): Promise<string> {
  const {
    title,
    date,
    durationMinutes = 60,
    notes,
    calendarName = 'Calendar',
    offsetIndex = 0
  } = opts;
  
  const workStartHour = parseInt(process.env.WORK_START_HOUR || '9', 10);
  const workEndHour = parseInt(process.env.WORK_END_HOUR || '17', 10);
  
  const existingEvents = await getEventsForDate(calendarName, date);
  const freeSlot = findFreeSlot(existingEvents, date, durationMinutes, workStartHour, workEndHour);
  
  if (!freeSlot) {
    console.warn(`   ⚠️  No free slot found for "${title}" on ${date}`);
    return '';
  }
  
  const startDate = freeSlot;
  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);
  
  const escapedTitle = title.replace(/'/g, "'").replace(/"/g, '\\"');
  const escapedNotes = notes.replace(/'/g, "'").replace(/"/g, '\\"');
  const escapedCalName = calendarName.replace(/'/g, "'").replace(/"/g, '\\"');
  
  const script = `
    const app = Application('Calendar');
    const calendars = app.calendars.whose({ name: '${escapedCalName}' });
    const cal = calendars.length > 0 ? calendars[0] : app.defaultCalendar();
    
    const startDate = new Date('${startDate.toISOString()}');
    const endDate = new Date('${endDate.toISOString()}');
    
    const ev = app.Event({
      summary: 'Focus: ${escapedTitle}',
      startDate: startDate,
      endDate: endDate,
      description: '${escapedNotes}'
    });
    
    cal.events.push(ev);
    ev.uid();
  `;
  
  try {
    const { stdout } = await execAsync(`osascript -l JavaScript -e '${script.replace(/'/g, "'\\''")}'`);
    const eventId = stdout.trim();
    console.log(`✓ Created calendar event: Focus: ${title}`);
    return eventId;
  } catch (error) {
    console.error(`Failed to create calendar event for "${title}":`, error);
    return '';
  }
}
