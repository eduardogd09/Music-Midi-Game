import { WorkspaceEvent, WorkspaceEventType } from "./WorkspaceEvents";
import { WorkspaceSnapshot } from "./WorkspaceSnapshot";

export interface WorkspaceHistoryEntry {
  readonly type: WorkspaceEventType;
  readonly timestamp: number;
  readonly snapshot: WorkspaceSnapshot;
}

export class WorkspaceHistory {
  private readonly entries: WorkspaceHistoryEntry[] = [];

  record(event: WorkspaceEvent, snapshot: WorkspaceSnapshot): void {
    this.entries.push({
      type: event.type,
      timestamp: event.timestamp,
      snapshot,
    });
  }

  all(): readonly WorkspaceHistoryEntry[] {
    return [...this.entries];
  }

  size(): number {
    return this.entries.length;
  }

  latest(): WorkspaceHistoryEntry | undefined {
    return this.entries.at(-1);
  }
}
