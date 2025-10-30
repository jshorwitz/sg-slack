export interface SlackMention {
  id: string;
  text: string;
  user: string;
  channel: string;
  channelName: string;
  ts: string;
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
}

export interface AmpAnalysisResult {
  tasks: ThingsTask[];
  rationale?: string;
}

export interface State {
  processed: string[];
  lastRun?: string;
}

export interface Config {
  slackToken: string;
  slackUserId: string;
  sinceDays: number;
  dryRun: boolean;
  concurrency: number;
}
