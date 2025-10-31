export interface SlackMention {
  id: string;
  text: string;
  user: string;
  channel: string;
  channelName: string;
  ts: string;
  threadTs?: string;
  permalink: string;
  timestamp: Date;
}

export interface ThingsTask {
  title: string;
  notes?: string;
  when?: string;
  deadline?: string;
  tags?: string[];
  project?: string;
  estimateMinutes?: number;
  urgency?: 'low' | 'normal' | 'high';
}

export interface AmpAnalysisResult {
  tasks: ThingsTask[];
  rationale?: string;
}

export interface TrackedTask {
  mentionId: string;
  channel: string;
  ts: string;
  threadTs: string;
  permalink: string;
  title: string;
  createdAt: string;
  when: string;
  deadline: string;
  estimateMinutes?: number;
  calendarEventId?: string;
  completed?: boolean;
  slackNotified?: boolean;
}

export interface State {
  processed: string[];
  tasks?: TrackedTask[];
  lastRun?: string;
}

export interface Config {
  slackToken: string;
  slackUserId: string;
  sinceDays: number;
  dryRun: boolean;
  concurrency: number;
}
