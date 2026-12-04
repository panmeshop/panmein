/** Progress follows registered page loading states, never elapsed time or global fetch. */
export class SectionLoadingState {
  private tasks = new Map<string, boolean>();
  private listeners = new Set<() => void>();
  private snapshot = { pending: 0, percent: 1 };
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  update(id: string, loading: boolean) {
    if (!loading && !this.tasks.has(id)) return;
    if (loading && this.snapshot.pending === 0) this.tasks.clear();
    if (this.tasks.get(id) === loading) return;
    this.tasks.set(id, loading);
    this.publish();
  }
  remove(id: string) {
    if (this.tasks.delete(id)) this.publish();
  }
  private publish() {
    const pending = [...this.tasks.values()].filter(Boolean).length;
    const completed = this.tasks.size - pending;
    const percent = pending === 0 ? 100 : Math.max(1, Math.min(99, Math.floor(completed / this.tasks.size * 100)));
    this.snapshot = { pending, percent };
    this.listeners.forEach((listener) => listener());
  }
}